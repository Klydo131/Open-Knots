# Privacy impact assessment (draft)

This is a starting draft, not a completed assessment. Any church organization that wants to use Open Knots with real member records needs to complete and sign off its own assessment first. It follows the three parts that the Philippine National Privacy Commission asks a privacy impact assessment to cover: the personal data flow, the data privacy principles, and the risks with the measures that address them ([NPC guide](https://www.privacy.gov.ph/wp-content/uploads/2017/08/02-Privacy-Impact-Assessment.pdf)).

Until that is done, use synthetic data only.

## Why this matters

Church membership records show a person's religious affiliation. The Data Privacy Act of 2012 treats religious affiliation as sensitive personal information (Section 3(l)), and Section 13 limits when it may be processed ([RA 10173](https://www.privacy.gov.ph/data-privacy-act/)). A count of one baptism in a small church in one week can point to a single person.

## 1. Personal data flow

| Stage | What the app handles | Where it is kept | Who can see it |
| --- | --- | --- | --- |
| Import | Reporting date, church, mission and union codes, measure, reporter type, an opaque `evt-` reference and a count. The CSV has no names, contact details or membership IDs by design. | Browser storage on this device until cleared | Anyone using that browser |
| Review and approval | Which church weeks were checked, which field summaries were submitted and which quarters were approved, with slide notes and saved snapshots | Browser storage on this device until cleared | Anyone using that browser |
| Session backup | Every imported row plus the review and approval steps | A file wherever the operator saves it, encrypted when the operator gives it a password | Anyone who has the file and its password, or the file alone when it was saved without one |
| Exports | Stakeholder CSV, PNG, PDF and PowerPoint slides | Files the operator saves | Anyone who receives them |
| Review snapshots | Quarterly totals for one organization, with counts of 1 to 4 refused | The local server's memory for 15 minutes | Holders of the viewer, reviewer or owner code on the same computer |
| Builder presentations | Tables, words, pictures and video the operator adds, including figures copied from Studio | Browser storage until replaced or cleared; a saved copy that can no longer be read is set aside there until the operator deletes it, with a request to the browser not to clear it by itself; a file in a cloud folder if chosen, encrypted unless the operator unticks it, with its key kept in browser storage; connected Excel and PowerPoint files if chosen | Anyone using this browser profile, and anyone with access to that file, who also needs the password when it is locked |
| Union board | Totals that organizations save in one shared folder: period, organization, parent, status and counts | The folder the operator connects; the tab's memory while the board is open. The browser remembers which folder it was, not the figures. Passwords typed for locked reports stay in the tab's memory only | Anyone who can see the screen, and anyone who can open the folder, who also needs the password for locked reports |
| My church | One church's totals: members, attendance, givers, five groups, plans, and each Sabbath's collection without names of givers | Browser storage on this device until cleared; files the operator saves, locked unless unticked | Anyone using that browser, and anyone who has a file and its password |
| Territory | Counts of churches, companies and care groups for each town, and barangays if ticked | Browser storage on this device until cleared; files the operator saves, locked unless unticked. Barangay names go into a file only when ticked each time | Anyone using that browser, and anyone who has a file and its password |
| Mailbox | An office's name, its open half, and its key locked with a password | Browser storage on the office's device and the KEEP file. The open half is also on each church's device | The open half may be public. The key needs the password |
| Directory map | Public office and institution records from Adventist OrgMast | Server memory, 60 seconds | Anyone using the app. No member data is sent out. |
| Account | A kind of work, an office, a level, an open key and up to four locked copies of the secret keys (password, recovery paper, helper cards, lock of the device), and the days when they were made or tried. No name of a person, email or phone number | Browser storage on this device until it is removed, and account files that the operator saves | The office and the kind of work: anyone using that browser. The rest: whoever has the password, the recovery paper or two of the three helper cards. The device's own lock opens it on that device only |
| Request, confirmation and signature | The kind of work, office, level, open key and dates of an account and of the offices that confirmed it | Request and confirmation files, and inside each report that was locked while signed in | Anyone who has the file. The signature inside a locked report: whoever can open it |

## 2. Data privacy principles

- **Transparency:** members should be told that their register events are counted for quarterly reports, by whom and for how long.
- **Legitimate purpose:** the purpose is aggregate membership reporting within the church structure. Any other use needs its own basis.
- **Proportionality:** the import format already leaves out names and membership IDs. Keep `evt-` references opaque, so they cannot be traced back to a person without the source register.

## 3. Risks and measures

| Risk | Current measure in the app | Gap to close before real data |
| --- | --- | --- |
| Small counts point to one person | Studio, the stakeholder report and its CSV and PNG hide counts of 1 to 4. Studio also withholds the monthly breakdown; review snapshots refuse small counts | Working screens, the download for the Union board and session backups hold the real counts. Someone who compares several slides or files, such as every field and the union, may still work out a hidden count. Overlapping tables can reveal hidden cells, and rounding protects better than hiding against that ([UK guidance](https://analysisfunction.civilservice.gov.uk/policy-store/sdc-for-tables-produced-from-administrative-data/)). |
| A big screen or shared folder shows too much | The board hides counts of 1 to 4 and decides once, for every view and table, which other figures must be hidden so that fields, quarters, years and the membership sum do not give them away. `test/hiding.test.mjs` tries to work them out. It only reads the folder | The files hold the real small counts, so folder access must be limited. Someone who watches a total change when one report arrives, keeps older copies, or knows some figures already may still work out a hidden count. The app does not test for a narrow range of possible values. Use totals for whole fields on a public screen |
| Anyone at the computer sees everything | The server listens only on 127.0.0.1 and refuses cross-site requests. An account encrypts what it keeps on the device and signs out after 30 minutes without a touch | An account is optional, and work kept without one is open to anyone at the computer. A kind of work gives no special rights: the app runs on the person's own device, so it cannot enforce them. Somebody who uses the device while a person is signed in, or a harmful program, sees everything. Connected files and folders, and their names, are not encrypted by the account. Removing older unprotected copies is not a secure wipe of the disk |
| Backup and export files are copied or lost | Backups are only created when the operator asks; imported reports are kept on the device until they are cleared. Builder presentations are saved in the browser, and in a cloud folder or connected file only if the operator chooses one | Session backups, saved presentations and cloud copies can be locked with a password, but the operator can still save them without. A weak or shared password protects little. Older unlocked versions stay in a cloud service's history. No encryption of exports, of the copy in browser storage when nobody is signed in, or of reports that a mission puts in the shared folder without locking them; retention and deletion rules are up to the organization |
| A small group in a small church points to one person | The five groups, visits and plans are left out of every file for the mission. Slides for the whole church leave out giving, ACMS, the groups and every count of 1 to 4, and cannot be put in one presentation with the board's slides | My church shows and saves the real small counts, and the slides for the church board show them. Free text can still hold a name |
| Totals sent to the next level hold small counts | The file is locked unless unticked, and the form says that small counts are inside | Hiding them there would make the next totals wrong, so whoever opens the file sees them |
| A false mailbox or a false report | The sender types the four words heard by phone and the app checks them. The form says when this was not done. A changed file does not open. A report locked by a signed-in person carries a signature, and the office above can confirm whose it is | The app cannot make anyone call, or know who answered. Anyone who has the mailbox file can still send a report, but without a signature that was confirmed. The board says so under What was read; it does not refuse the report. An office that stops trusting an account does so on its own device, and other offices do not learn it from the app. This use of encryption has not been reviewed by a security specialist |
| Somebody misuses a way back into an account | The paper and the cards open nothing without the device or an account file, and are replaced after use on the device. One card says nothing about the secret. The Account page shows when the password was replaced | Two helpers together could open it with the device or a file. A helper can be deceived on the phone. Older account files keep their old locks. Everyone who can unlock the device can use its lock when that is turned on |
| A map shows where a small group of believers meets | Towns only, unless barangay names are ticked for that one file. The page warns about places at risk and Indigenous communities | The app cannot know which places are at risk. A person must decide. Free and prior informed consent rules may apply to research in ancestral lands |
| A photo or video tells where it was taken | Builder draws photos again and empties the place, date and device fields of an MP4 when they are added | Media added with an older version, GIFs and route tracks from dashcams or drones are not changed. A face or a sign in the picture still shows who and where |
| Another page on the same web address reads saved presentations | The installed app has an address of its own on the computer | A site such as `name.github.io` shares one browser storage between all its pages. Publish only trusted pages there |
| Another HTML file on the computer reads what the single file keeps | The page says so beside the figures when it is opened as a file. The installed app has its own storage | Chrome and Edge let all pages opened from files share one storage. This was tried in Chromium and it worked, so the single file is not for real church figures without an account. With one, the other file finds only encrypted figures, but it could still delete them |
| Approvals cannot be traced to a person | The history records each step with a time | Approvals in Studio are not signed. There is no named approver or tamper-evident audit trail |
| A feedback note tells too much | The app never sends a note. A note holds what the person writes and, unless unticked, the page, the last steps and a rough kind of device. Buttons are named only from a fixed list and faults without their message, so names and figures cannot get in by themselves. The form shows the whole note first | Free text can still hold a name. A note posted on GitHub is public |
| Review codes are shared too widely | Codes expire after 15 minutes and the owner can revoke them | Codes are not tied to a person unless roster mode is used |

## Questions for the organization

1. Who is the personal information controller, and who is the data protection officer?
2. On what basis under Section 13 will member records be processed?
3. Who may import, review, approve and export, who confirms their accounts, and who is told when they leave the work?
4. How long will backups and exports be kept, and how will they be deleted?
5. Which outputs leave the church structure, and what small-count rule applies to each?

## Corrections log

| Date | Earlier text | Now | Reason |
| --- | --- | --- | --- |
| 2026-12-21 | Nothing is kept in browser storage | Builder presentations are; imported reports are not | Builder was added with automatic saving |
| 2026-12-22 | Files are read once and written on request | Files the operator connects are read again when they change and rewritten after edits | Connected Excel, CSV and PowerPoint files were added. Whoever can open such a file, or its synced folder, sees its figures |
| 2026-12-22 | Imported reports are read only from files the operator opens | The Union board also reads every report in a folder the operator connects, while the board is open | The Union board was added |
| 2026-12-22 | The board hides one more figure beside a single hidden one, and the stakeholder CSV shows small counts | Hiding is decided for the whole board at once, and the CSV and PNG hide small counts | A test that combined the views worked out every hidden count in made-up reports |
| 2026-12-22 | No encryption of backup files, saved presentations or cloud copies | All three can be locked with a password | Password protection was added |
| 2026-12-22 | Reports for the Union board are plain files | They can be locked with a password before they are shared | Locked reports were added |
| 2026-12-22 | Not mentioned | The browser remembers which lessons on the Learn page were finished, by their short names only | The lessons were added |
| 2026-12-23 | Figures typed in the app are kept only for Builder presentations | My church and Territory also keep what is typed on this device until it is cleared | Two pages for local churches and missions were added |
| 2026-12-23 | Imported reports, reviews and approvals were in the tab's memory only | They are kept on this device until **Clear these reports** is pressed | People lost their work on a reload, while Home said that work is kept |
| 2026-12-24 | No sign-in or separation between people on one device, and no encryption of what the browser keeps | Accounts were added. They are optional | Several church workers can share one computer, and an office could not see who sent a report |
| 2026-12-24 | Recovery words stayed the same after use | They are replaced after use. Helper cards and the lock of the device were added | One paper that never changed was a single point of failure |
| 2026-12-24 | With an account, all figures on the device are encrypted | This is now true. The last figures of a connected Excel or CSV file, and the organization last opened on the board, stood unencrypted beside the link to the file. This was found and corrected before accounts were released | A second review of the change |
