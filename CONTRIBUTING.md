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
5. Keep the change focused, and explain what a user would notice in the pull request.

By contributing, you agree that your work is released under the [MIT License](LICENSE), and you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
