# Scoring model

Scores are explainable heuristics. A high value never grants eligibility or predicts acceptance.

For active weight total W and known contribution S = Σ wᵢxᵢ, the complete score is 100 S/W. With unknown mass U, report [100 S/W, 100(S+U)/W] and coverage 100(W−U)/W. Round endpoints to integers. Remove N/A weights from W. When nothing is known the UI shows an unrated state. The numeric lower bound is used for ordering. Setting every weight to zero leaves the score undefined.

## Shared terms

* Text T = 0.48 BM25/(BM25+6) + 0.32 cosine + 0.20 taxonomy. Without taxonomy, divide the remaining sum by 0.8. No query gives an unknown component.
* Fit F is 1 for a selected role, 0 for another, unknown when no role preferences exist. Project preferences precede personal preferences.
* Career G uses BM25 of goals divided by itself plus 4. It falls back to T. Skill K uses the same transformation for the project stack or personal skills.
* Time H = min(1, weekly hours/required hours) where both are stated. Cost C is 0 for confirmed practical impossibility, 1 for free online participation or the comparable fee-within-budget indicator. Missing facts remain unknown.
* Readiness D is the fraction of required materials marked available on the selected project. No checklist or no project leaves it unknown.

## Default weights

| Model | Components in order |
| --- | --- |
| Personal | 30 career and preferred role, 25 K, 20 taxonomy, 15 H, 10 C |
| Project | 30 T, 25 role compatibility, 20 K, 15 maturity, 10 preparation |
| Development value | 25 G, 20 reuse, 20 networking, 15 portfolio, 10 learning, 10 convenience |

Personal career blends 70% G and 30% F when both exist and uses the available term otherwise. Project role compatibility uses F, or positive D if F is unknown, and drops to zero on project failure. Maturity maps idea, prototype, tested and deployed to 0.25, 0.5, 0.75 and 1 for exhibitors, founders, competitors and authors. Preparation uses D or H.

For roles without project submission, reuse is N/A. Otherwise explicit prohibition scores zero, confirmed compatible reuse one, all other cases remain unknown. Networking scores 1 for attendees, speakers, exhibitors, founders and volunteers and 0.4 elsewhere. Portfolio scores 1 for project roles and 0.25 otherwise. Learning scores 1 for attendees, authors and workshop participants and 0.5 otherwise. Free online convenience scores 1, otherwise C. These role priors are design assumptions without empirical calibration.

Edit weights in Sources & Settings. Inspect the raw retrieval signals and component contributions in a detail dialog. Cost ceilings never silently convert currencies. A wide range warrants manual checking.
