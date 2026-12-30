# Rule evaluation

Each rule names an axis and has a predicate, optional evidence passage, URL, stage, optionality and remediability. Nested all, any and not support alternative conditions. Leaves use equality, gte, lte, in or between. The UI shows the tested data and the original passage. An attribute's absence never creates evidence of a restriction.

A verified match is eligible. An unmet mandatory predicate blocks that axis. Missing evidence or attributes produce unknown. A borrowable device or a fixable unmet requirement yields conditional. For AND, a definite failure dominates, followed by unknown, conditional, then success. For OR, success dominates, followed by conditional, unknown, then failure. NOT swaps definite truth values. Optional top-level rules appear in the trace without affecting the verdict. Empty axes are unknown.

| Example | Interpretation |
| --- | --- |
| Institution equals University X | A confirmed different institution fails. Comparison normalizes case and Unicode, not university aliases. |
| Apple development | Mac plus Xcode, or Mac/iPad plus Swift Playground. This is a tool-access model derived from the software requirement. Android alone supplies no answer. |
| In-person stage | Explicit onsite ability takes priority. Compare stated city and travel choices. Unknown city and no travel alone do not establish that travel is necessary. |
| Budget | Match currency before comparing. An incomplete cost total stays unknown unless a known minimum already exceeds the budget. |
| Existing work | A new-only rule blocks a reused project. Personal eligibility is evaluated separately. |
| Prior publication | CHI demos can reuse work with a novel aspect. Prior publication needs publication history. |

A formal review flag keeps ambiguous rules unknown unless a known restriction already excludes the participant. For example, Apple's country-dependent age and education alternatives still require manual checking. Individual HKSTP criteria do not decide eligibility of a corporate applicant.

Text extraction in collector.py proposes review candidates. It recognizes a bounded set of English and Chinese phrases, number and ISO date patterns, exclusions and explicit alternatives. Exceptions and ambiguous negatives go to review. It does not turn arbitrary natural language into verified policy. Location aliases, visas, exact travel times, currency conversion and undocumented venue duties require user review.
