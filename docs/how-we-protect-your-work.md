# How Open Knots protects your work

This page is for the person who has to decide whether to trust the app, and for the IT person who is asked to check it. The first part has no technical words. Everything here can be checked, and the last part says how.

## In one minute

- **Your work stays with you.** There is no Open Knots server and no company that holds your figures. We cannot read your work, lose it, sell it or hand it over.
- **With an account, your work is locked on the device.** Somebody else who uses the computer sees the name of your office and nothing of your figures, slides or notes.
- **Figures about people have a room of their own.** The Private room is encrypted and covered. Only totals of five people or more can go from there to slides, after you have read them.
- **We cannot reset your password.** Nobody can. That is why there are three ways back in, and why the app asks you to try them.
- **It is not proven by an outside expert yet.** No security specialist outside the project has reviewed the app. Until that happens, and until your organization has finished its own [privacy impact assessment](privacy-impact-assessment.md), use practice figures or totals only, never real member records.

## If you forget your password

| Way back in | What you need | Good to know |
| --- | --- | --- |
| Recovery paper | Four made-up words on paper | Everyone gets one with a new account. After you use it, the app replaces it with a new one |
| Three helper cards | A phone call to two of three people you trust | One card alone opens nothing. The helpers need no app and no account. After you use them, the cards stop working |
| Fingerprint, face or device PIN | Your own phone or computer | Only in the web edition, on a device that supports it. It is an easy way to sign in each day, not a replacement for the paper |

Two things to know. An older account file still opens with the password, the paper or the cards of that day, so delete old files after a change. And whoever has two of your cards *and* your device or account file can open your work, so choose three people who do not live in one house.

## Who might try, and what happens

| Somebody who | Finds | What still depends on you |
| --- | --- | --- |
| Uses the same computer | Locked work, and the name and kind of work of your office | Sign out. The app does it after 30 minutes without a touch |
| Steals the device or finds your account file | The same locked work. They can guess at the password for as long as they like | A long password. The app refuses short ones, well-known verses and songs, and the name of your office |
| Finds your recovery paper | Four words that open nothing without your device or account file | Keep the paper away from the device. If it is lost, press **New paper** |
| Is one of your helpers | Five words that say nothing by themselves | Two dishonest helpers together, with your device or file, could open it |
| Calls a helper and pretends to be you | Nothing, if the helper checks your voice and asks a question that only you can answer | Tell your helpers that such a call can come. A copied voice can sound real |
| Sends a false report in your name | The office sees that your signature is missing | The office must look, and must have confirmed your account by phone |
| Has put a harmful program or browser extension on your device | Everything that you see and type | No app can prevent this. Keep the device up to date and use few extensions |
| Changes the web edition on its server | They could change the app itself | For sensitive work, use a copy that your IT person has checked, as shown below |

## Ask the app

Sign in, open **Account** and press **Check my protection**. The app looks into its own storage and tells you what is locked and what is left for you to do. It shows a piece of the stored work as somebody without your password would find it. Nothing is sent.

## Compared with the standards

We compared the app with NIST SP 800-63B revision 4 and with OWASP ASVS 5.0. These are written for services that run on a server, so some rules do not fit an app without one. This is our own comparison, not a certificate.

| Rule | Open Knots |
| --- | --- |
| A password alone has at least 15 characters, with no rules about signs or digits and no forced changes ([NIST 3.1.1](https://pages.nist.gov/800-63-4/sp800-63b.html)) | Done |
| Refuse passwords that are common or expected, such as the name of the service | Partly. There is a list of about 60 words, verses and sayings, and the name of the office. There is no check against lists of leaked passwords, because the app sends nothing out |
| A recovery code has at least 64 random bits and is replaced after use ([NIST 4.2](https://pages.nist.gov/800-63-4/sp800-63b/events/)) | Done on the device: about 73 bits on the paper, 72 bits behind the cards. An older account file still opens with the old ones |
| Encourage at least two ways back in | Done, as an invitation. It is not forced |
| Tell the person when an account was recovered | Partly. The Account page shows it. There is no email address to write to |
| Limit how often somebody can guess | Not possible for a file that somebody has copied. Each guess is made slow instead: 600,000 rounds of PBKDF2 with SHA-256, the number in the [OWASP list](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) |
| Use an approved cipher such as AES with GCM ([ASVS 11.3.2](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x20-V11-Cryptography.md)) | Done, with the encryption built into the browser |
| At least 128 bits of security ([ASVS 11.2.3](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x20-V11-Cryptography.md)) | The keys, yes. A password, a paper or two cards are weaker than that, as words that people can type always are |
| No password hints and no secret questions (ASVS 6.4.2) | Done |
| No sensitive data in browser storage ([ASVS 14.3.3](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x23-V14-Data-Protection.md)) | Not met. An app without a server has no other place. With an account the work there is encrypted. Without one it is not |

## For the IT person: check it yourself

1. **It is the public code.** The build gives the same file every time from the same source. Download the source of the version you were given, run `python3 tools/build.py`, and compare `sha256sum dist/Open_Knots_Studio_RC1.html` with the file that you received.
2. **It sends nothing.** Open the browser's developer tools, choose Network and use the app. The single file also carries a rule (Content-Security-Policy) that forbids connections. The one exception is the directory map in the local edition, where the local server reads the public Adventist OrgMast directory.
3. **It uses no outside packages.** There is nothing to install and no list of dependencies that somebody could poison. The project's own checks run on every change.
4. **The locks work.** `node --test` tries wrong passwords, changed files, one card alone, mixed cards and swapped storage. `tools/account_smoke.py` and `tools/touch_smoke.py` do it in a real browser. `tools/store_smoke.py` looks at what the browser keeps.
5. **Where to look.** `web/lock.mjs` locks files, `web/recover.mjs` holds the paper, the cards and the device lock, `web/card.mjs` holds accounts and signatures, `web/store.mjs` holds what is kept, and `web/private.mjs` decides what may leave the Private room. The promises that tests guard are in [For developers](for-developers.md).

A browser has no finished way yet to prove that a website sent the public code and not a changed one. [Mozilla describes the problem and an early trial](https://hacks.mozilla.org/2026/05/trustworthy-javascript-for-the-open-web/). Until then, a checked copy of the single file is safer than the web edition for sensitive work.

## If something goes wrong

- **You lost the paper or a card, and still know your password:** make a new paper or new cards, download a new account file and delete the older ones.
- **You think that somebody opened your account:** a new password does not take back what they saw or copied. Make a new account, move your work, and tell the offices that confirmed you to press **Stop trusting**.
- **You found a weakness:** see the [security policy](../SECURITY.md).
