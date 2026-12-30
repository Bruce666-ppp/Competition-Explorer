import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  dataset,
  entries,
  type Entry,
  type Fields,
  type Rule,
  type Predicate,
} from "../src/model";
import {
  test as evaluate,
  analyze,
  score,
  filter,
  status,
  rank,
  eventState,
  stale,
} from "../src/logic";
import { classify, extract, index } from "../src/nlp";
import { dedupe } from "../src/dedup";
const d = dataset.parse(
    JSON.parse(fs.readFileSync("public/data.json", "utf8")),
  ),
  rows = entries(d),
  now = Date.parse("2026-12-30T15:00Z");
const by = (track: string) => rows.find((r) => r.track === track)!;
const base = by("Visitors"),
  apple = by("Swift · Xcode"),
  demo = by("Interactive Demos");
const mocked = (rules: Rule[]): Entry => ({
  ...base,
  id: "fictional",
  quote: "Fictional controlled test only",
  rules,
});
for (const [title, key, value, actual, expected] of [
  [
    "internal university",
    "institution",
    "University X",
    "College Y",
    "ineligible",
  ],
  ["unknown university", "institution", "University X", "", "unknown"],
  ["wrong education", "level", "undergraduate", "postgraduate", "ineligible"],
  ["nationality", "nationality", "X", "Y", "ineligible"],
  ["residency", "residence", "HK", "HK", "eligible"],
  ["institutional account", "account", "yes", "no", "ineligible"],
  ["team mismatch", "team", "4", "2", "ineligible"],
  ["no supervisor", "supervisor", "yes", "no", "ineligible"],
  ["workshop prerequisites", "lab", "yes", "borrow", "conditional"],
  ["missing data", "skills", "C++", "", "unknown"],
]) {
  test("Fictional: " + title, () =>
    assert.equal(
      analyze(mocked([{ axis: "formal", key, value }]), { [key]: actual })
        .formal,
      expected,
    ),
  );
}
for (const [key, value] of [
  ["existing", "no"],
  ["award", "no"],
  ["assisted", "no"],
  ["ip", "yes"],
  ["prototype", "yes"],
  ["research", "yes"],
  ["published", "no"],
]) {
  test("Fictional: project " + key, () => {
    const r = mocked([{ key, value, axis: "project" }]);
    assert.equal(analyze(r, {}, { [key]: value }).compatibility, "eligible");
    assert.equal(
      analyze(r, {}, { [key]: value === "yes" ? "no" : "yes" }).compatibility,
      "ineligible",
    );
    assert.equal(analyze(r, {}).compatibility, "unknown");
  });
}
test("public, event and role deadlines are independent", () => {
  assert.equal(analyze(base, {}).formal, "eligible");
  assert.equal(status(base, now), "open");
  assert.equal(status(by("Main track"), now), "closed");
  assert.equal(eventState(base, now), "upcoming");
  assert.equal(rows.filter((r) => r.event === base.event).length, 4);
  assert.notEqual(by("Main track").deadline, by("Open-source stands").deadline);
});
test("closed volunteer, invited speaker, open showcase, author and founder", () => {
  assert.equal(
    status({ ...by("Build-up & cleanup"), deadline: "2021-01-01" }, now),
    "closed",
  );
  assert.equal(
    status(
      { ...by("Main track"), status: "invitation", deadline: undefined },
      now,
    ),
    "invitation",
  );
  assert.equal(status({ ...demo, status: "open" }, now), "open");
  assert.equal(by("Posters").role, "author");
  assert.equal(
    analyze(by("Individual · Cohort 27-24"), { age: "16", hkid: "yes" }).formal,
    "ineligible",
  );
  assert.equal(status(by("Individual · Cohort 27-24"), now), "soon");
});
test("open speaker, global online, travel conflicts and mandatory physical attendance", () => {
  const r = rows.find((r) => r.parent.id === "plat27")!;
  assert.equal(status(r, now), "open");
  assert.equal(
    analyze(r, { location: "Hong Kong", travel: "no" }).practical,
    "eligible",
  );
  assert.equal(
    analyze(demo, { location: "Hong Kong", travel: "no" }).practical,
    "ineligible",
  );
  assert.equal(
    analyze(demo, { location: "Hong Kong", travel: "yes", regions: "hk" })
      .practical,
    "ineligible",
  );
  assert.equal(
    analyze(demo, { travel: "yes", from: "2028-01-01" }).practical,
    "ineligible",
  );
});
test("Apple alternative toolchains, missing hardware and Android independence", () => {
  assert.equal(analyze(apple, { phone: "Android" }).practical, "unknown");
  assert.equal(
    analyze(apple, { mac: "no", ipad: "no" }).practical,
    "ineligible",
  );
  assert.equal(
    analyze(apple, {
      mac: "borrow",
      xcode: "yes",
      ipad: "no",
      playground: "no",
    }).practical,
    "conditional",
  );
  assert.equal(
    analyze(apple, { ipad: "yes", playground: "yes" }).practical,
    "eligible",
  );
  assert.equal(analyze(apple, { fullDev: "yes" }).formal, "ineligible");
});
test("budget, account, fee currency and missing evidence", () => {
  assert.equal(
    analyze(
      { ...base, fee: 50, currency: "USD" },
      { maxFee: "30", currency: "USD" },
    ).practical,
    "ineligible",
  );
  assert.equal(analyze({ ...base, quote: "" }, {}).formal, "unknown");
  assert.equal(analyze({ ...base, manual: true }, {}).formal, "unknown");
});
test("three-valued alternative, optional, negation, date interval and set", () => {
  assert.equal(
    evaluate(
      {
        any: [
          { key: "x", value: 2 },
          { key: "y", value: 3 },
        ],
      },
      { x: "1" },
    ),
    "unknown",
  );
  assert.equal(evaluate({ not: { key: "x", value: "yes" } }, {}), "unknown");
  assert.equal(
    evaluate(
      { op: "in", key: "stack", value: ["C", "Go"] },
      { stack: "Ruby,Go" },
    ),
    "eligible",
  );
  assert.equal(
    evaluate(
      { op: "between", key: "start", value: ["2026-01-01", "2027-01-01"] },
      { start: "2025-01-01" },
    ),
    "ineligible",
  );
  assert.equal(
    analyze(
      mocked([
        { axis: "formal", key: "x", value: "yes", optional: true },
        { axis: "formal", key: "public", value: "yes" },
      ]),
      { x: "no" },
    ).formal,
    "eligible",
  );
});
test("conservative date-only limits, AoE, stale and unconfirmed", () => {
  assert.equal(
    status(
      { ...demo, status: "open", verified: "2027-01-20T00:00:00Z" },
      Date.parse("2027-01-22T12:00Z"),
    ),
    "closed",
  );
  assert.equal(
    status({ ...base, parent: { ...base.parent, state: "unconfirmed" } }, now),
    "unknown",
  );
  assert.equal(stale({ ...base, verified: "2020-01-01T00:00:00Z" }, now), true);
  assert.equal(
    status({ ...base, verified: "2020-01-01T00:00:00Z" }, now),
    "unknown",
  );
  assert.equal(status({ ...base, deadline: "2026-12-30" }, now), "unknown");
});
test("provenance, role identity, bad timezone, invalid URL, fees and dates", () => {
  for (const bad of [
    { url: "javascript:bad" },
    { quote: "" },
    { role: "fake" },
    { deadline: "2027-02-30" },
    { event: "absent" },
    { fee: -1 },
    { verified: "today" },
  ])
    assert.ok(
      !dataset.safeParse({ ...d, roles: [{ ...d.roles[0], ...bad }] }).success,
    );
  assert.ok(
    !dataset.safeParse({
      ...d,
      events: d.events.map((e) => ({ ...e, zone: "Not/Real" })),
    }).success,
  );
});
test("dedupe preserves role granularity, annual editions and references", () => {
  const e = d.events[0],
    f = d.roles[0];
  const out = dedupe({
    ...d,
    events: [
      ...d.events,
      { ...e, id: "copy", url: e.url + "?utm_test=1" },
      { ...e, id: "future", title: e.title.replace("2027", "2028") },
    ],
    roles: [...d.roles, { ...f, id: "dup", event: "copy" }],
  });
  assert.equal(out.events.length, d.events.length + 1);
  assert.equal(out.roles.length, d.roles.length);
  assert.equal(out.events[0].references?.length, 2);
});
test("Chinese and English synonyms, new project, evidence claims", () => {
  for (const v of ["人機互動", "人机交互", "human-computer interaction", "HCI"])
    assert.ok(classify(v).includes("hci"));
  const p = extract([
    {
      label: "Fictional",
      text: "We plan a rehabilitation prototype for UAV control.",
    },
  ]);
  assert.ok(p.domains.includes("uav"));
  assert.equal(
    p.candidates.find((x) => x.key === "prototype")?.kind,
    "planned",
  );
  const ir = index(rows);
  assert.ok(ir.search("开源")[rows.indexOf(base)].bm > 0);
  assert.ok(ir.search("open source")[rows.indexOf(base)].cos > 0);
});
test("hard veto wins over ranking, combined filtering and normalized uncertainty", () => {
  const out = rank(
    rows,
    index(rows),
    { location: "Hong Kong", travel: "no" },
    { name: "HCI" },
    undefined,
    "人机交互",
    now,
  );
  const x = out.find((x) => x.r === demo)!;
  assert.ok(x.bm > 0);
  assert.ok(!filter(x, {}, now));
  assert.ok(
    filter(
      x,
      { excluded: "only", regions: "na,hk", roles: "exhibitor,author" },
      now,
    ),
  );
  assert.ok(!filter(x, { excluded: "only", free: "1" }, now));
  assert.deepEqual(score([0.5, null, "na"], [20, 20, 60]), {
    parts: [0.5, null, "na"],
    low: 25,
    high: 75,
    coverage: 50,
    point: 50,
  });
});
test("missing location alone cannot establish a travel conflict", () => {
  assert.equal(analyze(demo, { travel: "no" }).practical, "unknown");
  assert.equal(analyze(demo, { onsite: "no" }).practical, "ineligible");
  assert.equal(analyze(demo, { location: "Pittsburgh" }).practical, "unknown");
});
test("reuse is conditional and a blank project cannot match every track", () => {
  assert.equal(
    analyze(demo, {}, { existing: "yes", novel: "no", published: "no" })
      .compatibility,
    "conditional",
  );
  const hits = rank(
    rows,
    index(rows),
    {},
    { name: "zxqxyzabc" },
    undefined,
    "",
    now,
  );
  assert.equal(hits.filter((x) => filter(x, {}, now)).length, 0);
});
