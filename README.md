# Open Knots

A local reporting prototype for reconciling organization submissions, reviewing evidence and exporting approved totals. The first workflow is Adventist membership reporting.

## Run locally

Use a fully patched Node.js LTS release (22.24.0 or 24.24.0 minimum for those lines). See the [December security releases](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases). Run `node server.mjs` and open `http://127.0.0.1:4876`. Run `node --test` to check the reconciliation rules. No third-party packages are required.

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

## Presentation studio

Start in Studio with a fictional example, or import a CSV. Select a calendar quarter, union and reporting level. Choose a local field or church when applicable. Studio uses register events only, grouped by reporting date. A missing month means no register rows for that measure. An explicit zero is distinct from missing data. A month with some rows does not establish complete coverage.

Studio hides organization names by default for imported slides. Turning names on affects previews, presentations and PNGs. Changing scope resets the choice. Avoid identifying information in custom titles. Use Slide design to change the deck title, theme, chart type, column depth and included measures. Bars are the default for comparisons. The optional 3D treatment shades the columns without rotating the axes. Present uses arrow keys or on-screen controls. Export 4K PNG saves the selected slide at 3840 × 2160. Imported slides require union-quarter approval before presentation or export. New evidence can reopen approval. Session data and slide choices disappear on refresh.

**Use synthetic records only.** Scope filters are for a single operator. Anyone with this workspace can switch entities and inspect source data. Studio hides positive totals below five and suppresses a measure’s monthly breakdown if a monthly count is 1–4. This design choice is not a guarantee of anonymity. Related reports, organization names and custom titles can reveal information. The existing stakeholder report and CSV exports are separate and do not use this suppression. Before real deployments, add server-side organization permissions and review disclosure across all outputs.

Design references: [Chart comparisons](https://analysisfunction.civilservice.gov.uk/support/communicating-analysis/introduction-to-data-visualisation-e-learning/module-5-bar-charts/), [Philippine Data Privacy Act](https://privacy.gov.ph/Data-Privacy-Act/), [ONS disclosure controls](https://cy.ons.gov.uk/methodology/methodologytopicsandstatisticalconcepts/disclosurecontrol/policyonprotectingconfidentialityintablesofbirthanddeathstatistics).

## Studio 0.3

Each chart uses a descriptive headline calculated from its displayed values. Missing months and withheld breakdowns disable trend statements. The quarterly title appears in the footer. Read chart as a table shows the same disclosure limits in plain HTML. Present and Export 4K PNG work as before. Print / Save PDF opens the browser print dialog for the selected slides only. Use landscape, no headers or margins, and Save as PDF if supported. Printed charts are raster images. Use the in-app table for accessible text.

The self-contained HTML edition omits live directory access and server demo fixtures. Use only synthetic data. The app is a local prototype with no account boundaries. Reload clears the session.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, use synthetic data only, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems as described in [SECURITY.md](SECURITY.md).

## License

Open Knots is released under the [MIT License](LICENSE). The bundled Instrument Sans font is under the SIL Open Font License; see `web/instrument-sans-LICENSE.txt`.
