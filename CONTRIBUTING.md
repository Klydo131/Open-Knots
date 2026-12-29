# Contributing to Open Knots

Thank you for helping. Open Knots is a local prototype for church membership reporting, released under the MIT License.

## Use synthetic data only

Never put real member names, register records, CSV exports or screenshots of real reports in an issue, a pull request, a test or a commit. Membership data shows religious affiliation, which the Philippine Data Privacy Act treats as sensitive personal information. Make up fictional churches and counts instead, as the tests do.

## Before you start

- For a bug, open an issue with the steps to reproduce it and the Node version you used.
- For a larger change, open an issue first so we can agree on the approach.
- Security problems go through [SECURITY.md](SECURITY.md), not a public issue.

## Making a change

1. Use Node.js 22.24.0, 24.24.0 or 26.15.0 or later. The project has no dependencies, so there is nothing to install.
2. Run `node --test` before and after your change. All tests must pass.
3. Add a test for any change to how reports are read, counted, approved or exported.
4. Keep the app local: it must stay bound to 127.0.0.1 and make no new outside requests.
5. Keep the promises in [For developers who fork Open Knots](docs/for-developers.md). `test/promises.test.mjs` guards them. For a change to the Private room, also run `python3 tools/rooms_smoke.py`.
6. Keep the change focused, and explain what a user would notice in the pull request.

When you rename a button or move a step, run `python3 tools/learn_smoke.py`. It plays all eight lessons on a desktop and a phone, so a lesson can not point at something that is gone.

## Checking words against figures

`node tools/proof_bench.mjs` tries the rules of **Check slides** on true and wrong sentences. A true sentence that is called wrong costs more trust than a mistake that is missed, so a new rule must keep that number at zero. New sentences for `tools/proof_cases.json` are welcome, with made-up names and figures only. Once a sentence has been used to change a rule, it no longer measures how the rules do on new writing.

`node tools/renew_bench.mjs` does the same for the sentences that follow new figures. The two numbers to keep low are sentences changed wrongly, and sentences that are out of date while nobody is told. Asking a person is always better than either.

`node tools/usual_bench.mjs` measures the rule behind **the usual range** (`web/usual.mjs`) on made-up churches where the truth is known: how often it calls chance unusual, and how often it sees a real change. Keep the worst false alarm under 5 in 100 and never use a hidden or incomplete figure, because a range could give it away. `tools/usual_smoke.py` tries it in the browser.

`node tools/fair_bench.mjs` does the same for **the comparison by size**. Keep the share of places accused wrongly at 5 in 100 or less in every line. Never put a hidden, waiting or unknown figure into it, and never turn it into a ranking.

`node tools/decide_bench.mjs` measures **What we decided** when nothing was done after a weak quarter. Keep the share called more than usual under 1 in 100, and never let any text say that a decision caused a result.

## Movement must be smooth, on every device

This is a rule, not a wish. A change that moves something, or changes a page, is ready when both tools below pass. They need Playwright for Python and the server on port 4876.

- `python3 tools/smooth.py` slows the processor to a quarter. While something moves, the page may use at most 10 ms of each frame, the budget in [web.dev's RAIL model](https://web.dev/articles/rail).
- `python3 tools/devices.py` opens every page in 16 sizes, from 320 to 3840 pixels wide, and lists anything cut, covered, too small to tap, outside the page, or squeezed into the middle of a wide screen.

To get there: move only `transform`, `opacity` or a canvas. Draw once per frame. Let people interrupt a movement. When a device is slow, lower the detail, not the number of frames. Follow the person's choice in **Comfort**: Gentle and Still must work too.

## Working with Claude Code (optional)

`.claude/settings.json` lists the three plugins we develop with: pstack (engineering playbooks), ponytail (smallest complete change) and caveman (short replies). Claude Code does not install them by itself. After you trust the folder, run once:

```bash
claude plugin marketplace add Klydo131/plugins --scope project
claude plugin marketplace add Klydo131/ponytail --scope project
claude plugin marketplace add Klydo131/caveman --scope project
claude plugin install pstack@cursor-plugins --scope project
claude plugin install ponytail@ponytail --scope project
claude plugin install caveman@caveman --scope project
```

Ponytail and caveman run hook scripts on your computer when a session starts and on each prompt, so read them first if you are unsure. Start a task with `/pstack:poteto-mode`. Caveman shortens chat only: code, documentation, commits and pull requests stay in plain English.

By contributing, you agree that your work is released under the [MIT License](LICENSE), and you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
