# Local ingestion

| Input | Extracted content | Limit |
| --- | --- | --- |
| PDF | PDF.js text runs grouped by page, preserved end-of-line hints | Empty text is flagged as blank or possibly scanned. No OCR or image interpretation |
| DOCX | Paragraph text from word/document.xml | Headers, embedded files and formatting are not interpreted |
| PPTX | Numbered slide and notes XML, in numeric order within each type | Notes retain XML part numbers. Graphs and visual layouts are not interpreted |
| TXT, Markdown, JSON | UTF-8 text or formatted JSON. A root text field is accepted for CLI results | Invalid JSON is rejected |
| HTML | Inert text and description metadata through parse5 | No external resource loading or script execution |
| Public GitHub | Repository metadata, declared language, topics, homepage and README via the public API | Rate limits, CORS and missing README are surfaced. No private authentication |

The file limit is 12 MiB. Plain inputs are capped at 1.5 MB. Office extraction bounds selected XML bytes, archive entry count and XML declarations. PDF processing caps pages at 80 and requests cancellation after 30 seconds. The project importer caps total extracted content at 400,000 characters across 80 parts. Feature extraction samples up to 60,000 characters after line cleanup. Use small, trusted files. Limits cannot guarantee isolation from every malformed document.

For a public webpage run `python collector.py --url https://fosdem.org/2027/practical/ --out page.local.json` using a fresh filename. Add this JSON to the project. Alternatively paste text or save the webpage as HTML or PDF. Do not send credentials or private URLs. The CLI uses only public HTTPS and obeys robots rules. The output is source text plus review candidates, not a publishable opportunity record.

The candidate list cites a source part, matching clause and heuristic status. Confirmation records a reviewed sentence. Explicit structured fields remain under user control. Removing a source also clears confirmed candidates and recomputes suggested terms. The app stores extracted text, not original binary files.
