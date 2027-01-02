import { Converter } from "opencc-js";
import type { Entry, Material } from "./model";
const simplified = Converter({ from: "tw", to: "cn" });
export const traditional = Converter({ from: "cn", to: "tw" });
export const terms: Record<string, string> = {
  ai: "人工智能|artificial intelligence|ai|人工智慧",
  agent:
    "智能体|ai agent|intelligent agent|agents|智能代理|智能助理|代理式人工智能|agentic|agentic ai",
  ml: "机器学习|machine learning|ml",
  vision: "计算机视觉|computer vision",
  interaction: "人智交互|human ai interaction|human-ai interaction",
  hci: "人机交互|hci|human computer interaction|human-computer interaction|人机互动",
  design: "设计|design",
  ux: "用户体验|使用者体验|用家体验|ux|user experience",
  industrial: "工业设计|industrial design",
  product: "产品设计|product design",
  pm: "产品管理|product management",
  hardware: "智能硬件|hardware|硬件|智能硬体",
  electronics: "消费电子|consumer electronics",
  robotics: "机器人|机械人|具身智能|robotics|robot",
  embedded: "嵌入式|embedded",
  engineering: "工程|engineering",
  health: "医疗健康|healthcare|medical|医疗|health",
  rehab: "康复|rehabilitation|复康",
  wearable: "可穿戴|wearable|穿戴式|wearables",
  space: "航天|aerospace",
  uav: "无人机|uav|drone|unmanned aerial vehicle",
  software:
    "软件开发|软体开发|程式设计|软体|developer|coding|software|开发者|软件|programming|编程|软件工程",
  oss: "开源|开放原始码|开放源代码|open source|open-source|foss",
  startup: "创业|初创|新创|start-up|startup|entrepreneurship|incubator|孵化",
  business: "商业创新|business innovation",
  social: "社会创新|social innovation",
  sustainability: "可持续|sustainability|sustainable",
  research: "学术研究|跨学科|跨领域|interdisciplinary|research|学术|科研|论文",
  speaker: "演讲者|演讲|讲者招募|call for speakers|speaker|talk",
  author: "投稿者|投稿|论文征集|call for papers|author|contributor",
  exhibitor: "项目展示|展示|demo day|demo|exhibitor|展位",
  competitor:
    "竞赛选手|比赛|竞赛|黑客松|骇客松|hackathon|competition|challenge|award|competitor",
  workshop: "工作坊|研习营|培训班|workshop|培训",
  attendee: "普通参与者|参会|attendee|visitors",
  founder: "创业项目方|founder",
  volunteer: "志愿者|volunteer|义工",
};
export const domainKeys = Object.keys(terms).slice(
  0,
  Object.keys(terms).indexOf("speaker"),
);
export const parent: Record<string, string> = {
  agent: "ai",
  ml: "ai",
  vision: "ml",
  interaction: "hci",
  industrial: "design",
  product: "design",
  ux: "hci",
  hci: "design",
  pm: "business",
  robotics: "hardware",
  hardware: "engineering",
  electronics: "hardware",
  embedded: "hardware",
  rehab: "health",
  wearable: "hardware",
  uav: "space",
  space: "engineering",
  oss: "software",
  startup: "business",
  social: "sustainability",
};
const related: Record<string, string[]> = {
  hci: ["ai", "hardware"],
  wearable: ["health", "design"],
  uav: ["robotics"],
  ai: ["software"],
  startup: ["product"],
  robotics: ["ai"],
};
export const clean = (s: string) =>
  simplified(
    s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/<[^>]{1,120}>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
const patterns = Object.entries(terms).map(
  ([k, v]) =>
    [
      k,
      new RegExp(
        "(?:^|[^a-z0-9])(?:" + [k, ...v.split("|")].join("|") + ")(?![a-z0-9])",
        "i",
      ),
    ] as const,
);
export function classify(s: string) {
  const n = clean(s);
  return patterns.filter(([, p]) => p.test(n)).map(([k]) => k);
}
const stop = new Set(
  "if this that for in and the with a is at it as an to be on of or by from are your you our we have will can must 这个 项目 我们 以及 通过".split(
    " ",
  ),
);
export function tokens(s: string, expand = true) {
  const n = clean(s);
  const words = (n.match(/[a-z0-9][a-z0-9+#]*|\p{Script=Han}+/gu) || [])
    .flatMap((x) =>
      /^[\u3400-\u9fff]/.test(x)
        ? Array.from({ length: x.length - 1 }, (_, i) => x.slice(i, i + 2))
        : [x.length > 5 ? x.replace(/(ing|ed|s)$/, "") : x],
    )
    .filter((x) => x.length > 1 && !stop.has(x));
  if (expand) words.push(...classify(n).map((d) => "@" + d));
  return words;
}
export function affinity(a: string[], b: string[]) {
  if (!a.length || !b.length) return null;
  return (
    a.reduce(
      (s, x) =>
        s +
        Math.max(
          ...b.map((y) =>
            x === y
              ? 1
              : parent[x] === y || parent[y] === x
                ? 0.65
                : related[x]?.includes(y) ||
                    related[y]?.includes(x) ||
                    (parent[x] && parent[x] === parent[y])
                  ? 0.32
                  : 0,
          ),
        ),
      0,
    ) / a.length
  );
}
export const fieldWeights = {
  title: 3,
  role: 2,
  description: 1,
  domains: 2,
  target: 1,
  requirements: 1.5,
  materials: 1.4,
  topics: 2,
  selection: 1,
  organizer: 1,
};
export function fields(r: Entry) {
  return {
    title: r.parent.title,
    role: r.role + " " + r.track,
    description: [
      r.parent.description,
      r.quote,
      r.note,
      r.parent.venue,
      r.category,
      r.parent.region,
      (
        {
          hk: "香港 Hong Kong 港澳大湾区 GBA",
          sz: "深圳 Shenzhen 大湾区 GBA",
          gba: "大湾区 Greater Bay Area",
          global: "全球 global",
        } as Record<string, string>
      )[r.parent.region],
      r.mode,
      r.mode === "online"
        ? "线上 在线 远程 virtual remote"
        : r.mode === "offline"
          ? "现场 线下 in person"
          : "",
      r.source.name,
      r.parent.zone,
      (
        {
          call: "公开征集 征稿 open call",
          fellowship: "人才计划 fellowship",
          network: "交流活动 networking",
          academic: "学术会议 conference",
          speaking: "演讲征集 CFP",
          learning: "学习 培训",
          showcase: "项目展示 展览 exhibition",
        } as Record<string, string>
      )[r.category],
    ].join(" "),
    domains: r.tags!.join(" "),
    target: r.target || "",
    requirements: [r.requirements, ...(r.rules || []).map((x) => x.quote)].join(
      " ",
    ),
    materials: r.materials?.join(" ") || "",
    topics: r.topics || "",
    selection: r.selection || "",
    organizer: r.parent.organizer,
  };
}
export function index(rows: Entry[], weights = fieldWeights) {
  const start = performance.now(),
    post = new Map<string, Map<number, number>>(),
    lengths = rows.map((r, i) => {
      let n = 0;
      for (const [f, v] of Object.entries(fields(r)))
        for (const w of tokens(v)) {
          const weight = weights[f as keyof typeof weights];
          if (!post.has(w)) post.set(w, new Map());
          const p = post.get(w)!;
          p.set(i, (p.get(i) || 0) + weight);
          n += weight;
        }
      return n;
    }),
    N = rows.length,
    avg = lengths.reduce((a, b) => a + b, 0) / (N || 1) || 1,
    norm = rows.map(() => 0);
  const idf = (w: string) =>
    Math.log(
      1 +
        (N - (post.get(w)?.size || 0) + 0.5) / ((post.get(w)?.size || 0) + 0.5),
    );
  post.forEach((p, w) =>
    p.forEach((v, i) => (norm[i] += (Math.log1p(v) * idf(w)) ** 2)),
  );
  return {
    ms: performance.now() - start,
    idf,
    search(text: string, expand = true) {
      const q = new Map<string, number>(),
        hits = rows.map(() => ({ bm: 0, cos: 0, overlap: 0 }));
      let magnitude = 0;
      for (const w of tokens(text, expand)) q.set(w, (q.get(w) || 0) + 1);
      for (const [w, v] of q) {
        const qi = Math.log1p(v) * idf(w);
        magnitude += qi ** 2;
        post.get(w)?.forEach((tf, i) => {
          const h = hits[i];
          h.overlap++;
          h.bm +=
            (idf(w) * tf * 2.2) /
            (tf + 1.2 * (0.25 + (0.75 * lengths[i]) / avg));
          h.cos += qi * Math.log1p(tf) * idf(w);
        });
      }
      return hits.map((h, i) => ({
        ...h,
        cos: h.cos / Math.sqrt(norm[i] * magnitude || 1),
      }));
    },
  };
}
const features: Record<string, RegExp> = {
  purpose: /purpose|goal|目标|目的/i,
  problem: /problem|痛点|问题/i,
  users: /users?|audience|用户/i,
  stack: /python|react|typescript|swift|java|c\+\+|pytorch|arduino/i,
  hardware: /sensor|hardware|传感|电机|硬件/i,
  prototype: /prototype|原型/i,
  deploy: /deployed|deployment|上线|部署/i,
  validation: /testing|validation|trial|测试|验证/i,
  research: /experiment|research|实验|研究/i,
  team: /team|团队/i,
  contribution: /implemented|contribution|负责/i,
  timeline: /20\d\d[-年/]/,
  award: /award|winner|获奖/i,
  prior: /competition|contest|竞赛/i,
  presented: /presented|展示|演讲/i,
  ip: /license|copyright|专利|知识产权/i,
  assisted: /ai.assist|copilot|ai辅助/i,
  materials: /video|poster|slides|视频|海报/i,
};
export function extract(docs: Material[], idf = (w: string) => 1) {
  const lines = docs
    .flatMap((d) =>
      d.text
        .split(/[\n。！？]|(?<=\.)\s+/)
        .map((x) => ({ text: x.trim().slice(0, 800), label: d.label })),
    )
    .filter((x) => x.text);
  const body = [...new Set(lines.map((x) => x.text))]
      .join("\n")
      .slice(0, 60000),
    count = new Map<string, number>();
  const t = tokens(body, false);
  t.forEach((w, i) => {
    count.set(w, (count.get(w) || 0) + 1);
    if (i && /^[a-z]/.test(t[i - 1] + w) && /^[a-z]/.test(w)) {
      const pair = t[i - 1] + " " + w;
      count.set(pair, (count.get(pair) || 0) + 0.68);
    }
  });
  const keywords = [...count]
    .sort(([a, x], [b, y]) => Math.log1p(y) * idf(b) - Math.log1p(x) * idf(a))
    .slice(0, 16)
    .map((x) => x[0]);
  const candidates = Object.entries(features).flatMap(([key, re]) => {
    const x = lines.find((l) => re.test(l.text));
    return x
      ? [
          {
            key,
            ...x,
            kind: /plan|will |计划|拟|打算/i.test(x.text)
              ? "planned"
              : /implemented|built|已完成|已实现/i.test(x.text)
                ? "claimed"
                : "mentioned",
          },
        ]
      : [];
  });
  return {
    keywords,
    domains: classify(body).filter((x) => domainKeys.includes(x)),
    candidates,
  };
}
