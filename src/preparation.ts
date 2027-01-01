import { list, type Entry, type Fields } from "./model";
import { status } from "./logic";

// Planning assumptions in focused hours. Unbounded creative work needs a user estimate.
export const effort: Record<string, number> = {
  form: 1,
  eoi: 2,
  proposal300: 5,
  abstract: 3,
  talk: 1,
  description: 2,
  video: 6,
  image: 2,
  images: 4,
  floor: 4,
  repo: 2,
  access: 2,
  forms: 2,
  enrollment: 1,
  zip: 1,
  essay: 4,
  summary500: 6,
  teamBuild: 6,
  pitch: 18,
  portfolio: 12,
  letter: 2,
  slides: 6,
};
export const day = 86400000;
export function plan(
  r: Entry,
  profile: Fields,
  project?: Fields,
  now = Date.now(),
  custom: Fields = {},
) {
  const app = status(r, now);
  const weekly = Number(profile.hours || 10);
  const target = r.deadline;

  // Use the start of the printed calendar date when no time is given.
  const due = target ? Date.parse(target) : NaN;
  const left = (due - now) / day;
  const tasks = [
    ...new Set([
      ...(r.materials || []),
      ...(r.reuse === "no" ? ["newWork"] : []),
    ]),
  ];
  const hours = (k: string) =>
    custom[k]?.trim() ? Number(custom[k]) : effort[k];
  const skill = profile.skills?.trim() || "";
  const teamRule = r.rules?.find((p) => p.key === "team" && p.op === "between");
  const teamBounds = Array.isArray(teamRule?.value) ? teamRule.value : [];
  const confirmed =
    r.reuse === "no" && project?.existing !== "no" ? [] : list(project?.assets);
  const missing = tasks.filter(
    (k) =>
      (!project && k !== "teamBuild") ||
      k === "newWork" ||
      (k === "teamBuild"
        ? !(
            Number(profile.team) >= Number(teamBounds[0]) &&
            Number(profile.team) <= Number(teamBounds[1])
          )
        : !confirmed.includes(k)),
  );
  function calculate(items: string[], personal = false) {
    const work = items.map(hours);
    const total =
      tasks.length &&
      weekly > 0 &&
      weekly <= 168 &&
      work.every((x) => Number.isFinite(x) && x >= 0 && x <= 10000)
        ? work.reduce((a, b) => a + b, 1)
        : null;
    const rawDays = total == null ? NaN : Math.ceil((7 * total) / weekly);
    const days = Number.isFinite(rawDays) && rawDays <= 36500 ? rawDays : null;
    const buffer = days == null ? null : Math.ceil((days - 1) * 0.2);
    const span = days == null || buffer == null ? null : days + buffer;
    const latest =
      span != null && target
        ? new Date(Date.parse(target.slice(0, 10)) - span * day)
            .toISOString()
            .slice(0, 10)
        : null;
    const verdict =
      app === "soon" && !!target
        ? "upcoming"
        : !target ||
            days == null ||
            span == null ||
            r.manual ||
            app === "unannounced"
          ? "unknown"
          : app === "closed" || left < days
            ? "late"
            : left < span + Math.max(2, days * 0.25)
              ? "tight"
              : "comfortable";
    return { items, total, days, buffer, latest, verdict, personal };
  }
  return {
    tasks,
    hours,
    weekly,
    skill,
    left,
    zero: calculate(tasks),
    personal: calculate(missing, true),
  };
}
export function section(
  r: Entry,
  app: string,
  key: string,
  prep: string,
  now: number,
) {
  if (!key) return true;
  if (key === "newest") {
    const age = now - Date.parse(r.discovered || r.verified);
    return age >= 0 && age <= 14 * day;
  }
  if (["open", "closing", "soon"].includes(key))
    return key === app || (key === "open" && app === "closing");
  return prep === key;
}
