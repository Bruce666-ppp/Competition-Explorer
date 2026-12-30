# Participation roles

Role IDs are centralized in [model.ts](../src/model.ts) and localized in [labels.ts](../src/labels.ts). Extending them requires a build. One event can have multiple roles, and one role may have multiple named tracks. A track's status is independent of other tracks.

| ID | Evidence to require |
| --- | --- |
| attendee | Registration or an explicit walk-in policy |
| speaker | A call for talks or explicit invitation policy |
| exhibitor | A submission route for stands or demos |
| competitor | Contest rules and actual intake |
| author | Paper, poster or contributor call |
| founder | Startup program application |
| workshop | A documented session participation route |
| volunteer | Recruitment notice or task sign-up |

The [FOSDEM visitor policy](https://fosdem.org/2027/practical/), [speaker call](https://fosdem.org/2027/news/call-for-main-track/), [stands call](https://fosdem.org/2027/news/call-for-stands/) and [volunteer notice](https://fosdem.org/2027/news/call-for-volunteers/) demonstrate the separation. Visitors can walk in. Main track and stand deadlines are past in the snapshot. Volunteer status follows the dated notice and [task list](https://volunteers.fosdem.org/tasks/), subject to remaining shifts.

Closed, invitation-only, nomination-only and unavailable roles are excluded by default. Waitlist and uncertain roles retain their own labels. A completed or cancelled event closes participation. No next edition is generated. Opening transitions require a dated official window and recent verification. If the exact deadline hour is unknown, the status becomes uncertain inside the possible closure interval from UTC+14 to UTC−12, then closes. Exact timestamps are compared as instants. After 30 days an open snapshot loses its open label.
