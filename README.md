# Open Knots

A local reporting prototype for reconciling organization submissions, reviewing evidence and exporting approved totals. The first workflow is Adventist membership reporting.

This is release candidate 1.0.0-rc.1, with the quarterly presentation Studio. Practise with made-up figures, never enter names or member records, and keep the MIT and third-party notices with any copy.

New here? Read [the guide](docs/guide.md): install it, learn it, and make an app like it with AI or by hand. Inside the app, **Learn** has eight short lessons. You do a real job with sample figures, on a practice copy, so your own slides are never touched. **Show me** does a step for you, and **Show me how** on a page starts the lesson for that page.

## First five minutes

Use a supported, patched Node runtime. From this folder run `node --test` and `node server.mjs`, then open http://127.0.0.1:4876. The offline HTML edition works independently and omits shared review and live directory calls.

1. Start with the fictional Q3 report. Choose an organization and a reporting level. Import CSV replaces the built-in example. Imported reports, notes and slide order stay on this device until you press **Clear these reports** on **Import data**.
2. Select a thumbnail, drag it to a new position or use Move earlier and Move later. Choose Briefing, Focus or Ledger in Design. The layout, chart, color and animation settings apply across the deck. Each measure has its own presenter notes.
3. Show quarter differences only for two approved consecutive periods with visible counts and records in each month. This cannot certify every expected weekly submission. The default comparison uses absolute differences. No percentage or causal claim is generated.
4. Use Notes for suggested talking points. Custom notes are optional in PowerPoint. The PowerPoint version uses a consistent editable layout, 2D charts, text for incomplete data and no embedded chart for suppressed values. Use PDF for closer visual fidelity and 4K PNG for a single slide. The Philippines map uses six office points and an extruded Natural Earth outline. It is independent of register totals and excluded from exports.
5. In the server edition, use the side panel Review tab to create a snapshot for one scope. The top navigation Review is the original church and field approval workflow. These are distinct.

## Three ways to use it

| Edition | How to get it | Works without internet |
| --- | --- | --- |
| Installed app | Run `node server.mjs`, or open the web edition, then choose **Install app** in Chrome or Edge. In Safari on a Mac use File, Add to Dock. It opens in its own window. | Yes. It keeps a copy of itself on the computer and opens even when the server is off. |
| Single file | Choose **Download** in the web app, or run `python3 tools/build.py` and open `dist/Open_Knots_Studio_RC1.html`. Nothing to install. | Yes |
| Web app | The Web app workflow tests, builds and publishes `dist/site` to GitHub Pages on each push to `main`, once Pages is set to GitHub Actions. The folder also works on any other HTTPS static host. | Yes, after the first visit |

The web and single-file editions carry a rule that stops the page from sending data to any server, so reports stay in the browser. The site host still sees ordinary visits, such as the address a visitor connects from. They leave out review codes and the live directory, which need `server.mjs`. Work saved in one edition does not appear in another by itself: use **Save project** or a cloud copy to move it. Give the web edition its own address where possible, because pages on the same address share browser storage.

## Home

Open Knots opens on **Home**, with its sign: seven threads for the days of the week, and the seventh is gold. **Gather** shows them far apart, as reports from many places. **Connect** ties them into one open knot, which from the side is also the old Christian sign of the fish. **Present** lets them rise as land. Drag to turn them.

**Find** opens every tool, task, lesson and button on the page from one box. Press **Find**, or Ctrl and K (Command and K on a Mac), and type a word such as chart, map, tithe or ikapu. Nothing you type there is kept. Before you type, it shows the tools in the same three steps as the sign: **Gather, Connect, Present**. The menu follows that order too, and the three steps stand under every tool, with the one you are in marked.

Below it is a week, after Genesis 1: six tools, and a seventh card that stands apart for rest. Every tool lays the same seven threads in its own way: arcs, waves, hills, orbits, stems and a braid. The points on them light up as towns are answered, as you fill in the page, or as you finish lessons. The threads stand still when your device asks for less motion, or when you choose Still in **Comfort**.

**See the shape, then read the figures** is a picture you can turn. In 3D the figures stand up like land. In 2D the same picture lies down as a table with every figure. **Put this on a slide** carries it into Builder.

[docs/brand.md](docs/brand.md) says how the sign, the colors and the letters are used.

Then come six slides to begin from, and the lessons. When a presentation is saved on this device, Home shows its first slide and a button to continue. **Open a file** takes Excel, CSV, PowerPoint or a saved project, and a file can also be dropped on the page. The name Open Knots always leads back here. **Review** is now under **More**.

## Builder

Builder turns tables, words, pictures and video into a presentation.

1. **Data:** open an Excel or CSV file, paste from a spreadsheet, use the figures approved in Studio, or type. Sort, filter, total by group, swap rows and columns, and move or rename columns. A column written as 25%, ₱1,200 or +12 becomes figures, and the sign moves into the column's name. If one value does not fit, the column stays as it was written.
2. **Slides:** start from a layout, then add text, pictures, MP4 video, charts, tables and drawings. Press anything to see the tools for it, and press words again to type where they stand. Words that no longer fit get smaller. Drag to place things, with guides for the margins and center, or use the arrow keys or the exact measurements.
3. **Share:** the notes on each choice say what does not carry over.

| Export | Opens in | Limits |
| --- | --- | --- |
| PowerPoint | PowerPoint, Keynote, LibreOffice, Google Slides | Text, charts and tables stay editable. Google Slides may drop video. |
| Excel | Excel, Google Sheets, Numbers, LibreOffice, Power BI | Spreadsheets cannot play video, so its picture is used. Power BI reads the tables only. |
| CSV | Almost any data tool | One table |
| PDF | Any device | Video becomes a picture |

Every download is named after Open Knots and carries its small mark: in the corner of slides, pictures and printed pages, and on the last sheet of a workbook. A CSV or project file is plain text and cannot hold a picture, so there only the file name says it.

**Comfort**, at the top of every page, makes the app easier on the eyes. Pick **Day** or **Dark** (one tap at the top of the page does the same), or let the app follow your device. Six colors work in both: Ocean, River, Garden, Vineyard, Sunrise and Stone. Slides keep their own colors. Movement can be Full, Gentle or Still, and the strength of colors Bright or Soft. The choice stays in this browser and also counts while presenting. A device that asks for less motion always gets still pictures.

Exports were checked in LibreOffice, and the Excel files against the Office file format rules. They have not been opened in Microsoft Office, Power BI, Google or Apple apps yet.

**Make slides from this table**, in **Data**, writes a first presentation: a title, the figure that stands out, one chart for each column, dots to count and a last slide for you to finish. Each headline says only what the figures prove, or just names what is shown. **Headline** offers more of these for any chart, and **Highlight** brings one bar forward. **Try a layout** puts the same words and figures in other places. **Design** changes the colors and the drawing of every slide at once.

**Dashboard**, under **New slide**, puts up to three figures and two charts from one table on a slide. While presenting, press a bar to light up that row in every chart and figure on the slide, and press it again to go back. H does the same from the keyboard. A figure shows the total of its column. It shows the latest period when the rows are periods, and the highest value when the column's name says it is a percentage, average, rate or ratio, because those cannot be added up. Check that the name of the column says so.

**3D and 2D.** Choose **Chart, Type, 3D and 2D**, or the layout of that name. Up to three columns of a table become rows of columns that can be turned. **3D shape** shows where figures rise and fall. **2D figures** lays the same picture flat and prints each figure, because heights in 3D are harder to compare exactly. There is no perspective, so equal figures are equally tall wherever they stand. A missing figure is an empty place, and figures below zero are refused. In the show, drag the picture or use the arrow keys on it. PowerPoint and Excel get shapes that can be edited, seen from the side you chose, but they cannot be turned there, and Open Knots does not read them back as a chart.

**Things that move.** Choose **Chart, Type, Things that move**. Each row of the table becomes a dot, a person, a boat, a bus, a bird or your own picture, and it goes along a road as far as its figure is toward its goal. The goal can be a column, so every church walks to its own. Use a road for each, a hill, a river, or **Draw it with your finger**. A chart holds up to 8 rows, because people cannot follow many moving things. The figure and the goal are always written beside each one, because a place on a winding road is hard to read exactly.

**Check slides.** Builder compares the words on each slide with the tables behind them. It points out a figure with two digits swapped, a figure of another church, “the highest” when it is not, “rose” when it fell, words too small or too faint for a room, names of people, and pictures without a description. Each point has a button that puts it right, and **It is right** when you know better. **Share** lists them all before you send anything.

It works on your device by rules that anyone can read in `web/proof.mjs`, without AI. It is careful rather than complete. On 100 sentences by a writer who had not seen the rules, it left 57 of 60 true ones alone, called no true one wrong, and found 21 of 40 mistakes. So read your slides yourself too. `node tools/proof_bench.mjs` runs the open test, with every miss listed.

**Live figures.** Under **Share**, **Present** has two ways. **Present these figures** shows the slides once: nothing changes unless you type it. **Present live** lets the slides follow a CSV or Excel file on your computer while you speak. Choose your file, or let the app make one from the figures on your slides, then change a figure and save. The app looks every two seconds. The bars move and leave a dashed line where they were for a few seconds. The numbers count to their new value, also inside a sentence, and the words that stay the same stay on the screen. A church that is added or taken out does not mix up the others, because each bar keeps its own name. A line under the slide keeps saying what changed and when, and names the slide when it is another one. Following a file needs Chrome or Edge on a computer. Everywhere else, **Live figures** in the show lets you type a new figure or press + and −.

Headlines, highlights and sentences follow the new figures by the same rules as **Replace with new figures**. A sentence that the rules are not sure about leaves the screen, and **Live figures** tells you which one. It stays in the Builder for you to read, and it comes back when the first figures come back. If the file cannot be read for a moment, the last figures stay and the line says **Waiting for the file**. With **Presenter view** open, the controls are on your own screen. The file is read from your computer and nothing is sent anywhere, so people in the room see it on your screen, not on their own phones.

**Movement.** Everything on a slide shows at once unless you decide otherwise. When the next slide has the same chart, words or picture, they move to their new place. **Animate** makes something wait for a click, brings a chart in one row at a time, or shows it plain first and lights up the highlight on the next click. **Design, Movement in the show** turns movement off, and the show has none on a computer that is set to reduce motion. PowerPoint gets the clicks and a short fade between slides. A chart that comes in row by row here comes in whole there.

**Keys you may know.** Ctrl+C, X and V copy, cut and paste things on the slide, and paste pictures or words from other programs. Ctrl+D duplicates, Ctrl+M adds a slide, Ctrl+B and Ctrl+I change words, Ctrl+Z and Ctrl+Y undo and redo. In the installed app, F5 presents from the start and Shift+F5 from the open slide. In a browser tab, F5 loads the page again, so use Ctrl+Shift+F5 and Ctrl+F5. On a Mac, use Command instead of Ctrl.

Sample words that you did not replace look faint while you edit. They are left out when you present, and out of PowerPoint, Excel and PDF files. A saved project keeps them. In PowerPoint and Excel, dots and drawings are ordinary shapes, so they do not follow the figures there.

### Saving

**Work with Excel, Google Sheets, PowerPoint and Power BI.** Open Knots connects through files, so it needs no Google or Microsoft account and sends nothing itself.

| You want to | Do this | Needs |
| --- | --- | --- |
| Use figures that change in Excel or Google Sheets | **Data, Connect a file**. When the file is saved again, choose **Update**. Hidden sheets stay out | Chrome or Edge |
| Keep an Excel or PowerPoint file up to date | **Share, Keep a connected file**. Figures edited in that Excel file can come back with **Use the figures from Excel** | Chrome or Edge |
| Continue a PowerPoint made elsewhere | **File, Open PowerPoint**. Words, pictures, MP4 videos, tables, charts and notes come in. The app lists what it left out or draws differently. Hidden slides stay out, and links on words are dropped | Any browser |
| Move one table or chart | **Copy table** or **Copy chart as a picture**, then paste | Any current browser |
| Open files from the computer's file list | Install the app, then choose **Open with** | Chrome or Edge on a computer |

For Google Sheets and Slides, keep an .xlsx or .pptx file in a folder that Google Drive for desktop syncs and edit that file. Google [saves changes back to the same Office file](https://support.google.com/drive/answer/9276408). A native Google Sheet has no file on the computer, so copy its cells or download it as .xlsx. Power BI [checks a workbook on OneDrive about every hour](https://learn.microsoft.com/en-us/power-bi/connect-data/refresh-excel-file-onedrive).

A connected file is rewritten whole, so keep your own formulas and notes in another file. If another app changed it, Open Knots stops and asks before replacing it. Opening another presentation disconnects the files.

Videos can have captions from a .vtt or .srt file. They show when you present here, not in the PowerPoint file.

**New slide, Membership change** shows why membership moved: opening, baptisms, professions of faith, letters, deaths, dropped, missing, record corrections and closing. Type totals only. If your report's closing figure does not match, the difference gets its own bar. When the scale does not start at zero, the chart says so.

**Next quarter, open the new file.** Builder sees that it has the same places and columns as a table that is already there, and offers to replace the figures. Charts, tables, titles, sentences and presenter notes follow together, and the design stays. Before anything changes you see each old sentence beside its new one, with a tick to take away. "Riverside has the most people, 143" becomes "Hope has the most people, 151". A sentence whose meaning turned, such as "grew" where it now fell, is not touched: it is listed for you, with the reason. For places, Builder can add a slide that says what changed since last time. One Undo takes everything back, and a copy of the old presentation is downloaded first unless you untick it. **Data, Replace with new figures** does the same with pasted cells.

These are plain rules on your own device, not an AI service, so read the new sentences before you present. On 80 made-up sentences that the rules had not seen, 57 came out right, 17 were handed to a person, 3 were changed wrongly and 3 were out of date without a word about it. The causes of those six were then worked on, and new writing will show others. Most rules are for English; only common Filipino words are known.

Builder saves each change in this browser within a second and brings it back after a shutdown. In Chrome or Edge, **Keep a cloud copy** also writes the project to a file you choose. Put it in your Google Drive, OneDrive, Dropbox or iCloud folder and that service uploads it; Open Knots itself sends nothing. **Open cloud copy** gets it back on any computer. If the file changed somewhere else, Open Knots asks before replacing it. A cloud copy is locked with a password unless you untick it, and **File, Save locked project** makes a locked file by hand. The cloud service then sees only the file's name and size. This browser remembers the key of the cloud copy, not the password, so it can keep saving; the copy in the browser itself is not locked. Older versions that the service kept from before stay readable there until you delete them. In Firefox and Safari, use **File, Save locked project** and store the file yourself. Clearing browser data removes the copy in the browser. Builder asks the browser not to clear it when the disk gets full, and tells you if the browser says no.

A photo or video you add loses the place, the date and the phone's name that were written inside it, so they do not travel with your slides. A GIF is kept as it is. A camera that records its route as a separate track inside the video, such as a dashcam or drone, still keeps that track. What was added with an older version is not changed: add it again. An Excel file holds each whole table, also the columns that no slide shows.

On a web address, every page of the same address can read what this browser saved. Do not publish pages you do not trust beside Open Knots, or use the installed app. **The same is true of the single file.** In Chrome and Edge, any other HTML file that you open on the computer can read what the single file keeps, even from another folder. Use it to try things and for slides. For a church's real figures, use the installed app, or save a locked file and press **Clear everything**.

Studio does not save imported reports this way. Figures you choose to copy into Builder are saved with the project.

## My church

For one local church. It asks for totals and has no place for a member's name. An empty box means "not counted" and is never read as zero.

- **Each quarter:** members, names in ACMS, attendance, visitors and care groups. The church board also puts every member in one of five groups: worship with us often, sometimes, attend another Adventist church, we do not know where they live now, and we know where they are but they no longer come. The page says what the figures show, how long the visits would take, and makes slides for the church board or for the whole church. The slides for the whole church leave out giving, ACMS and the groups.
- **Each month:** the treasurer types each Sabbath's totals from the receipts. The page adds them, compares them with the deposit slip and finds receipt numbers that are missing or used twice. **Print to sign** makes one page for the treasurer, the elder and the pastor. How offerings are shared follows the mission's own plan, so it is not worked out.
- **Their first year:** the page asks about everyone baptized 3, 6 and 12 months later, and whether each new member has a friend in the church. Totals only.
- **Is it unusual?** After eight quarters in a row, the page says whether baptisms, attendance, the youth service or first-time visitors are within, above or below what is usual in this church. Until then it says how many quarters are missing. Old quarters can be typed in too.
- **Look ahead:** the coming questions, and whether last quarter's plan was done. **Add to my calendar** saves them as reminders that work without the app. They hold no figure, no plan and no name of a church.
- **Hand over to the next officer:** one page with what is kept, what is open and what comes next, and one locked file with everything.
- **Send it on:** two files for the mission's Union board. The five groups, the first year and visits stay at the church. So does the plan, unless the church ticks **Also send our plan** for that file. It then shows the exact words first. The town stands behind the church's name, because many churches share a name.

## Territory

A map of the 298 cities and towns in the 14 provinces of the Southern Luzon Philippine Union Mission, for a church, a mission or the union. It works offline.

1. A church opens its town and types its churches, companies and care groups, or ticks **We asked, and know of no group here**. It can also tick the barangays.
2. It sends a locked file to its mission. The mission opens all the files at once. Barangays are put together, the higher count is shown when two files differ, and each difference is listed for someone to settle.
3. The mission sends one line for each town to the union, without barangay names.

A town that has not answered is never counted as empty. The largest towns without a known group are listed with their population. **Make slides** draws the map and the list. The sample uses real towns with made-up answers, and every slide of it says so.

Names and codes of places come from the Philippine Standard Geographic Code through [psgc.gitlab.io](https://psgc.gitlab.io/api/), with no license stated there. Population (census of 1 July 2024) and coordinates come from Wikidata, which is CC0. The province sums were compared with the official totals for Bicol, Batangas and Marinduque and agree. `tools/places.py` builds the list again when places change.

## Union board

The Union board brings the figures of many missions and conferences together, keeps their history and shows it live on a big screen. It starts with **See a sample**, where every figure is fictional.

1. Make one folder that Google Drive, OneDrive or Dropbox syncs to the computer behind the screen. Give each mission or conference its own folder inside it.
2. Each one saves its totals there as Excel or CSV. **Template by quarter** and **Template by date** are Excel files with a sheet to fill in and a sheet that explains it. [The standard](docs/data-standard.md) has the rules.
3. Choose **Connect a folder** in Chrome or Edge. The board looks for new and changed files every five seconds. A report arrives as soon as the sync app has brought it to this computer, so this is not instant.
4. Look at the figures by **Day, Week, Month, Quarter** or **Year**. The app adds up counts such as baptisms and averages attendance. A step that the reports do not reach is gray.
5. Choose **Show on screen**. The screen plays the history period by period, rests on the latest figures and puts a new report on the screen when it comes in. **Pause** stops all movement, and devices set to reduce motion get still pictures. The line at the top has one part for each picture, and the present one fills while it lasts. Under the title, one sentence says what the picture shows. It is worked out from complete reports only, it never uses or hints at a hidden count, and it names nobody who has less than others.

**Is it unusual?** Every figure goes up and down a little by itself. After eight full periods the board says whether the newest one is within, above or below what is usual for that organization, and draws the range on the chart. After three years a quarter is compared with the same quarter of earlier years, when the figures follow the seasons. While reports are missing it says what to expect. It compares an organization only with its own past, uses only complete figures that are shown to everyone, and never says that somebody did well or badly. Builder offers the same sentence as a headline, and **Check slides** asks about a slide that says “rose” when the step may be chance.

It is a hint, not proof. In made-up figures where nothing had changed it called up to 4 in 100 unusual, and in a church with 12 baptisms a quarter it saw only about 2 in 100 of the quarters that were cut in half. “Within the usual” never means that nothing happened. `node tools/usual_bench.mjs` repeats the measurement.

**Is it fair for their size?** A large place has more baptisms because it is large, and in a small one a single family moves the rate. So the board does not rank. It compares each place with what its number of members leads us to expect from the others, and shows how much room chance leaves: wide for a few members, narrow for many. It needs four places with complete figures that everyone may see, says so when they are too small or too different for a fair answer, and it works for counts of people such as baptisms, transfers and visitors, not for money or attendance. **Check slides** asks about “X is highest” when that only fits its size, and Builder offers the fair sentence as a headline.

This is a hint too. With made-up places that were like the others, at most 5 in 100 were called different. But one comparison looks at many places, so with 60 places up to 4 in 10 comparisons named at least one of them wrongly. In churches of about 120 members, with 30 of them and nothing but chance between them, it saw a church with three times as many baptisms in about 11 of 100 quarters, 59 of 100 years and 91 of 100 spans of three years. So it starts with the shortest time in which the middle church has 20 or more, and one press shows the quarter, the year or three years. Whole calendar years only: any four quarters in a row could give a hidden quarter away. The number of members is the only size it knows: it knows nothing of the town, the workers or the age of a church. `node tools/fair_bench.mjs` repeats the measurement.

**What became of what we decided?** Under the figures, **Write down a decision** keeps what a meeting decided, which office looks after it and when to look again. When that report arrives, the decision comes back with the figure then, the figure now and whether that is unusual. **Make slides of the decisions** puts each one on a slide for the next meeting.

**What the churches plan** lists the plans that churches chose to send, with those that got stuck first. **Follow this plan** turns one into a decision, so it comes back with its result, beside the church's own answer. Plans are not on the live screen or in the slides, unless you follow one and make slides of the decisions.

The board never says that a decision worked. Meetings act after weak figures, and a weak figure usually recovers by itself: in made-up churches where nothing at all was done, the quarter after the weakest of twelve was better in about 92 of 100 cases. The words on the board called fewer than 1 in 100 of those more than usual. The price is that in a church with 12 baptisms a quarter, a true doubling was seen only about half the time. `node tools/decide_bench.mjs` repeats this. Decisions are kept on this device, locked when you use an account, and never shown on the live screen. No figure is stored with them.

| Column | Meaning |
| --- | --- |
| Period | `2019`, `2026 Q3` or `2026-07`. For days, a column named Date with `2026-10-03`. For weeks, Week ending |
| Organization, Level, Parent | Who reports, what it is, and what it belonged to in that period |
| Code, Status, Reported | Optional. A short code, which keeps two organizations with one name apart. Approved, Draft or Closed. The report date as 2026-10-06 |
| Any measure | Membership, Baptisms, Professions of faith, Transfers in, Transfers out, Adjustments added, Adjustments subtracted, Deaths, Dropped, Missing, Church attendance, Sabbath School attendance, Churches, Companies |

**Touch the live screen.** Touch or click any organization on the big screen, or press **Explore**, to open it: its figures, its history and the churches in it. Anyone at the screen can go from the union to one church and back. After 90 seconds without a touch the tour goes on. It works on the screen that shows it. People cannot join from their own phones, because nothing leaves this computer.

**Check what was read.** **What was read** lists the rows, organizations, time and figures of every file. **Needs attention** says what was left out and why.

The headings of the General Conference's Annual Statistical Report are read too, such as Letters Received, Church Membership at End of Year and its two columns named Adjustments. Add a Period column. Adjustments are corrected records, so **Added and subtracted** shows them apart from people who joined or left. The membership at the beginning of the year is not read, because it is the count at the end of the period before.

The board reads from top to bottom. One row holds the organization, the measure and the period. Five figures follow, each with its last three years; press one to open it below. A figure that still waits for reports shows the last full one beside it, so a part is never mistaken for a fall. Then comes the picture of the open figure beside the list of who has reported. **More** connects a folder, opens files, locks a report and sends the totals to the next office.

There are four pictures:

- **Ribbons** show the history of a measure. Each field is one band, as thick as its figure from zero. A dashed outline is a report that is not in yet, drawn at the last figure for up to a year. When there are many fields, the largest have a band each and the rest share one.
- **Gathering** shows people who join, such as baptisms. Strong color is this period, pale is everyone before. One dot stands for a round number of people, written beside the picture. Hidden counts are left out of the crowd.
- **Added and subtracted** shows how the membership went from one count to the next over a year, in the order of the church's own report form: baptisms, professions of faith and transfers in on one side, transfers out, deaths, dropped and missing on the other. What is left is the growth.
- **3D and 2D** shows every field over the last twelve periods. Turn it to see the shape, or lay it flat to read the figures. On the big screen it starts in 3D and lies down by itself after a few seconds. Hidden counts are marked and never get a height.

**Do the figures add up?** Members before, plus added, less subtracted, should give members now. The board checks this for each field and period, and lists the ones to ask about. It never corrects a figure by itself.

The rules behind the figures:

- **Each figure is waited for by itself.** A church that sent its remittance can still owe its membership. **Copy a reminder** writes a message for the group chat.
- **Empty is not zero.** Without every report the board says so, for example "3 of 4 reported".
- **Baptisms add up over a year. Membership does not:** its last count is used.
- **A later report replaces an earlier one.** The earlier figure stays in the list of corrected figures.
- **The parent can change.** When fields move to a new union, each period counts under the union of that time. Years before a union began are drawn lighter and labeled.
- **A field that splits, merges or closes** needs one last row with the status Closed. Until then the board waits for its report.
- **Unknown columns are named, not guessed.** The board asks whether a new column adds up or is a count at a date, and remembers the answer on this device. Ratios and percentages are refused, because they cannot be added. To add a measure, put a CSV in the folder with the columns Measure, Kind and Meaning, where the kind is `adds up` or `count at a date`.
- **Counts of 1 to 4 are hidden** in every view and table (a small difference between members and names in ACMS is shown, because both totals are), with others until they cannot be worked out from the totals, the years or the membership. The more small counts a report has, the more is hidden. People who can open the folder still see them in reports that are not locked.

**Reported members and names in ACMS.** When reports have both figures, the board shows the difference for each quarter, how fast it is closing, and four ways to close it.

**From one level to the next.** **Send the totals** makes a file of an organization's own totals for the level above. The organizations in it are not named, and a total that still waits for someone is marked Draft. So a church reports to its mission, and the union receives only the mission's totals. This file holds the real small counts, so lock it.

**Mailbox.** A mission with 200 churches cannot manage 200 passwords. Under **Mailbox for locked files**, the office makes a mailbox and gives its file to every church. The file is not secret: it can only lock. A church chooses it once, and from then on its files are locked for that office with no password. The office opens all of them with the one password of its mailbox. Before the first file, call the office and type the four words they read to you. The app says whether they match, so nobody can swap the mailbox on the way. Keep the `KEEP-…` file and its password safe, because without both nobody can open what was sent. A mailbox shows who can read a file, not who sent it.

**Locked reports.** **Lock a report** turns an Excel or CSV file into a `.locked.json` file for the shared folder, and **Download for the Union board** locks its file unless you untick it. A new password needs 15 characters or more, and **Make one for me** writes one. The board asks for the password and opens every report that it fits. It keeps typed passwords only until the page closes, so it asks again after a restart. Each mission can have its own password. Each locked file takes a moment to open, so send one file with many periods instead of many files.

The board only reads the folder. It remembers which folder it was, not the figures. **Library & history, Download for the Union board** turns approved quarters into a file for the folder.

## Accounts

An account is optional and stays on the device. There is no server, so there is nothing to pay and nobody else who knows your password. Press the person at the top of any page.

- **It protects your work here.** Figures, slides, pictures and notes are encrypted (AES-256-GCM) with a key that only your password or one of your ways back in opens. Two people can share one computer without seeing each other's work. The app signs you out after 30 minutes without a touch, but never during a presentation.
- **It has three ways back in.** A recovery paper with four words, three helper cards of which any two work over the phone, and in the web edition the fingerprint, face or PIN of your device. The paper and the cards are replaced after use, and **Try it** tests them before you need them. **Check my protection** shows what is locked and what is left for you to do. [How Open Knots protects your work](docs/how-we-protect-your-work.md) explains it for leaders and for IT staff.
- **It signs your reports.** A report that you lock carries your signature inside. The office that opens it sees which office signed it, on **Union board** under **What was read** or in the list of **Territory**.
- **An office can confirm it.** A church sends its request file to the mission. The mission calls, types the four words that it hears, chooses a last day and sends a confirmation back. The union can confirm the mission in the same way, and then sees that the churches of that mission are confirmed too.
- **It names an office and a kind of work,** such as "Church clerk, Hope Church". It never asks for a person's name, an email or a phone number.
- **It can move.** **Download my account file** makes one encrypted file for a USB stick or your own cloud folder. Open it on the other device. The two devices do not follow each other by themselves.

What it does not do: it cannot stop a harmful program, or somebody who uses the device while you are signed in. The office and kind of work show on the sign-in page. Names of connected files and folders are not encrypted, and the app cannot take them back: an unlocked copy in a connected folder can still be read there. If the password, the paper and the cards are all lost, the work is lost. No security specialist outside the project has reviewed it yet. An office that stops trusting an account does so on its own device only and must tell the others.

## Private and public

Open **More → Private and public**. It has two rooms, and one door between them.

- **The Private room** holds tables about people. It opens only with an account, keeps everything encrypted, and shows bars in place of figures. **Show** asks for your password and covers the figures again after two minutes, or when you leave. Each table needs a reason and an end date.
- **The Public room** holds totals only. **Make a public copy** never lets out a row or a column about a person. No total stands for fewer than five people, and no sum has one giver behind more than half of it. Small groups are put together, so nobody can work them out from the total. You read the copy before it leaves.

Press **See a sample** to try it with made-up people. Do not keep real records before your organization has finished its [privacy impact assessment](docs/privacy-impact-assessment.md). The [privacy kit](docs/privacy-kit.md) has a checklist and a consent form to adapt. It is not legal advice.

## Feedback

Press **Tell us** at the top of any page when something is hard, wrong or good. Choose how easy it was and write a few words. The form shows the whole note before you keep it.

**Nothing is sent by the app.** Your notes wait under **More → Feedback** on your device. You can copy one into a message, share or download them all, or open one as a public post on GitHub. A note never takes names or figures by itself: buttons are named only from a fixed list, and a fault is recorded by its place in the code, not by its message.

The person who gathers feedback opens the files on the same page. The notes are joined, the same note counts once, and the page where most people struggled comes first.

## Story mode

**Story mode** in Studio tells one measure in four steps: total, months, comparison and discussion. A presentation clicker moves through the steps, keys 1 to 3 highlight a month, and B or W blanks the screen.

## Presenting

Present uses the same keys as a PowerPoint slide show, so most presentation clickers work: Right, Down, Page Down, Space, Enter or N for the next slide; Left, Up, Page Up, Backspace or P for the previous one; Home and End for the first and last slide; B or a full stop for a black screen and W or a comma for a white one; Esc to finish. In a Builder show, a slide number and Enter goes to that slide, and G or **All slides** shows the whole deck at once: the slide shrinks into its place, and the one you choose grows until it fills the screen. Esc goes back to where you were. The show stops at the last slide instead of starting over. Presenter view opens a second window with the speaker notes, what comes next and a timer; drag it to your own screen and project the main window. PowerPoint charts carry alt text built from the values shown on the slide.

## Review service boundaries

The default server runs in practice mode. One viewer code allows reading the fixed totals. A separate reviewer code permits changing the decision. Owner controls can revoke future access. The 15-minute snapshots are kept in server memory. Restarting the server clears all of them. Imports, corrections and editor refresh do not update or revoke existing snapshots. Revoke them before changing data. Already copied content cannot be recalled. Organization codes are included. This is feedback, not official approval.

Optional roster mode enforces an additional key for the specified level, organization and role on the review API only. In a fresh private directory outside the project run `node /absolute/path/to/create-roster.mjs mission west`. Keep the generated keys private and separate from the roster. Start the server from the project directory with `OPEN_KNOTS_ROSTER=/absolute/path/to/open-knots-roster.json node server.mjs` in a POSIX shell. Use the matching key for each role. The example issuer handles one organization per invocation. Organization identifiers must be unique within a level. Never commit keys, rosters or confidential files.

The server cannot attest to the accuracy or approval of client-supplied snapshot totals. Roles do not gate the editor, local imports or legacy exports. All local users with access to a tab can inspect its records. There is no hosted multi-user service, directory of identities, durable audit trail or production assurance. Keep the server on loopback. Never import real member information.

## Rebuilding the offline edition and checking it

The app serves the vendored PptxGenJS 4.0.1 browser bundle including JSZip. Icons derive from Lucide Static 1.94.0. See THIRD_PARTY.txt and the font license. For optional build tools run `npm ci --ignore-scripts --prefix tools` from the project root. The tooling lock pins image-size 2.4.0. Run `python3 tools/icons.py` to regenerate icons and `python3 tools/build.py` to create the standalone file and the web edition in dist. On a machine with Python Playwright and its Chromium installed, start the default server and run `python3 tools/browser_smoke.py`, `python3 tools/account_smoke.py`, `python3 tools/rooms_smoke.py`. This creates synthetic outputs in dist. Browser print is intercepted for PDF testing. Manual device, Microsoft Office and assistive technology validation remain open.

## Reporting workflow

## Run locally

Use a fully patched Node.js LTS release (22.24.0 or 24.24.0 minimum for those lines). See the [December security releases](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases). Run `node server.mjs` and open `http://127.0.0.1:4876`. Run `node --test` to check the reconciliation rules. No npm install is needed to run. Local third-party assets are described below.

1. Open **Import data** and download the CSV template.
2. Import prepared reporting data. Use synthetic data for prototype evaluation.
3. In **Review reports**, check each church week against the membership record. Compare the received reports with the expected roster for each mission or conference, submit its summary, then verify the expected field summaries and approve the union quarter.
4. Open the **Stakeholder report** after approving a quarter. Export its CSV for Excel, Power BI or Google Sheets, or its chart PNG for PowerPoint.
5. Open **More → Map & sources → Load directory** to see current public OrgMast hierarchy for the Philippines and selected administrative office locations. Choose a union to see its local fields, including those without mapped locations. Choose **View institutions → Load institutions** to compare published locations with OrgMast organization records for four selected Philippine institutions. Open **More → Library & history** for activity and approved JSON snapshots.

Leaving **Import data** while a file is being read cancels that import. Demo CSV downloads include a demo filename and a `source` column. CSVs exported from imported records retain the original five columns.

The app serves its Instrument Sans and Bricolage Grotesque font subsets locally. Each license accompanies its font file.

## Keep a session

Imported reports, reviews, approvals, notes and snapshots stay on this device, and **Clear these reports** on **Import data** removes them. For a second copy, or to go on with another device, type a password of 15 characters or more twice, or press **Make one for me**, and use **Download locked backup** to save the imported rows, reviews, field submissions, approvals and history, and **Restore backup** to continue later. The file is encrypted in the browser (AES-256-GCM, with a key from the password by PBKDF2 and 600,000 rounds). Nobody can open it without the password, and a forgotten password cannot be recovered. Older backups without a password still open. Restoring checks every row again and reopens any review or approval the rows no longer support. **Download without a password** writes every imported row in plain text.

## Data contract

- Columns are `date,church,mission,union,metric,reporter,event_ref,count`. Files use UTF-8. Fields may be quoted. Use the reporting date confirmed by the field in YYYY-MM-DD. The `mission` column holds the local field code, including conferences. Organization and reporter fields use lowercase slugs, and counts are whole numbers.
- Register events use `register`, count 1 and a stable opaque `evt-` reference scoped to the church. A blank reference with count 0 declares an explicit zero for a church week, metric and quarter. Ministry claims use a ministry slug, a blank reference and a count.
- Metrics are `baptism`, `former_member_baptism`, `profession_of_faith`, `membership_removed`, `transfer_in`, `transfer_out` and `death`. The `baptism` key counts membership additions by baptism apart from former-member baptisms. `membership_removed` is a pilot category. Review previously prepared `baptism` rows against this definition before reusing them. An official adapter needs distinct losses, adjustments and opening and closing balances.
- Exact row replays are skipped. Conflicting references, hierarchy changes and register-zero conflicts reject the full batch. New evidence reopens the affected church-week check, field summary and union approval in this workspace.
- Ministry claims remain visible during reconciliation. Only register events contribute to totals. The app detects excess or differing claim counts. Reviewers verify underlying overlap and coverage.

## Scope

The server binds to loopback. The browser keeps imports, activity and approvals on the device until you clear them. One tab at a time can change them. The app records practice checks with manual coverage attestations. Weekly intake and calendar quarters are this pilot’s cadence. Official filing follows the applicable field calendar and reporting rules. See the [2025 Church Manual](https://gc.adventist.org/wp-content/uploads/2025/10/Seventh-day_Adventist_Church_Manual-2025-10-13.pdf) and [Adventist Statistics](https://www.adventiststatistics.org/). Durable storage, role-based access, vendor adapters and telemetry are future work.

The directory refresh requests public organization records from [Adventist OrgMast](https://orgmast.adventist.info/) on demand. When a refresh fails, the latest result retained in memory is marked with its earlier check time. Office points use separately dated address-derived coordinates from the [Adventist Directory](https://www.adventistdirectory.org/). The basemap uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/). Directory records have no membership totals and are independent of imported reports. Institution records use the same on-demand pattern. The pilot lists selected education, healthcare and publishing records. Locations cite institution sources separately from the OrgMast directory listing.

An operator can start the app with `node server.mjs --demo PATH_TO_SYNTHETIC_CSV` to load a separate private lab fixture. Keep fixture and output data outside the repository.

## Presentation studio

Open **Studio** for a fictional example, or import a CSV. Select a calendar quarter, union and reporting level. Choose a local field or church when applicable. Studio uses register events only, grouped by reporting date. A missing month means no register rows for that measure. An explicit zero is distinct from missing data. A month with some rows does not establish complete coverage.

Studio hides organization names by default for imported slides. Turning names on affects previews, presentations and PNGs. Choosing another organization resets the choice, and going back to an earlier report restores what you chose there. Avoid identifying information in custom titles. Use Slide design to change the deck title, theme, chart type, column depth and included measures. Bars are the default for comparisons. The optional 3D treatment shades the columns without rotating the axes. Present uses arrow keys or on-screen controls. Export 4K PNG saves the selected slide at 3840 × 2160. Imported slides require union-quarter approval before presentation or export. New evidence can reopen approval. Session data and slide choices disappear on refresh.

**Import data and Studio are for practice figures only**, because a row there can stand for one person. My church, Territory, the Union board and Builder take totals, never names. Scope filters are for a single operator. Anyone with this workspace can switch entities and inspect source data. Studio hides positive totals below five and suppresses a measure’s monthly breakdown if a monthly count is 1–4. This design choice is not a guarantee of anonymity. Related reports, organization names and custom titles can reveal information. The existing stakeholder report and CSV exports are separate and do not use this suppression. Before real deployments, add server-side organization permissions and review disclosure across all outputs.

Design references: [Chart comparisons](https://analysisfunction.civilservice.gov.uk/support/communicating-analysis/introduction-to-data-visualisation-e-learning/module-5-bar-charts/), [Philippine Data Privacy Act](https://privacy.gov.ph/Data-Privacy-Act/), [ONS disclosure controls](https://cy.ons.gov.uk/methodology/methodologytopicsandstatisticalconcepts/disclosurecontrol/policyonprotectingconfidentialityintablesofbirthanddeathstatistics).

## Studio 0.3

Each chart uses a descriptive headline calculated from its displayed values. Missing months and withheld breakdowns disable trend statements. The quarterly title appears in the footer. Read chart as a table shows the same disclosure limits in plain HTML. Present and Export 4K PNG work as before. Print / Save PDF opens the browser print dialog for the selected slides only. Use landscape, no headers or margins, and Save as PDF if supported. Printed charts are raster images. Use the in-app table for accessible text.

The self-contained HTML edition omits live directory access and server demo fixtures. Use only synthetic data. Accounts separate the work that is kept on one device. They do not decide who may approve what.

## Making your own version

Read [For developers who fork Open Knots](docs/for-developers.md) first. It lists the promises about privacy and security, and the tests that guard them.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, use synthetic data only, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems as described in [SECURITY.md](SECURITY.md).

## License

Open Knots is released under the [MIT License](LICENSE). The bundled Instrument Sans and Bricolage Grotesque fonts are under the SIL Open Font License; see `web/instrument-sans-LICENSE.txt` and `web/bricolage-grotesque-LICENSE.txt`.
