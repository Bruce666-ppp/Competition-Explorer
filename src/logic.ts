import {
  axes,
  list,
  defaults,
  type Rule,
  type Predicate,
  type Entry,
  type Fields,
  type Axis,
} from "./model";
import { index, affinity, classify, domainKeys } from "./nlp";
export type Verdict = "eligible" | "ineligible" | "conditional" | "unknown";
const trim = (x: unknown) => String(x).normalize("NFKC").trim().toLowerCase();
export function combine(values: Verdict[], or = false): Verdict {
  const order: Verdict[] = or
    ? ["eligible", "conditional", "unknown", "ineligible"]
    : ["ineligible", "unknown", "conditional", "eligible"];
  return order.find((v) => values.includes(v)) || "unknown";
}
export function test(p: Predicate, a: Fields): Verdict {
  let v: Verdict = "unknown";
  if (p.any || p.all)
    v = combine(
      (p.any || p.all)!.map((k) => test(k, a)),
      !!p.any,
    );
  else if (p.not) {
    const t = test(p.not, a);
    v = t === "eligible" ? "ineligible" : t === "ineligible" ? "eligible" : t;
  } else if (p.key) {
    const x = p.key === "public" ? "yes" : a[p.key],
      y = p.value;
    if (!x?.trim() || x === "unknown" || y == null) return "unknown";
    if (x === "borrow") return "conditional";
    if ((p.op === "lte" || p.op === "gte") && !Number.isFinite(Number(x)))
      return "unknown";
    const ok =
      p.op === "gte"
        ? +x >= Number(y)
        : p.op === "lte"
          ? +x <= Number(y)
          : p.op === "between" && Array.isArray(y)
            ? typeof y[0] === "number"
              ? +x >= y[0] && +x <= Number(y[1])
              : x >= y[0] && x <= String(y[1])
            : p.op === "in" && Array.isArray(y)
              ? list(x).some((t) => y.map(trim).includes(trim(t)))
              : trim(x) === trim(y);
    v = ok ? "eligible" : "ineligible";
  }
  return p.fix && v === "ineligible" ? "conditional" : v;
}
export function cutoff(date?: string) {
  if (!date) return Infinity;
  return Date.parse(date.length === 10 ? date + "T23:59:59-12:00" : date);
}
export const stale = (r: Entry, now = Date.now()) =>
  now - Date.parse(r.verified) > 30 * 86400000;
export function eventState(r: Entry, now = Date.now()) {
  if (r.parent.state) return r.parent.state;
  if (cutoff(r.end) < now) return "completed";
  if (!r.start) return "unknown";
  if (r.start.length === 10) {
    const zone = r.parent.zone === "unknown" ? "UTC" : r.parent.zone;
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(
      now,
    );
    if (r.end && r.end < day) return "completed";
    return r.start > day ? "upcoming" : r.end ? "ongoing" : "unknown";
  }
  return Date.parse(r.start) > now ? "upcoming" : r.end ? "ongoing" : "unknown";
}
export function status(r: Entry, now = Date.now()): string {
  const s = eventState(r, now);
  if (cutoff(r.deadline) < now || r.status === "closed") return "closed";
  if (s === "completed" || s === "cancelled" || s === "unconfirmed")
    return "unknown";
  if (!["open", "soon", "closing"].includes(r.status)) return r.status;
  if (
    r.deadline?.length === 10 &&
    now >= Date.parse(r.deadline + "T00:00:00+14:00")
  )
    return "unknown";
  if (r.opens && Date.parse(r.opens) > now) return "soon";
  if (stale(r, now) || r.manual || (r.status === "soon" && !r.opens))
    return "unknown";
  if (r.opens?.length === 10 && now < cutoff(r.opens)) return "unknown";
  return cutoff(r.deadline) - now <= 7 * 86400000 ? "closing" : "open";
}
export const usesProject = (r: Entry) =>
  !["attendee", "workshop", "volunteer"].includes(r.role);
export function analyze(r: Entry, user: Fields, project?: Fields) {
  const rules: Rule[] = [...(r.rules || [])];
  if (r.reuse === "no")
    rules.push({ axis: "project", key: "existing", value: "no" });
  if (r.ai === "no")
    rules.push({ axis: "project", key: "assisted", value: "no" });
  const attrs = { ...user };
  if (r.mode === "online" && !rules.some((p) => p.key === "onsite"))
    rules.push({ axis: "practical", key: "remote", value: "yes" });
  attrs.remote = "yes";
  if (rules.some((p) => p.key === "onsite")) {
    const local = [r.parent.venue?.split(" · ").at(-1)].some(
      (s) => s && trim(s) === trim(user.location),
    );
    if (!local && !attrs.onsite && user.location) {
      attrs.onsite = user.travel;
      if (user.regions && !list(user.regions).includes(r.parent.region))
        attrs.onsite = "no";
    }
    if (!attrs.onsite && !user.location && user.travel === "yes")
      attrs.onsite =
        user.regions && !list(user.regions).includes(r.parent.region)
          ? "unknown"
          : "yes";
  }
  if (
    (r.start && user.from && r.start.slice(0, 10) < user.from) ||
    (r.end && user.to && r.end.slice(0, 10) > user.to)
  ) {
    rules.push({ axis: "practical", key: "dates", value: "yes" });
    attrs.dates = "no";
  }
  for (const [k, amount] of [
    ["budget", r.total ?? r.fee],
    ["maxFee", r.fee],
  ] as const)
    if (user[k]) {
      if (amount != null && (!amount || r.currency === user.currency))
        rules.push({ axis: "practical", key: k, op: "gte", value: amount });
      if (
        amount == null ||
        (amount && user.currency !== r.currency) ||
        (k === "budget" && r.total == null)
      )
        rules.push({ axis: "practical", key: "costUnknown", value: "yes" });
    }
  if (r.hours != null)
    rules.push({ axis: "practical", key: "hours", op: "gte", value: r.hours });
  const gaps = (r.materials || []).filter(
    (k) => !list(project?.assets).includes(k),
  );
  if (project && usesProject(r) && gaps.length) {
    rules.push({
      axis: "project",
      key: "assetsReady",
      value: "yes",
      fix: true,
    });
  }
  const trace = rules.map((p) => {
    const a: Fields =
      p.axis === "project"
        ? { existing: "yes", assetsReady: "no", ...project }
        : attrs;
    const result: Verdict =
      !r.quote ||
      !r.url ||
      !r.verified ||
      r.manual ||
      (p.axis === "project" && !project)
        ? "unknown"
        : test(p, a);
    return { p, result, a };
  });
  const axis = (k: Axis) => {
    const v = trace
      .filter((x) => x.p.axis === k && !x.p.optional)
      .map((x) => x.result);
    if (k === "formal" && r.review) v.push("unknown");
    if (
      k === "project" &&
      project &&
      usesProject(r) &&
      !r.reuse &&
      !rules.some((p) => p.key === "existing")
    )
      v.push("unknown");
    if (k === "practical" && r.mode === "unknown") v.push("unknown");
    return combine(v);
  };
  const [formal, practical, compatibility] = axes.map(axis);
  return { formal, practical, compatibility, trace, gaps };
}
export type Component = number | null | "na";
export function score(parts: Component[], weights: number[]) {
  let known = 0,
    total = 0,
    value = 0;
  parts.forEach((x, i) => {
    if (x === "na") return;
    total += weights[i];
    if (x !== null) {
      known += weights[i];
      value += weights[i] * x;
    }
  });
  const pct = (v: number) => Math.round((100 * v) / (total || 1));
  return {
    parts,
    coverage: pct(known),
    low: pct(value),
    high: total ? pct(value + total - known) : 100,
    point: known ? Math.round((value * 100) / known) : null,
  };
}
export const strFields = (a: Fields, keys: string[]) =>
  keys
    .map((k) => a[k] || "")
    .join(" ")
    .trim();
export function rank(
  rows: Entry[],
  ir: ReturnType<typeof index>,
  user: Fields = {},
  project?: Fields,
  weights = defaults,
  search = "",
  now = Date.now(),
) {
  const query = project
    ? strFields(project, [
        "name",
        "summary",
        "description",
        "keywords",
        "domains",
        "stack",
        "problem",
        "users",
      ])
    : strFields(user, ["interests", "skills", "goals", "domains"]);
  const tags = [
    ...new Set([
      ...classify(query).filter((t) => domainKeys.includes(t)),
      ...list((project || user).domains),
    ]),
  ];
  const matches = ir.search(query),
    skills = ir.search(project?.stack || user.skills || ""),
    career = ir.search(user.goals || ""),
    typed = ir.search(search);
  return rows.map((r, i) => {
    const a = analyze(r, user, project),
      app = status(r, now),
      { bm, cos } = matches[i],
      tax = affinity(tags, r.tags!),
      pref = list(project?.roles || user.roles),
      fit = pref.length ? Number(pref.includes(r.role)) : null;
    const text = query
      ? (0.48 * (bm / (bm + 6)) + 0.32 * cos + 0.2 * (tax ?? 0)) /
        (tax == null ? 0.8 : 1)
      : null;
    const skill =
      project?.stack || user.skills ? skills[i].bm / (skills[i].bm + 4) : null;
    const time =
      r.hours != null && user.hours
        ? Math.min(1, +user.hours / (r.hours || 1))
        : null;
    const cost =
      !Object.keys(user).length && !project
        ? null
        : a.practical === "ineligible"
          ? 0
          : r.fee === 0 && r.mode === "online"
            ? 1
            : r.fee != null &&
                user.maxFee &&
                (r.fee === 0 || user.currency === r.currency)
              ? Number(r.fee <= +user.maxFee)
              : null;
    const goal = user.goals ? career[i].bm / (career[i].bm + 4) : text;
    const reuse = usesProject(r)
      ? r.reuse === "no"
        ? 0
        : r.reuse === "yes" && a.compatibility === "eligible"
          ? 1
          : null
      : "na";
    const ready =
      project && r.materials?.length
        ? 1 - a.gaps.length / r.materials.length
        : null;
    const role =
      usesProject(r) && project
        ? a.compatibility === "ineligible"
          ? 0
          : (fit ?? (ready != null && ready > 0 ? ready : null))
        : fit;
    const maturity: Component =
      usesProject(r) &&
      ["exhibitor", "founder", "competitor", "author"].includes(r.role)
        ? project?.maturity
          ? (["idea", "prototype", "tested", "deployed"].indexOf(
              project.maturity,
            ) +
              1) /
            4
          : null
        : "na";
    const models = [
      score(
        [
          goal == null ? fit : fit == null ? goal : 0.7 * goal + 0.3 * fit,
          skill,
          tax,
          time,
          cost,
        ],
        weights[0],
      ),
      score([text, role, skill, maturity, ready ?? time], weights[1]),
      score(
        [
          goal,
          reuse,
          ["attendee", "speaker", "exhibitor", "founder", "volunteer"].includes(
            r.role,
          )
            ? 1
            : 0.4,
          usesProject(r) ? 1 : 0.25,
          ["attendee", "author", "workshop"].includes(r.role) ? 1 : 0.5,
          r.fee === 0 && r.mode === "online" ? 1 : cost,
        ],
        weights[2],
      ),
    ];
    const relevance = models[project ? 1 : 0];
    const blocked =
      ["cancelled", "completed"].includes(eventState(r, now)) ||
      a.formal === "ineligible" ||
      a.practical === "ineligible" ||
      (!!project && a.compatibility === "ineligible") ||
      ["closed", "invitation", "unavailable", "nomination"].includes(app);
    return {
      r,
      unrelated: !!project && !bm && !tax,
      ...a,
      blocked,
      app,
      bm,
      cos,
      tax,
      fit,
      models,
      relevance,
      value: models[2],
      match: typed[i].bm,
      rank: relevance.low,
    };
  });
}
export type Result = ReturnType<typeof rank>[number];
export function filter(x: Result, f: Fields, now = Date.now()) {
  const { r, app } = x;
  const accepts = (key: string, v?: string) =>
    !f[key] || list(f[key]).includes(v || "");
  if (
    ((x.blocked || x.unrelated) && !f.excluded) ||
    (f.excluded === "only" && !x.blocked && !x.unrelated) ||
    (f.q?.trim() && !x.match)
  )
    return false;
  if (
    !accepts("categories", r.category) ||
    !accepts("roles", r.role) ||
    !accepts("regions", r.parent.region) ||
    !accepts("mode", r.mode) ||
    !accepts("status", app) ||
    !accepts("formal", x.formal) ||
    !accepts("difficulty", r.difficulty) ||
    !accepts("reuse", r.reuse)
  )
    return false;
  if (f.domains && !r.tags?.some((v) => list(f.domains).includes(v)))
    return false;
  if (
    (f.free && r.fee !== 0) ||
    (f.fee && (r.fee == null || r.fee > +f.fee)) ||
    (f.total && (r.total == null || r.total > +f.total)) ||
    (f.hours && (r.hours == null || r.hours > +f.hours))
  )
    return false;
  if (
    (f.days &&
      (cutoff(r.deadline) > now + 86400000 * +f.days ||
        cutoff(r.deadline) < now)) ||
    (f.from && (!r.start || r.start < f.from)) ||
    (f.to && (!r.end || r.end.slice(0, 10) > f.to))
  )
    return false;
  if (
    (f.student &&
      !r.rules?.some((p) => JSON.stringify(p).includes('"student"'))) ||
    (f.team && !r.rules?.some((p) => JSON.stringify(p).includes('"team"')))
  )
    return false;
  if (
    f.hardware &&
    !x.trace.some(
      ({ p, result }) =>
        p.axis === "practical" &&
        /"(mac|ipad|windows|iphone|linux|equipment|lab)"/.test(
          JSON.stringify(p),
        ) &&
        result === "eligible",
    )
  )
    return false;
  if (
    f.software &&
    !x.trace.some(
      ({ p, result }) =>
        p.axis === "practical" &&
        /"(xcode|playground|softwareAccess)"/.test(JSON.stringify(p)) &&
        result === "eligible",
    )
  )
    return false;
  if (
    (f.verified && (r.manual || stale(r, now))) ||
    (f.ai && !["yes", "disclose"].includes(r.ai || "")) ||
    (f.public && app !== "open" && app !== "closing") ||
    (f.onsite && !r.rules?.some((p) => p.key === "onsite")) ||
    (f.remote && r.mode !== "online") ||
    (f.individual && !r.individual) ||
    (f.compatible && x.practical !== "eligible") ||
    (f.career && x.relevance.low < +f.career)
  )
    return false;
  return true;
}
