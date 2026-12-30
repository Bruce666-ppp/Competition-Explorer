import type { Dataset } from "./model";
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]/gu, "");
function canonical(s: string) {
  const u = new URL(s);
  u.hash = "";
  [...u.searchParams.keys()]
    .filter((k) => k.startsWith("utm_"))
    .forEach((k) => u.searchParams.delete(k));
  return u.href.replace(/\/$/, "");
}
function grams(s: string) {
  return new Set(
    Array.from({ length: s.length - 1 }, (_, i) => s.slice(i, i + 2)),
  );
}
function similar(a: string, b: string) {
  const x = grams(a),
    y = grams(b);
  return (2 * [...x].filter((k) => y.has(k)).length) / (x.size + y.size || 1);
}
export function dedupe(d: Dataset) {
  const events: Dataset["events"] = [],
    alias = new Map<string, string>();
  const edition = (e: (typeof events)[number]) =>
    e.start?.slice(0, 4) || e.title.match(/\b20\d{2}\b/)?.[0];
  for (const e of d.events) {
    const match = events.find(
      (x) =>
        edition(x) === edition(e) &&
        normalize(x.organizer) === normalize(e.organizer) &&
        ((!x.start && !e.start) ||
          (!!x.start &&
            !!e.start &&
            Math.abs(Date.parse(x.start) - Date.parse(e.start)) <= 86400000)) &&
        ((normalize(x.title) === normalize(e.title) &&
          (!!edition(e) || canonical(x.url) === canonical(e.url))) ||
          (!!edition(e) &&
            canonical(x.url) === canonical(e.url) &&
            similar(normalize(x.title), normalize(e.title)) > 0.93)),
    );
    if (match) {
      alias.set(e.id, match.id);
      match.references = [
        ...new Set([
          match.url,
          e.url,
          ...(match.references || []),
          ...(e.references || []),
        ]),
      ];
    } else events.push({ ...e });
  }
  const ids = new Set<string>();
  const roles = d.roles
    .map((r) => ({ ...r, event: alias.get(r.event) || r.event }))
    .filter((r) => {
      const key = [
        r.event,
        r.role,
        normalize(r.track),
        r.deadline,
        r.status,
        canonical(r.url),
        r.quote,
        JSON.stringify(r.rules),
      ].join("|");
      if (ids.has(key)) return false;
      ids.add(key);
      return true;
    });
  return { ...d, events, roles };
}
