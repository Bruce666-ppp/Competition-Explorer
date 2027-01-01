import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dataset, entries, stateSchema, initial } from "../src/model";
import { status, eventState } from "../src/logic";
import { plan, section, day } from "../src/preparation";
const now = Date.parse("2027-01-01T00:00:00Z");
const rows = entries(
  dataset.parse(JSON.parse(readFileSync("public/data.json", "utf8"))),
);
const role = rows.find((x) => x.id === "hkec-27")!;
const at = (n: number) => new Date(now + day * n).toISOString();
const tomorrow = { ...role, deadline: at(1) };
test("Fictional timing: full work tomorrow vs confirmed assets", () => {
  const a = plan(
    tomorrow,
    { hours: "14", team: "3" },
    { assets: "pitch" },
    now,
  );
  assert.equal(a.zero.verdict, "late");
  assert.equal(a.personal.total, 1);
  assert.equal(a.personal.verdict, "tight");
  assert.equal(
    plan(tomorrow, {}, { name: "pitch" }, now).personal.verdict,
    "late",
  );
});
test("Fictional timing: simple and complex entry at 30 days", () => {
  const r = { ...role, deadline: at(30) };
  assert.equal(
    plan({ ...r, materials: ["form"] }, {}, undefined, now).zero.verdict,
    "comfortable",
  );
  const p = plan(r, { hours: "7" }, undefined, now).zero;
  assert.equal(p.verdict, "tight");
  assert.equal(p.latest, "2027-01-01");
});
test("Registration takes priority over event; stages preserved", () => {
  const r = { ...role, start: at(90), deadline: at(14) };
  assert.equal(plan(r, {}, undefined, now).zero.verdict, "late");
  assert.equal(
    plan({ ...r, opens: at(3), status: "soon" }, {}, undefined, now).zero
      .verdict,
    "upcoming",
  );
  assert.equal(eventState(r, now), "upcoming");
  assert.equal(rows.find((x) => x.id === "hcii-27")!.milestones?.length, 3);
  assert.deepEqual(
    rows.find((x) => x.id === "amc-27")!.milestones?.map((m) => m.kind),
    ["prelim", "final", "resultsDate"],
  );
});
test("No invented dates or estimates", () => {
  const r = {
    ...role,
    deadline: undefined,
    status: "unknown" as const,
    end: at(-1),
  };
  assert.equal(status(r, now), "unknown");
  assert.equal(plan(r, {}, undefined, now).zero.verdict, "unknown");
  const m = rows.find((x) => x.id === "amc-27")!;
  assert.equal(plan(m, {}, undefined, now).zero.total, null);
  assert.equal(plan(m, {}, undefined, now, { music: "12" }).zero.total, 15);
});
test("Closing, upcoming, discovery window and failure flags", () => {
  assert.equal(status(tomorrow, now), "closing");
  assert.equal(status({ ...role, status: "unannounced" }, now), "unannounced");
  assert.ok(section(tomorrow, "closing", "open", "late", now));
  assert.ok(section(role, "open", "newest", "comfortable", now + day));
  assert.ok(!section(role, "open", "newest", "comfortable", now + 20 * day));
  assert.equal(status({ ...role, checkError: "HTTP 403" }, now), "open");
});
test("v1 backup and legacy data migrate without losing manual fields", () => {
  const { estimates, ...old } = initial;
  const v = stateSchema.parse({
    ...old,
    profiles: [{ id: "p1", name: "Old", hours: "6" }],
    pid: "p1",
  });
  assert.deepEqual(v.estimates, {});
  assert.equal(v.profiles[0].hours, "6");
  const data = JSON.parse(readFileSync("public/data.json", "utf8"));
  for (const r of data.roles)
    for (const k of [
      "seen",
      "milestones",
      "published",
      "checkError",
      "discovered",
    ])
      delete r[k];
  assert.equal(dataset.parse(data).roles[0].milestones, undefined);
});

test("V1.0 snapshot, cached prototype overrides and unknown complexity", () => {
  const old = dataset.parse(JSON.parse(readFileSync("docs/data.json", "utf8")));
  assert.equal(old.version, 1);
  assert.equal(entries(old).length, 18);
  const state = stateSchema.parse({
    ...initial,
    estimates: { "chi27-exhibitor-5": { prototype: "45" } },
  });
  assert.equal(state.estimates["chi27-exhibitor-5"].prototype, "45");
  const demo = rows.find((r) => r.id === "chi27-exhibitor-5")!;
  assert.equal(plan(demo, {}, undefined, now).zero.verdict, "unknown");
  const result = plan(
    demo,
    {},
    { assets: "prototype,paper,video,image,floor" },
    now,
  );
  assert.equal(result.personal.total, 1);
  assert.equal(result.personal.verdict, "comfortable");
});
