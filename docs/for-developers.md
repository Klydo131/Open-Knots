# For developers who fork Open Knots

You may copy and change this app under the [MIT License](../LICENSE). It can hold figures about people and their faith, so a small change can hurt somebody. This page says what must stay true, which test guards it, and what becomes your own duty.

## Start safely

1. Run `node --test` before you change anything. All tests must pass, and nothing needs to be installed.
2. Use made-up people only. `sampleRegister()` in `web/private.mjs` has some ready.
3. In the settings of your fork, turn on Actions (GitHub keeps them off in a new fork), private vulnerability reporting, secret scanning with push protection, and a rule that `main` accepts only pull requests with passing tests. Settings are not copied with a fork.
4. Write your own contact in [SECURITY.md](../SECURITY.md). Otherwise a report about your version goes to the wrong people.

## The two rooms

```
 file ──> Private room ──> publicCopy() ──> a person reads it ──> Public room ──> Builder, download
          encrypted         totals only                            no rows
          covered           five people or more                    no names
```

| Part | File | What it does |
| --- | --- | --- |
| Rules | `web/private.mjs` | Finds columns about people, makes the public copy. No screen and no storage, so it is easy to test |
| Page | `web/rooms.mjs` | The two rooms, the password question, the two minutes, the form at the door |
| Storage | `web/store.mjs` | Encrypts. Refuses `private` and `public` when nobody is signed in |

The rules at the door:

- **Never a row, only totals.** A column that points to a person can be neither shown nor grouped by.
- **Five people or more.** People are counted, not rows, so 52 gifts from one giver are one person.
- **No one person makes up more than half of a sum.**
- **Small groups are put together, not hidden.** A hidden figure can be worked out from the total. When one group is small, the next smallest joins it.
- **One figure, one way of grouping.** The app warns when a second copy could be subtracted from the first.

The number five and the half are our own choices, not numbers from the law. If you change them, make them stricter.

## Promises, and the tests that guard them

`test/promises.test.mjs` reads the source of the app. If one of these tests fails after your change, the change is probably wrong.

| Promise | Why it matters |
| --- | --- |
| The app talks to nobody but its own local server | No outside request can carry figures away |
| Nothing typed becomes part of the program (`innerHTML`, `eval` and the like) | A name in a table could otherwise run as code and read everything |
| Only `rooms.mjs` reads the Private room, and only `publicCopy` leads out | One door can be checked. Five doors cannot |
| Only the look and finished lessons are kept outside the encrypted store | `localStorage` is readable by everybody at the computer |
| No packages, and the one library inside has a known fingerprint | A poisoned package is a common way into a safe app |
| Every workflow action is fixed to an exact version | A tag can be moved to other code |

`test/rooms.test.mjs` tries to get a person out through the door, also with 400 random tables. `tools/rooms_smoke.py` does the same in a real browser and looks into its storage.

These tests stop accidents. They do not stop somebody who wants to remove them, so a person must still read each change to the files above.

## If you want to add…

| Wish | Do this |
| --- | --- |
| A new export from the Private room | Send it through `publicCopy`. Do not add a second door |
| A new kind of kept data | Add its key to `FIGURES` in `store.mjs`, or it is kept unencrypted. If it can point to people, add it to `ONLY_LOCKED` too |
| A server, a cloud or sign-in by internet | Stop and plan first. You then hold data for other people, and the law asks much more of you: contracts, access rules, logs, backups and a plan for a breach. The locks in this app were not made for that |
| Statistics about users, or crash reports | Leave them out. A crash message can quote a line of somebody's file |
| An AI helper | Give it public totals only, and tell the user where they go |
| Your own encryption | Do not. Use `web/lock.mjs` and `web/store.mjs`, which use the encryption of the browser |

## What the app cannot do for you

- It runs on the user's own device. A user who changes the code can read what they were able to open anyway. Roles and passwords here protect against other people, not against the owner of the account.
- Covered figures are not in the page, but the key stays in the memory of the browser while somebody is signed in. A harmful extension or program can use it.
- No outside security specialist has reviewed it. Do not tell your users that it is certified, or that it complies with a law.
- The license gives no warranty. Whoever decides why and how the records are used answers for them, usually the church organization. If you run a service, you answer too. See the [privacy kit](privacy-kit.md).
