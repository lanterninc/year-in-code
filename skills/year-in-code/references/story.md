# story.json

The script for one video. `scripts/draft.mjs` writes a first version from `stats.json`; the agent finishes it; `scripts/build.mjs` turns it into a HyperFrames project. A private working file: keep it outside the video project.

```
node scripts/draft.mjs <stats.json> --out <story.json> [--name <first name>]
node scripts/build.mjs <story.json> <projectDir> [--stats <stats.json>] [--list] [--force]
```

## Rules

* Scenes play in the order listed. Leave a scene out and it is skipped. There must be a `title` first and a `share` last.
* Numbers are copied from `stats.json`. Never type a number that is not in it.
* Text that describes private work is written by the agent in plain words ("a new sign-in flow"). It must not contain a private repo's name or a private pull request's title. `build.mjs --stats <stats.json>` checks this and stops the build when it finds one.
* A scene that still has a `needs` list is unfinished: `draft.mjs` puts one on every scene where it left a line for the agent to write. Fill the fields, then delete `needs`. The build refuses a story with any `needs` left.
* Teammates are shown as animals, never by name. `draft.mjs` assigns them.
* `build.mjs --list` prints every line of text that will be on screen, scene by scene, and writes nothing. Show that list to the person before rendering.

## Top level

```json
{
  "schema": 1,
  "year": 2026,
  "name": "Mona",
  "scenes": []
}
```

`name` is the first name shown on screen, or `"You"`.

## Scenes

Every scene is an object with a `type`. Optional fields are marked. Text limits are the longest string that fits at full size; longer text is shrunk, and text over twice the limit is an error.

| type | fields | on screen |
| -- | -- | -- |
| `title` | `headline` (string, 28) | The opening card. Default headline: "My 2026 on GitHub". |
| `total` | `value` (integer), `label` (string, 20) | The number counts up. Label default: "contributions". |
| `calendar` | `days` (array of `[date, count]`), `activeDays`, `daysElapsed` (integers) | The year's cells fill in. "201 active days out of 357". |
| `streak` | `days` (integer), `start`, `end` (dates) | "21 days in a row", with the two dates. |
| `busiestDay` | `date`, `count` (integer), `lines` (array of up to 3 strings, 44 each, may be empty) | The date, the count, and what merged that day. |
| `clock` | `byHour` (24 integers), `peakHour` (0 to 23), `nickname` (string, 20), `source` (`"commits"` or `"merges"`) | A ring of 24 cells that opens into an hour chart. |
| `pullRequests` | `merged` (integer), `reviewed` (integer, optional), `biggest` (optional: `description` (string, 44), `linesChanged` (integer)) | The merged count, then the biggest one. |
| `agents` | `share` (0 to 1), `commits`, `withAgent` (integers), `top` (array of up to 3 `{name, count}`) | "60% of commits were built with an agent", with the agents named. |
| `repos` | `count` (integer), `languages` (array of up to 5 `{name, share}`), `top` (array of up to 3 `{label (string, 28), merged (integer)}`) | Repos worked in, a language bar, the top repos. |
| `features` | `count` (integer), `items` (array of up to 5 `{label (string, 36), image (path, optional)}`) | "120 features shipped", then one card per item. An image fills its card. |
| `team` | `metric` (string, 28), `members` (array of 2 to 12 `{label (string, 14), animal (string, optional), value (integer), you (boolean)}`) | One bar per person, highest first. Exactly one member has `you: true`; that row is highlighted and shows a picture only when it has an `animal`. The others show their animal's picture and name. |
| `percentile` | All modes require `source` (string, 60). With `mode` set to `"multiple"` or `"percentile"`, include `value` (number), `commits` (integer) and `baseline` (integer). With `mode` set to `"curve"`, include only `headline` (string, 10), `label` (string, 44), `markers` (1 to 6 of `{label (string, 14), value (integer, 0 to 366), you (boolean), animal (string, optional)}`) and `note` (string, 60, optional) alongside the mode and source. | `multiple` shows "8 times the median developer's commits". `percentile` shows "about the top 2%" with a marker. `curve` shows "Top 4%" over a bell of commit days. At most one marker has `you: true`. If none does, each marked column is amber. All modes show the estimate and its source. |
| `share` | `stats` (array of exactly 4 `{value (string, 8), label (string, 18)}`), `cta` (string, 48, optional) | The closing card: four numbers, the install line, "Design by Lantern" and the logo. |
| `stat` | `kicker` (string, 32, optional), `value` (string, 10), `label` (string, 32), `note` (string, 60, optional) | A general big-number card. |
| `bars` | `title` (string, 32), `items` (array of 2 to 12 `{label (string, 18), value (integer), highlight (boolean, optional)}`), `note` (string, 60, optional) | A general bar chart, in the order given. |
| `gallery` | `title` (string, 32), `items` (array of 1 to 5 `{label (string, 36), image (path)}`) | General screenshot cards. |

`stat`, `bars` and `gallery` are for hand-made videos. `draft.mjs` never writes them.

Dates are `YYYY-MM-DD`. Image paths are absolute, or relative to the story file; `build.mjs` copies each image into the project's `assets/`.

## What draft.mjs decides

* A scene is written only when its data is in `stats.json` (see `dropped` there for why one is missing). `agents` needs `stats.agents`. `team` needs `stats.team` with at least two members. `features` needs `pullRequests.features` above zero. `clock` uses `stats.hours` with source `commits`, or `pullRequests.mergedByHour` with source `merges` when there were no clones.
* Clock nickname by `peakHour`: 5 to 8 "Early bird", 9 to 11 "Morning shipper", 12 to 16 "Afternoon engine", 17 to 20 "Evening closer", 21 to 23 and 0 to 4 "Night owl".
* Text from public repos is filled in as it is. Text from private work is left empty and listed under `needs`, with a pointer to the place in `stats.json` to read.
* Team animals: by the first letter of each teammate's first name, from the table in `scripts/lib/animals.mjs`. Two teammates with the same letter get that letter's first and second animal.
* `percentile` uses `curve` when `stats.commits.activeDays` reaches the median of 156 days. The estimate interpolates between points read from GitClear's Annual Days Active chart, rounds down and caps the percentile at 99. The bell itself is a normal approximation. The headline subtracts the percentile from 100, so the 96th percentile reads "Top 4%". The marker shows the first name cut to 14 characters and the commit days. At 100 commits or more, a note adds the commit count and its multiple of the median.
* When commit days are unknown or below the median, `percentile` uses `multiple` from 100 commits and is omitted below 100. The source for this mode is "GitClear, public GitHub profiles, 2020 to 2024". Both the note and `multiple` use a baseline of 673 commits and round the multiple to one decimal below 10 and to a whole number from 10 up.
* `share.stats`: contributions, merged pull requests, longest streak in days, and the agent share as a percentage when there is one, otherwise active days.
