# Retrieval design

## Preprocessing

Normalize Unicode NFKC, lowercase, convert traditional forms with OpenCC and remove markup and excess space. English tokens pass a small stop list and suffix stripper. Chinese sequences produce adjacent character pairs. An editable multilingual dictionary emits canonical domain and role tokens, so that HCI, human-computer interaction and 人機互動 can meet in the same posting list. These are deterministic rules, with no translation of source passages.

Feature extraction splits clauses, removes duplicate lines, scores tokens with log(1 + count) × corpus IDF and gives adjacent English word pairs a count increment of 0.68. The top 16 terms are suggestions. Domain presence and regular expressions identify evidence candidates. For example, the controlled sentence “We plan a rehabilitation prototype for UAV control” suggests rehab and uav, with prototype marked planned. Confirming a clause does not assert independently verified achievements.

## Index and query

A document is one role with parent metadata. Field weights are title 3, role and track 2, tags 2, topics 2, requirements 1.5, materials 1.4, description, target, selection and organizer 1 each. Change fieldWeights in src/nlp.ts or pass weights to index(). The posting frequency f is the sum of per-occurrence field weights. Document length L sums the same frequencies.

For N records and document frequency df, IDF = ln(1 + (N − df + 0.5)/(df + 0.5)). Document vector entries equal ln(1 + f) × IDF. The query uses its own counts and the same IDF. Cosine is q·d/(‖q‖‖d‖), zero when a vector is empty.

BM25 = Σ IDF(t) × 2.2 f(t) / [f(t) + 1.2(0.25 + 0.75 L/mean(L))] over distinct query terms. Posting hits also give a literal overlap baseline. Taxonomy affinity averages each query domain's best match, with 1 for exact, 0.65 for parent or child, 0.32 for siblings or a related term and 0 otherwise. An absent domain set is unknown.

The UI uses expanded BM25 for free-text filtering. Reverse matches need a text or domain hit by default. The engine evaluates independent constraints, then computes scores. Sorting by explicit search prioritizes its BM25, followed by the lower bound of relevance and the project/profile BM25 as tie-breaker. Guests without a query see one role per event before repeated tracks. Users can choose earliest deadlines or development value.

See [scoring](SCORING_MODEL.md), [evaluation](MATCHING_EVALUATION.md) and [source limits](KNOWN_LIMITATIONS.md).
