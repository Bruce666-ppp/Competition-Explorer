import fs from "node:fs";
import { dataset, entries } from "../src/model";
import { index, classify, extract, domainKeys } from "../src/nlp";
import { test, rank } from "../src/logic";
const data = entries(
  dataset.parse(JSON.parse(fs.readFileSync("public/data.json", "utf8"))),
);
const labels = JSON.parse(fs.readFileSync("tests/labels.json", "utf8")) as {
  snapshot: string;
  real: [string, string, string[]][];
  fictional: [string, string, string, string, string, string[]][];
  rules: string[][];
};
const ir = index(data);
const models = ["Keyword", "TF-IDF", "BM25", "Hybrid"];
const output = models.map(() => [0, 0, 0]);
const gain = (hits: number[]) =>
  hits.slice(0, 10).reduce((s, v, i) => s + v / Math.log2(i + 2), 0);
let time = 0;
for (const [text, role, ids] of labels.real) {
  if (!ids.every((id) => data.some((x) => x.id === id)))
    throw Error("Update labels before benchmarking");
  const start = performance.now();
  const hybrid = rank(
    data,
    ir,
    {},
    { description: text, roles: role },
    undefined,
    "",
    Date.parse(labels.snapshot),
  );
  time += performance.now() - start;
  const literal = ir.search(text, false);
  const scores = [
    literal.map((h) => h.overlap),
    literal.map((h) => h.cos),
    literal.map((h) => h.bm),
    hybrid.map((x) => (x.blocked ? -1 : x.rank)),
  ];
  scores.forEach((a, m) => {
    const order = a
      .map((v, i) => ({ v, i }))
      .filter((x) => x.v > 0)
      .sort(
        (x, y) => y.v - x.v || (m === 3 ? hybrid[y.i].bm - hybrid[x.i].bm : 0),
      );
    const hits = order.map(({ i }) => Number(ids.includes(data[i].id)));
    output[m][0] += hits.slice(0, 5).reduce<number>((a, b) => a + b, 0) / 5;
    output[m][1] +=
      hits.slice(0, 10).reduce<number>((a, b) => a + b, 0) / ids.length;
    output[m][2] += gain(hits) / gain(ids.map(() => 1));
  });
}
let tp = 0,
  fp = 0,
  fn = 0,
  domain = 0,
  role = 0;
for (const [text, d, stage, r, k, gold] of labels.fictional) {
  const x = extract([{ label: "Fictional " + stage, text }]);
  domain += Number(x.domains.includes(d));
  role += Number(classify(r).filter((t) => !domainKeys.includes(t))[0] === k);
  tp += x.keywords.filter((w) => gold.includes(w)).length;
  fp += x.keywords.filter((w) => !gold.includes(w)).length;
  fn += gold.filter((w) => !x.keywords.includes(w)).length;
}
let yes = 0,
  falseYes = 0,
  missed = 0;
const start = performance.now();
for (let i = 0; i < 1000; i++)
  for (const [key, value, actual, expected] of labels.rules) {
    const prediction = test({ key, value }, { [key]: actual });
    if (i === 0) {
      yes += Number(prediction === "eligible" && expected === "eligible");
      falseYes += Number(prediction === "eligible" && expected !== "eligible");
      missed += Number(prediction !== "eligible" && expected === "eligible");
    }
  }
const results = {
  snapshot: labels.snapshot,
  queries: labels.real.length,
  roles: data.length,
  methods: models.map((model, i) => {
    const [P5, R10, nDCG10] = output[i].map((x) => x / labels.real.length);
    return { model, P5, R10, nDCG10 };
  }),
  fictional: {
    texts: labels.fictional.length,
    rules: labels.rules.length,
    keywordPrecision: tp / (tp + fp),
    keywordRecall: tp / (tp + fn),
    domainHit: domain / labels.fictional.length,
    roleAccuracy: role / labels.fictional.length,
    eligibilityPrecision: yes / (yes + falseYes),
    eligibilityRecall: yes / (yes + missed),
    falseEligibleAmongNonEligible:
      falseYes / (labels.rules.length - yes - missed),
  },
  ms: {
    rule: (performance.now() - start) / 1000 / labels.rules.length,
    index: ir.ms,
    query: time / labels.real.length,
  },
};
console.log(
  JSON.stringify(
    results,
    (_, v) => (typeof v === "number" ? Number(v.toFixed(6)) : v),
    2,
  ),
);
