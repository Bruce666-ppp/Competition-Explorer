> Historical V1.0 notes. See [V1.1 status and limitations](V1.1_REPORT.md). The public site serves main/docs.

# Known limitations and next work

## Implemented and exercised

Static discovery, role-aware representation and lifecycle, filters, profile and project management, multilingual text extraction, three-axis reasoning, scoring ranges, tracking, restore, source inspection and public evidence refresh have local coverage. See [test report](TEST_REPORT.md).

## Partial or limited

* Only 11 events from nine source families. Nine of the ten category IDs have data. Open calls is available as a filter without its own seeded track. There is no claim of complete coverage of any city, industry or region.
* Two discovery families and three successful evidence-refresh families. New leads require human review. The system does not independently discover every new annual edition. Review role-specific links before applying. Some application links lead to the instructions page.
* The rule dictionary covers explicit patterns. Complex exception handling, location aliases, dates across stages, hardware prerequisites and individual education pathways require review. Stage tags are displayed. The engine does not simulate every choice of future round or every policy exception.
* Profiles, project fields and materials are local. The tracker is shared across profiles. One current snapshot and one local import are supported. Large projects, several concurrent browser tabs and bulk backups need further testing. Backups larger than 15 MiB cannot be reimported as a single file.
* Basic clustering and lexical retrieval only. The included benchmark is small and self-labeled. Scores have incomplete coverage for many tracks. Material estimates start at one hour and must be adjusted.
* Free text, technical errors from sources, imported labels and quotations can remain in their original language. The English and traditional Chinese UI are template based and have not received native-speaker review.
* HTML import uses the local CLI or a saved file. Browser URL ingestion is restricted to public GitHub repositories. DOCX and PPTX preserve text without reconstructing layout or identifying every heading. No OCR or visual understanding.
* No paid integrations, automatic application, scheduled background notifications, live global web search, ICS export, private cloud sync or named sample-project library. The optional university starter profile is editable. Workflow templates are unexecuted and publication remains disabled.

## Recommended next milestone

Have independent reviewers confirm track availability, rule mappings and material lists with official organizers. Expand public Chinese-language and open-call coverage, develop source-specific tests for changing markup and validate all candidate access terms. Follow with a blinded multilingual benchmark, representative Office files, assistive technology checks and a separate review before any deployment.
