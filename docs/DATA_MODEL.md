# Dataset v1

The executable contract is [src/model.ts](../src/model.ts). Validate before use with `python collector.py` and `npx --no-install tsx tests/validate.ts public/data.json`. The TypeScript validator checks more fields and nested constraints than the Python preflight.

| Collection | Identity and content |
| --- | --- |
| sources | id, name, HTTPS url, status, optional verified, attempt, success and errors |
| events | id, title, organizer, source, url, verified, region, zone, mode, tags. Optional venue, start, end, state, description and references |
| roles | id, event, role, track, category, status, url, quote, verified. Optional opening, deadline, role start/end, application link, evidence, mode, field tags, fees, currency, rules, materials, reuse, AI policy, targets, topics and selection |
| local | version, language, profiles, projects, active IDs, tracker, filters, presets, weights and optional imported dataset |

A role inherits dates and format from its event unless overridden. An omitted field is unknown. A fee of zero means free registration only. Dates with times require an offset. Date-only strings preserve missing time information. Use an IANA event zone or `unknown`. Evidence timestamps reflect the saved check and do not establish a live opening. The event URL can be an official program announcement.

## Adding records

Download the dataset in Settings. Copy one source, event and role into a new JSON object under version 1. Replace IDs, links, labels and factual fields with the new official evidence. Remove unsupported fields. Ensure the parent IDs match. Use unique IDs that do not collide with the packaged records. Import the result with the local opportunities button. An import replaces the previous local opportunity set after confirmation. Imported rows are marked for review and cannot establish affirmative eligibility. Local data backup is a different format.

For a maintained public snapshot, verify all fields against official rules, retain minimal passages and review date conflicts before editing the dataset on a development branch. Never add personal files. Keep role IDs stable because saved tracker entries use them.

Deduplication compares normalized organizer and title, edition year, start date within a day and canonical links without campaign parameters. A near-title match uses character-bigram Dice similarity above 0.93 with the same URL and known year. Aliases retain event links. Distinct role titles, evidence or deadlines survive. Similar stories from separate years stay separate. Potential conflicts still need human review.

Some requested attributes, including capacity, alternative titles, honoraria and complex multi-stage dates, have no dedicated UI or fully structured fields in this alpha.
