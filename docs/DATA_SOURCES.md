> Historical V1.0 notes. See [V1.1 status and limitations](V1.1_REPORT.md). The public site serves main/docs.

# Public source ledger

Snapshot on 2026-12-30 UTC. The 11 events and 18 tracks have organizer pages or organizer-controlled calls. Verification here means a documented role on the cited page. It does not establish that an application portal will accept a given person today. Original passages, checks and field links are in [data.json](../public/data.json). Manual review is timestamped 14:26:08 UTC. Automated role checks ran through 14:28:37 UTC. Preserve the original attribution when redistributing.

| Source | Tracks | Acquisition and limitations |
| --- | ---: | --- |
| [FOSDEM](https://fosdem.org/2027/news/) | 4 | Public HTML index for leads and four exact passage checks. News also advertises RSS. Use [practical information](https://fosdem.org/2027/practical/), [dated recruitment](https://fosdem.org/2027/news/call-for-volunteers/), [stands](https://fosdem.org/2027/news/call-for-stands/) and [talks](https://fosdem.org/2027/news/call-for-main-track/). Task host robots returned 500 during automated testing. Check [tasks](https://volunteers.fosdem.org/tasks/) manually. |
| [HKSTP](https://www.hkstp.org/en/programmes/ideation) | 1 | Public HTML cohort window and evidence checks. Only the individual path is modeled. No assumption about later intakes. |
| [Apple](https://developer.apple.com/swift-student-challenge/) | 3 | Public HTML, two sessions and [student terms](https://developer.apple.com/swift-student-challenge/policy/). Software access predicates are a practical interpretation, not a requirement to own a device. |
| [ACM CHI](https://chi2027.acm.org/) | 4 | [Demos](https://chi2027.acm.org/authors/interactive-demos/), [posters](https://chi2027.acm.org/authors/posters/), [student competition](https://chi2027.acm.org/authors/student-research-competition/) and [workshops](https://chi2027.acm.org/2026/09/24/chi-2027-workshops-whats-new/). Manual only. Automated access showed an interstitial. Inconsistent countdown text or lack of confirmed active application state means unknown. |
| [iF Design](https://ifdesign.com/en/if-design-student-award) | 1 | Manual official call and [FAQ](https://ifdesign.com/en/if-design-student-award-faqs). Exact deadline time unavailable in the captured evidence. |
| Sessionize | 2 | Organizer calls for [London](https://sessionize.com/ai-native-devcon-ldn-2027/) and [PlatformCon Virtual](https://sessionize.com/platformcon-virtual-2027/). The [event API](https://sessionize.com/playbook/api) does not establish public CFP availability. Manual. |
| [OpenSearch](https://opensearch.org/blog/bring-your-opensearch-story-to-berlin-the-opensearchcon-europe-2027-call-for-proposals-is-open/) | 1 | Organizer announcement, manual. The link contains the submission instructions. |
| [MLH](https://fellowship.mlh.io/) | 1 | Public fellowship description verified manually. Contributor is the closest role. Cohort status unknown. Refresh failed with HTTP 400, previous evidence retained. |
| [Cyberport](https://www.cyberport.hk/zh-hk/entrepreneurship/hong_kong_programme/) | 1 | Traditional Chinese schedule, manual. Closed intake preserved for review. |

## Collection controls

Only the configured FOSDEM, HKSTP, Apple and MLH adapters attempt refresh. A successful check requires recorded role evidence, expected supporting fragments, a valid schema and the configured host. It does not detect every possible change in surrounding rules. A health timestamp refers to the most recent successful check, not every field on the website. Inspect failure details before use.

The collector checks robots, waits at least two seconds per host, makes at most two attempts on selected transient gateway failures, does not retry 403/429, limits redirects and reads at most 3 MB per response. Inaccessible pages stay cached. Verify site permission separately before adding an adapter. The discovery run returned six FOSDEM announcement links plus one HKSTP cohort candidate. Some overlap existing records. No lead is automatically promoted.

## Candidates outside the catalog

[Meetup](https://help.meetup.com/hc/en-us/articles/41467209211917-What-happens-to-my-API-access-when-my-Meetup-Pro-subscription-expires) and [Luma](https://docs.luma.com/reference/getting-started-with-your-api) have access requirements incompatible with the default no-subscription approach. [Eventbrite](https://www.eventbrite.com/platform/new/api) documents the shutdown of its general public event listing operation. [IEEE Xplore](https://developer.ieee.org/docs/read/Home) is a publication resource. None of these qualifies as a working discovery adapter.

The settings directory also includes Devpost, DoraHacks, NASA Space Apps, 赛氪, 我爱竞赛网, James Dyson Award, Red Dot, HKDC and GDG. API availability, feeds, structured data, permission and field completeness have not been individually confirmed for all candidates. These are links only. No access workaround is used. Tech VS in Shenzhen has no established official identity in this snapshot and is omitted. For unsupported sites, read the official page, then import a reviewed v1 dataset or use the local document path. Do not submit private material to source sites.
