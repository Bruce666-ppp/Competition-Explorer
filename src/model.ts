import { z } from "zod";
export const roles = [
  "attendee",
  "speaker",
  "exhibitor",
  "competitor",
  "author",
  "founder",
  "workshop",
  "volunteer",
] as const;
export const categories = [
  "competition",
  "speaking",
  "showcase",
  "network",
  "academic",
  "call",
  "startup",
  "learning",
  "fellowship",
  "volunteer",
] as const;
export const axes = ["formal", "practical", "project"] as const;
export const statuses = [
  "open",
  "soon",
  "unannounced",
  "closing",
  "closed",
  "invitation",
  "nomination",
  "waitlist",
  "unknown",
  "unavailable",
] as const;
export const stages = [
  "interested",
  "saved",
  "evaluating",
  "preparing",
  "applied",
  "submitted",
  "accepted",
  "participating",
  "completed",
  "rejected",
  "ineligible",
  "archived",
];
export type Axis = (typeof axes)[number];
export type Fields = Record<string, string>;
export type Predicate = {
  key?: string;
  op?: "gte" | "lte" | "eq" | "in" | "between";
  value?: string | number | (string | number)[];
  any?: Predicate[];
  all?: Predicate[];
  not?: Predicate;
  fix?: boolean;
  optional?: boolean;
};
const word = z.string().trim().min(1).max(500),
  id = z
    .string()
    .regex(/^[\w.-]{1,100}$/)
    .refine((s) => !Object.hasOwn(Object.prototype, s));
const url = z
  .url({ protocol: /^https$/ })
  .refine((s) => !new URL(s).username && !new URL(s).password);
const instant = z.iso.datetime({ offset: true }),
  date = z.union([z.iso.date(), instant]);
const scalar = z.union([z.number(), word]);
function predicate(depth: number): z.ZodType<Predicate> {
  const nest = depth ? predicate(depth - 1) : z.never();
  return z
    .object({
      key: id.optional(),
      op: z.enum(["eq", "gte", "lte", "in", "between"]).optional(),
      value: z.union([scalar, scalar.array().nonempty()]).optional(),
      all: nest.array().min(1).max(20).optional(),
      any: nest.array().min(1).max(20).optional(),
      not: nest.optional(),
      fix: z.boolean().optional(),
      optional: z.boolean().optional(),
    })
    .refine(
      (p) =>
        [p.key, p.any, p.all, p.not].filter(Boolean).length === 1 &&
        (!p.key || p.value != null) &&
        (!["in", "between"].includes(p.op || "") || Array.isArray(p.value)),
    );
}
const rule = z.intersection(
  predicate(5),
  z.object({
    axis: z.enum(axes),
    quote: word.optional(),
    url: url.optional(),
    stage: word.optional(),
  }),
);
export type Rule = z.infer<typeof rule>;
const timing = {
  start: date.optional(),
  end: date.optional(),
  verified: instant,
  url,
  id,
};
const mode = z.enum(["online", "offline", "hybrid", "unknown"]);
export const dataset = z
  .object({
    version: z.literal(1),
    sources: z.array(
      z.object({
        id,
        name: word,
        url,
        status: z.enum([
          "working",
          "partial",
          "failed",
          "manual",
          "unsupported",
          "restricted",
        ]),
        verified: instant.optional(),
        attempt: instant.optional(),
        success: instant.optional(),
        errors: word.array().optional(),
      }),
    ),
    events: z.array(
      z.object({
        ...timing,
        title: word,
        organizer: word,
        source: id,
        region: word,
        zone: word.refine((t) => {
          try {
            if (t !== "unknown") new Intl.DateTimeFormat("en", { timeZone: t });
            return true;
          } catch {
            return false;
          }
        }),
        tags: word.array(),
        mode,
        venue: z.string().max(500).optional(),
        state: z.enum(["cancelled", "unconfirmed"]).optional(),
        description: word.optional(),
        references: url.array().optional(),
      }),
    ),
    roles: z
      .array(
        z.object({
          ...timing,
          event: id,
          role: z.enum(roles),
          category: z.enum(categories),
          track: word,
          quote: word,
          status: z.enum(statuses),
          deadline: date.optional(),
          published: date.optional(),
          discovered: instant.optional(),
          seen: instant.optional(),
          checkError: word.optional(),
          dateChecks: z
            .record(id, z.enum(["date-present", "review"]))
            .optional(),
          milestones: z
            .array(
              z
                .object({
                  kind: z.enum([
                    "registration",
                    "prelim",
                    "semi",
                    "final",
                    "submission",
                    "presentation",
                    "resultsDate",
                  ]),
                  date,
                  end: date.optional(),
                })
                .refine(
                  (x) => !x.end || Date.parse(x.end) >= Date.parse(x.date),
                ),
            )
            .optional(),
          opens: date.optional(),
          materials: word.array().optional(),
          fee: z.number().nonnegative().optional(),
          currency: word.optional(),
          total: z.number().nonnegative().optional(),
          tags: word.array().optional(),
          note: word.optional(),
          ref: url.optional(),
          apply: url.optional(),
          review: z.boolean().optional(),
          walkin: z.boolean().optional(),
          ai: word.optional(),
          individual: z.boolean().optional(),
          mode: mode.optional(),
          rules: rule.array().max(80).optional(),
          method: word.optional(),
          difficulty: word.optional(),
          hours: z.number().nonnegative().optional(),
          requirements: word.optional(),
          selection: word.optional(),
          topics: word.optional(),
          target: word.optional(),
          reuse: z.enum(["yes", "no"]).optional(),
        }),
      )
      .max(3000),
  })
  .refine((d) => {
    const unique = (xs: { id: string }[]) =>
      new Set(xs.map((x) => x.id)).size === xs.length;
    return (
      unique(d.sources) &&
      unique(d.events) &&
      unique(d.roles) &&
      d.events.every(
        (e) =>
          d.sources.some((s) => s.id === e.source) &&
          (!e.end || !e.start || e.end >= e.start),
      ) &&
      d.roles.every(
        (r) =>
          d.events.some((e) => e.id === r.event) &&
          (!r.fee || r.currency) &&
          (!r.end || !r.start || r.end >= r.start),
      )
    );
  });
export type Dataset = z.infer<typeof dataset>;
export type Entry = Dataset["roles"][number] & {
  parent: Dataset["events"][number];
  source: Dataset["sources"][number];
  manual: boolean;
};
export function entries(d: Dataset, manual = false): Entry[] {
  const events = new Map(d.events.map((x) => [x.id, x])),
    sources = new Map(d.sources.map((x) => [x.id, x]));
  return d.roles.map((r) => {
    const parent = events.get(r.event)!;
    return {
      ...r,
      parent,
      source: sources.get(parent.source)!,
      manual,
      mode: r.mode ?? parent.mode,
      start: r.start ?? parent.start,
      end: r.end ?? parent.end,
      tags: [...new Set([...parent.tags, ...(r.tags || [])])],
    };
  });
}
export const account = z
  .record(id, z.string().max(50000))
  .and(z.object({ id, name: z.string().min(1).max(500) }));
export type Account = z.infer<typeof account>;
const material = z.object({ label: word, text: z.string().max(400000) });
export const project = z.object({
  fields: account,
  docs: material.array().max(80),
  confirmed: z.record(id, z.string().max(2000)),
});
export type Project = z.infer<typeof project>;
export type Material = z.infer<typeof material>;
export const defaults = [
  [30, 25, 20, 15, 10],
  [30, 25, 20, 15, 10],
  [25, 20, 20, 15, 10, 10],
];
const weights = z
  .array(z.array(z.number().min(0).max(100)))
  .refine(
    (a) => a.length === 3 && defaults.every((m, i) => m.length === a[i].length),
  );
export const task = z.object({
  key: word,
  hours: z.number().nonnegative(),
  done: z.boolean(),
});
export const item = z.object({
  stage: word,
  project: z.string(),
  notes: z.string(),
  outcome: z.string(),
  tasks: task.array(),
  added: instant,
});
export type Item = z.infer<typeof item>;
const filters = z.record(id, z.string());
export const stateSchema = z.object({
  version: z.literal(1),
  language: z.enum(["zh", "tw", "en"]),
  profiles: account.array(),
  projects: project.array(),
  pid: z.string(),
  jid: z.string(),
  tracker: z.record(id, item),
  filters,
  estimates: z.record(id, filters).default({}),
  presets: z.record(id, filters),
  weights,
  imported: dataset.optional(),
});
export type State = z.infer<typeof stateSchema>;
export const initial: State = {
  version: 1,
  language: "zh",
  profiles: [],
  projects: [],
  pid: "",
  jid: "",
  tracker: {},
  filters: {},
  estimates: {},
  presets: {},
  weights: defaults,
};
export const list = (s = "") =>
  s
    .split(/[,，;；\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
export const uid = () => crypto.randomUUID();
