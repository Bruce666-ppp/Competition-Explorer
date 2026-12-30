# Architecture

The static client reads a versioned snapshot and performs retrieval locally. The acquisition process never receives profile or project information.

```text
official pages -> collector.py -> evidence checks / candidate review
                                     |
                              public/data.json
                                     |
                          Zod -> dedupe -> entries
                                     |
profile / project -> NLP -> weighted index -> rule traces -> ranking
       ^                                                      |
       +--- IndexedDB <- review, save and track <- React views
```

| Layer | Implementation |
| --- | --- |
| Acquisition | Standard-library Python HTTPS, pinned public addresses, robots checks, throttling, exact evidence checks, candidate extraction |
| Contract | src/model.ts, src/dedup.ts, tests/validate.ts |
| Search | src/nlp.ts, OpenCC, multilingual aliases, weighted postings and document norms |
| Reasoning | src/logic.ts, pure predicates, lifecycle, gaps, filters, A/B/C weights |
| Ingestion | src/documents.ts, dynamically loaded PDF.js worker, streaming fflate, XML DOM and inert parse5 tree |
| Interface | React, TypeScript and Vite. Discover, Workspace, Details and Manage share one context |
| Persistence | idb-keyval in the current origin. Public data remains separate. Changes to imported data rebuild the index |

A static host needs no API server. Python runs separately because browsers enforce CORS and should not fetch arbitrary hosts from a private network. Using fflate avoids a second Office archive parser. A compact standard-library collector avoids Python package installation. A standalone Node launcher serves only the built files. Workflows are manual artifact builders.

Search operates in memory. Posting accumulation scales with the query's posting lists, followed by a linear pass for scoring and a sort. Deduplication is pairwise for this small corpus. For larger deployments, block candidates by organizer and year, move extraction into workers and split per-project storage. No shared backend, vector service or AI credentials are required.
