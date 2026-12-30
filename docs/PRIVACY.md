# Privacy and trust

The browser stores profiles, project fields and extracted text, preferences, imports, comments and tracking in IndexedDB on the current origin. Static requests fetch bundled code and public data. There is no telemetry, AI inference, login, background polling of source sites or cloud sync. Opening an official link contacts that site. An explicit GitHub import sends only the public owner and repository name to api.github.com with credentials omitted. The CLI contacts the specified public sources and their robots endpoints.

Storage and JSON exports are not encrypted. Other people with access to the browser profile could read them. Avoid storing identity numbers, tokens or private keys. The starter profile is optional. A full export includes project text. Keep backups outside the repository and inspect them before sharing. Removing records does not erase user-created backup files, browser backups or copies retained elsewhere. Changing hostname, port or browser creates another storage context.

The app renders text via React and parses HTML inertly. The static CSP limits workers, scripts and API destinations. The Python client restricts schemes, ports, addresses and redirects, pins validated public addresses while retaining TLS checks, bounds response size and refuses unsupported response types. Source content has no execution privileges. Users must review imported URLs before opening them.

Clear personal data in Settings to reset this origin's app state. The tracker is shared by local profiles. Deleting a profile does not remove tracker notes. A fresh browser profile is advisable on shared devices. Do not share this GitHub Pages origin with untrusted scripts. No security audit or adversarial parser testing has been performed.
