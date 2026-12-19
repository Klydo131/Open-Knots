# Open Knots

A local reporting prototype for reconciling organization submissions, reviewing evidence and exporting approved totals. The first workflow is Adventist membership reporting.

## Run locally

Use Node.js 22.24.0 or later (the December 9, 2026 security release). Node.js 22 stops receiving fixes on April 30, 2027, so plan to move to Node.js 24 LTS before then. Run `node server.mjs` and open `http://127.0.0.1:4876`. Run `node --test` to check the reconciliation rules. No third-party packages are required.

1. Open **Import data** and download the CSV template.
2. Import prepared reporting data. Use synthetic data for prototype evaluation.
3. In **Review reports**, check each church week against the membership record. Compare the received reports with the expected roster for each mission or conference, submit its summary, then verify the expected field summaries and approve the union quarter.
4. Open the **Stakeholder report** after approving a quarter. Export its CSV for Excel, Power BI or Google Sheets, or its chart PNG for PowerPoint.
5. Open **More → Map & sources → Load directory** to see current public OrgMast hierarchy for the Philippines and selected administrative office locations. Choose a union to see its local fields, including those without mapped locations. Choose **View institutions → Load institutions** to compare published locations with OrgMast organization records for four selected Philippine institutions. Open **More → Library & history** for activity and approved JSON snapshots.

Leaving **Import data** while a file is being read cancels that import. Demo CSV downloads include a demo filename and a `source` column. CSVs exported from imported records retain the original five columns.

The overview banner is an original composition rendered locally with [Shaders 4.0.5](https://github.com/Klydo131/shaders). The app serves the rendered WebP and an Instrument Sans font subset locally. The font license accompanies the font file.

## Data contract

- Columns are `date,church,mission,union,metric,reporter,event_ref,count`. Files use UTF-8 and unquoted fields. Use the reporting date confirmed by the field in YYYY-MM-DD. The `mission` column holds the local field code, including conferences. Organization and reporter fields use lowercase slugs, and counts are whole numbers.
- Register events use `register`, count 1 and a stable opaque `evt-` reference scoped to the church. A blank reference with count 0 declares an explicit zero for a church week, metric and quarter. Ministry claims use a ministry slug, a blank reference and a count.
- Metrics are `baptism`, `former_member_baptism`, `profession_of_faith`, `membership_removed`, `transfer_in`, `transfer_out` and `death`. The `baptism` key counts membership additions by baptism apart from former-member baptisms. `membership_removed` is a pilot category. Review previously prepared `baptism` rows against this definition before reusing them. An official adapter needs distinct losses, adjustments and opening and closing balances.
- Exact row replays are skipped. Conflicting references, hierarchy changes and register-zero conflicts reject the full batch. New evidence reopens the affected church-week check, field summary and union approval in this workspace.
- Ministry claims remain visible during reconciliation. Only register events contribute to totals. The app detects excess or differing claim counts. Reviewers verify underlying overlap and coverage.

## Scope

The server binds to loopback. The browser keeps imports, activity and approvals in the current tab. The app records practice checks in one tab with manual coverage attestations. Weekly intake and calendar quarters are this pilot’s cadence. Official filing follows the applicable field calendar and reporting rules. See the [2025 Church Manual](https://gc.adventist.org/wp-content/uploads/2025/10/Seventh-day_Adventist_Church_Manual-2025-10-13.pdf) and [Adventist Statistics](https://www.adventiststatistics.org/). Durable storage, role-based access, vendor adapters and telemetry are future work.

The directory refresh requests public organization records from [Adventist OrgMast](https://orgmast.adventist.info/) on demand. When a refresh fails, the latest result retained in memory is marked with its earlier check time. Office points use separately dated address-derived coordinates from the [Adventist Directory](https://www.adventistdirectory.org/). The basemap uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/). Directory records have no membership totals and are independent of imported reports. Institution records use the same on-demand pattern. The pilot lists selected education, healthcare and publishing records. Locations cite institution sources separately from the OrgMast directory listing.

An operator can start the app with `node server.mjs --demo PATH_TO_SYNTHETIC_CSV` to load a separate private lab fixture. Keep fixture and output data outside the repository.
