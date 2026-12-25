# Security policy

Open Knots is a local prototype. It is meant to run only on 127.0.0.1 with practice figures or totals. It is not ready for real church membership records. Tables about people belong only in the Private room, and until your organization has finished its assessment only made-up ones.

Before using real member records, complete the [privacy impact assessment](docs/privacy-impact-assessment.md).

If you make your own version, read [For developers who fork Open Knots](docs/for-developers.md) and put your own contact here.

What the app protects, what it does not and how to check it: [how Open Knots protects your work](docs/how-we-protect-your-work.md).

## Reporting a problem

Please report security problems privately to the maintainer, through GitHub's private vulnerability reporting where it is turned on for this repository. Until then, tell the person who gave you the app. Do not open a public issue for a security problem.

## Supported versions

Only the latest commit on `main` receives fixes.

## Scope

In scope: the local server (`server.mjs`), the CSV importer and exports (`web/model.mjs`), the OrgMast directory reader (`directory.mjs`), locked files and mailboxes (`web/lock.mjs`), accounts, confirmations and signatures (`web/card.mjs`, `web/account.mjs`), the ways back into an account (`web/recover.mjs`), what is kept encrypted on the device (`web/store.mjs`), hidden small counts (`web/history.mjs`), the Private and Public rooms (`web/private.mjs`, `web/rooms.mjs`), files opened from other people in any page, and feedback notes (`web/notes.mjs`).

Out of scope: running the app on a public network, which the project does not support.
