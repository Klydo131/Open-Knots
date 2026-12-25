# The look of Open Knots

## The sign

One line that crosses itself and stays open at both ends. It is an open knot: things from many places tied together, and still free to be used elsewhere. From the side it is also the fish, a sign that Christians have used since the first centuries. The three threads in the small sign stand for the seven in the large one. The last is gold.

Open Knots does not use the logo of the Seventh-day Adventist Church, and is not an official product of the Church.

## Seven threads

Seven threads stand for the week of Genesis 1. Six belong to the work of the tools. The seventh is gold and stands for the Sabbath.

They are morning on the sea: five blues from deep water to the sky, the first warm light, then gold.

| Thread | On light pages | On dark pages |
| --- | --- | --- |
| 1 | `#1f4785` | `#4a78c4` |
| 2 | `#2a5db0` | `#5b8fe0` |
| 3 | `#4380cc` | `#74aaea` |
| 4 | `#649fd8` | `#93c2ee` |
| 5 | `#8fbbd9` | `#b5d6ee` |
| 6 | `#e0a077` | `#eda988` |
| 7, Sabbath | `#d99a1e` | `#edb94a` |

On a light page the threads lie over each other like silk. On a dark page their light adds up. A test checks that every dark-page thread has a contrast of at least 3 to 1 with `--deep`, and that `web/threads.mjs` and `web/styles.css` hold the same colors. On light pages the paler threads are below 3 to 1, so they are only ever drawings: nothing is said by a thread alone.

## Color

Blue is our color, and there is little of it on purpose.

| Part | Color | Used for |
| --- | --- | --- |
| Paper | `--ground`, `--paper`, `--well` | Almost the whole page. Warm grays, never blue ones |
| Ink | `--ink`, `--muted`, `--button` | Words, and the one main button of a page |
| Blue | `--accent`, `--count` | What is chosen, what is counted, and links. Nothing else |
| Gold | `--gold` | The seventh, the last, or a small heading |
| Clay | `--care` | People and towns we still look for |

- One filled button for each page. It is ink, not blue, so that blue keeps its meaning.
- No colored blocks behind headings and no gradients on buttons.
- A box needs a reason. Names in a list are words to press.
- Charts use `SERIES` in `web/project.mjs`, checked for color blindness.

Each tool lays the threads in its own way, always as land, water, growth or sky: arcs for Builder, waves for reports, hills for Territory, orbits for the union, stems for lessons, a braid for a church.

## Themes

Day and Dark are the two main themes. Ocean is our own color. River, Garden, Vineyard, Sunrise and Stone are there for people who like another one, and each works in both themes. The seven threads change only between Day and Dark, and neither do colors that carry a meaning, such as the dots for people we still look for. `test/theme.test.mjs` checks the contrast of every pair: 4.5 to 1 or more for words, 3 to 1 for marks.

Use the names in `web/styles.css` (`--paper`, `--ink`, `--accent` and so on), not a fixed color, for anything on a page.

## Rules

- Threads are for the first page, the head of a tool and the live screen. Do not put them behind figures.
- Gold means the seventh, the last or the chosen thing. Do not use it for ordinary buttons.
- No cartoon figures in the app itself.
- Glow only on dark ground. Movement is slow, and stops when a person asks for less of it.
- Movement is always smooth. `tools/smooth.py` checks it, and [CONTRIBUTING](../CONTRIBUTING.md) has the rule.
- A page uses the width it has. A wide screen never shows a phone page in the middle.
- Titles are in Bricolage Grotesque, everything else in Instrument Sans.
