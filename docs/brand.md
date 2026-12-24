# The look of Open Knots

## The sign

One line that crosses itself and stays open at both ends. It is an open knot: things from many places tied together, and still free to be used elsewhere. From the side it is also the fish, a sign that Christians have used since the first centuries. The three threads in the small sign stand for the seven in the large one. The last is gold.

Open Knots does not use the logo of the Seventh-day Adventist Church, and is not an official product of the Church.

## Seven threads

Seven threads stand for the week of Genesis 1. Six belong to the work of the tools. The seventh is gold and stands for the Sabbath.

| Thread | Color |
| --- | --- |
| 1 | `#4f6bff` |
| 2 | `#5b8dff` |
| 3 | `#58aef5` |
| 4 | `#4fc7e3` |
| 5 | `#4fd6bd` |
| 6 | `#7fdc9a` |
| 7, Sabbath | `#f0c35a` |

They lie on night blue, `#0e1736`. Buttons on light pages are `#2b45e0`. Every thread has a contrast of at least 3 to 1 with the night blue, and a test checks it.

Each tool lays the threads in its own way, always as land, water, growth or sky: arcs for Builder, waves for reports, hills for Territory, orbits for the union, stems for lessons, a braid for a church.

## Themes

Day and Dark are the two main themes. Ocean is our own color. River, Garden, Vineyard, Sunrise and Stone are there for people who like another one, and each works in both themes. The seven threads never change, and neither do colors that carry a meaning, such as the dots for people we still look for. `test/theme.test.mjs` checks the contrast of every pair: 4.5 to 1 or more for words, 3 to 1 for marks.

Use the names in `web/styles.css` (`--paper`, `--ink`, `--accent` and so on), not a fixed color, for anything on a page.

## Rules

- Threads are for the first page, the head of a tool and the live screen. Do not put them behind figures.
- Gold means the seventh, the last or the chosen thing. Do not use it for ordinary buttons.
- No cartoon figures in the app itself.
- Glow only on dark ground. Movement is slow, and stops when a person asks for less of it.
- Movement is always smooth. `tools/smooth.py` checks it, and [CONTRIBUTING](../CONTRIBUTING.md) has the rule.
- A page uses the width it has. A wide screen never shows a phone page in the middle.
- Titles are in Bricolage Grotesque, everything else in Instrument Sans.
