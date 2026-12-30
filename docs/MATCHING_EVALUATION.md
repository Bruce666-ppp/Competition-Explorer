# Matching evaluation

Run `npm run bench` after `npm ci`. The checked-in [labels](../tests/labels.json) fix the evaluation clock at 2026-12-30 15:00 UTC. Ten hand-authored queries use binary relevance against 18 source-backed roles. A positive is a matching track for the stated topic and role. Each query has one or two positive IDs. All others are negatives for this small test. There was no independent panel, blinded judgment or held-out validation. The same examples informed design.

| Method | Precision@5 | Recall@10 | nDCG@10 |
| --- | ---: | ---: | ---: |
| Keyword overlap | 0.140 | 0.550 | 0.549036 |
| TF-IDF cosine | 0.140 | 0.550 | 0.475222 |
| BM25 | 0.140 | 0.550 | 0.475222 |
| Hybrid | 0.240 | 1.000 | 0.983944 |

Each row is a macro-average. Precision divides relevant top-five hits by five even if fewer hits are returned. Recall divides relevant top-ten hits by the number of positives. DCG weights rank i from one by 1/log₂(i+1), then divides by the ideal list's gain. Zero scores are omitted. Baselines use unexpanded text queries. Hybrid adds expanded queries, role preferences, domain matching and exclusion rules. The bundled comparison cannot isolate the contribution of any one change. The maximum possible mean precision here is only 0.24. Do not extrapolate these numbers to other catalogs.

## Controlled fixtures

Six fictional short texts yielded keyword precision 0.652174 and recall 0.9375 by micro-averaged exact term matches. Expected domain included in 6/6 predicted sets. First recognized role correct on 6/6 phrases. Nine separate fictional predicates yielded eligible-class precision 3/3, recall 3/3 and zero false eligible outputs among six nonpositive cases, including unknown and conditional examples. This is a regression check, not a safety guarantee. See [document tests](TEST_REPORT.md).

One local Windows run on Node 26.13.1 measured 11.1753 ms for the 18-record index, 1.35558 ms per hybrid query on average, and 0.000369 ms per leaf rule across 9,000 evaluations. These small warm/cold timings vary and exclude browser rendering and network time. Repeat measurements before making performance decisions.

Next evaluation should use independently reviewed multi-grade labels and harder negatives, more Chinese-source opportunities queried in English, real long slides, OCR cases and out-of-domain projects.
