# The Open Knots data standard

One way to write figures down, so that every church, mission and union can put them together and the app knows what each one means. The same list is in the app, under **Union board, How to fill in a file**, and in the Excel template.

## The rules

- One row for one organization in one period.
- The headings are in one row, with no merged cells.
- Write dates as 2026-10-03, because 10/3 means October in one country and March in another.
- Give the count for that period only, not the total since January.
- Totals only. Never names, birthdays or membership numbers of people.
- Do not add a row that sums up the others.

## The columns

| Column | What to write | Example |
| --- | --- | --- |
| Period | When. A year, a quarter, a month, or a day written year-month-day. Use a column named Date for days and Week ending for weeks. | 2026 Q3 |
| Organization | Who the figures are about, spelled the same way every time. | Example Mission |
| Level | Church, Company, District, Mission, Conference or Union. | Mission |
| Parent | What it belongs to. The app adds up the parent from the parts. | Example Union Mission |
| Code | Only when two organizations have the same name. A short code of your own. | EM-01 |
| Status | Approved, Draft or Closed. Empty counts as approved. | Approved |
| Reported | The day of the report. A later report replaces an earlier one. | 2026-10-08 |
| One column for each figure | Whole numbers only. Leave a cell empty when nothing was counted, and write 0 when the count was zero. | 140 |

A table looks like this:

| Date | Organization | Level | Parent | Church attendance | Visitors |
| --- | --- | --- | --- | --- | --- |
| 2026-10-03 | Example Church | Church | Example Mission | 118 | 6 |
| 2026-10-10 | Example Church | Church | Example Mission | 121 | 4 |

A week runs from Sunday to Sabbath and belongs to the month of its Sabbath. So a week is never split between two months, and a day at the end of a month can count in the next one.

## Bringing figures in

| Program | What to do |
| --- | --- |
| Excel | Fill in the template and save it as an Excel workbook (.xlsx). |
| Google Sheets | Open the template in Google Sheets. When it is filled in, choose File, Download, Microsoft Excel (.xlsx). |
| Power BI | Show the figures as a table, set each figure to “Don’t summarize”, then choose Export data from the menu of the table. The filter note that Power BI adds is skipped. |
| Other programs | Export as Excel or as CSV UTF-8. One row for each figure works too, with the columns Period, Organization, Measure and Value. |

The app also understands a title or note above the headings, a date that Power BI split into Year, Quarter, Month and Day, and names such as Sum of Baptisms. It does not take Sum of Membership, because members of three months added together are not members.

After opening a file, look at **What was read** and **Needs attention** on the board.

## Taking files out

- PowerPoint, PNG, PDF and printed pages have the small Open Knots mark in a corner.
- An Excel file has it on its last sheet, About. The app skips that sheet when it opens the file again.
- CSV and project files are text and cannot hold a picture. Their name starts with Open-Knots, unless it already says so.

## The figures it knows

| Figure | Meaning | Over time |
| --- | --- | --- |
| Membership | Members on the books at the end of the period. | Count at a date |
| Baptisms | Membership additions by baptism, with former-member baptisms recorded separately. | Adds up |
| Former-member baptisms | Previously removed Adventist members received back into membership by baptism. | Adds up |
| Professions of faith | Distinct accessions by profession of faith. | Adds up |
| Membership removals | A pilot measure for recorded membership removals. Official reports use distinct loss categories. | Adds up |
| Transfers in | Recorded incoming membership transfers. | Adds up |
| Transfers out | Recorded outgoing membership transfers. | Adds up |
| Deaths | Recorded membership losses due to death. | Adds up |
| Dropped | Members removed by church action or at their own request. | Adds up |
| Missing | Members recorded as missing. | Adds up |
| Adjustments added | Members put back on the books when records were corrected. They did not join in this period. | Adds up |
| Adjustments subtracted | Members taken off the books when records were corrected. They may have left long before. | Adds up |
| Church attendance | Average attendance at church in the period. | Average |
| Sabbath School attendance | Average attendance at Sabbath School in the period. | Average |
| Churches | Organized churches at the end of the period. | Count at a date |
| Companies | Companies at the end of the period. | Count at a date |
| Names in ACMS | Members whose names are entered in the Adventist Church Management System. | Count at a date |
| Baptisms (reclaimed) | As the union’s form names it. It is kept apart from baptisms, because the form does not say whether it holds both. | Adds up |
| Youth attendance | Average attendance at the youth service in the period. | Average |
| Visitors | People who came for the first time in the period. | Adds up |
| Members returning tithe | Members who returned tithe in the period. | Count at a date |
| Members giving offerings | Members who gave offerings in the period. | Count at a date |
| Tithes | Tithe received in the period. | Adds up |
| Offerings | Offerings received in the period. | Adds up |
| Population | People who live in the territory. | Count at a date |
| Care groups | Care groups that meet. | Count at a date |
| Compliant churches | Churches that meet the union’s stewardship standard. | Count at a date |
| Elementary schools | Elementary schools. | Count at a date |
| Academies | Secondary schools. | Count at a date |
| Colleges and universities | Colleges and universities. | Count at a date |
| Hospitals | Hospitals. | Count at a date |
| Ordained pastors | Ordained pastors. | Count at a date |
| Licensed ministers | Licensed ministers. | Count at a date |
| Regular ministerial interns | Ministerial interns who are regular workers. | Count at a date |
| Ministerial interns | Ministerial interns who are not regular workers. | Count at a date |
| District pastors | Pastors of a district, ordained or not. | Count at a date |
| Department directors | Department directors, associates and assistants. | Count at a date |
| Support staff | Office staff such as accountants and auditors. | Count at a date |
| Elementary teachers | Teachers in elementary schools. | Count at a date |
| Secondary teachers | Teachers in secondary schools. | Count at a date |
| College professors | Teachers in colleges and universities. | Count at a date |
| School pastors and chaplains | Pastors and chaplains in schools. | Count at a date |
| Elementary enrolments | Pupils in elementary schools. | Count at a date |
| Secondary enrolments | Students in secondary schools. | Count at a date |
| College enrolments | Students in colleges and universities. | Count at a date |

Another figure can be added as a column of its own. The app asks once how it is counted.

## Why these rules

They follow [Broman and Woo, Data Organization in Spreadsheets](https://kbroman.org/Paper_DataOrg/), which is expert advice and not an experiment, and [Microsoft's page on exporting from Power BI](https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualization-export-data). Files that Power BI, Excel and Google Sheets wrote themselves have not been tried yet. The checks use files made in the same shape.
