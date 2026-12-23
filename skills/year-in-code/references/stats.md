# stats.json

Written by `scripts/stats.mjs`. A private working file: it holds private repo names and pull request titles. Keep it outside the video project and never publish it.

```
node scripts/stats.mjs --year 2026 --out <stats.json>
  [--org <login>]            count the team scene for this organisation
  [--clones <dir>,<dir>]     local clones to read for commit hours and agent co-authors
  [--zone <IANA zone>]       time zone for dates and hours (default: this machine's)
  [--as-of <YYYY-MM-DD>]     count up to this day (default: today in --zone, capped at Dec 31 of --year)
  [--email <addr>]           an extra commit author address of yours (repeatable)
```

The script only reads. It calls `gh` and `git` and nothing else. It exits non-zero with one line on stderr, and writes no file, when `gh` is missing, signed out, or still rate limited after its retries.

## Fields

```json
{
  "schema": 1,
  "year": 2026,
  "asOf": "2026-12-23",
  "zone": "America/Los_Angeles",
  "generatedAt": "2026-12-23T19:30:00Z",
  "viewer": { "login": "octocat", "name": "Mona Lisa", "firstName": "Mona" },

  "calendar": {
    "total": 1234,
    "days": [["2026-01-01", 0], ["2026-01-02", 7]],
    "activeDays": 201,
    "daysElapsed": 357,
    "longestStreak": { "days": 21, "start": "2026-03-02", "end": "2026-03-22" },
    "busiestDay": { "date": "2026-03-23", "count": 41 }
  },

  "commits": { "count": 900, "source": "clones", "activeDays": 180 },

  "pullRequests": {
    "merged": 310,
    "reviewed": 45,
    "features": 120,
    "byRepo": [{ "repo": "acme/app", "private": true, "merged": 280, "language": "TypeScript" }],
    "biggest": { "repo": "acme/app", "number": 812, "title": "feat: new sign-in flow", "private": true, "linesChanged": 4210 },
    "onBusiestDay": [{ "repo": "acme/app", "number": 640, "title": "fix: cart totals", "private": true }],
    "featureTitles": [{ "repo": "acme/app", "number": 812, "title": "feat: new sign-in flow", "private": true, "linesChanged": 4210, "mergedAt": "2026-05-04T17:02:11Z" }],
    "mergedByHour": [0, 0, 0, 0, 0, 0, 1, 4, 12, 20, 31, 28, 25, 40, 44, 38, 22, 15, 9, 8, 7, 4, 2, 0]
  },

  "languages": [{ "name": "TypeScript", "share": 0.9 }, { "name": "Python", "share": 0.1 }],

  "hours": { "byHour": [0, 0, 0, 0, 1, 0, 2, 9, 30, 61, 80, 77, 70, 95, 99, 90, 60, 41, 30, 33, 52, 40, 20, 9], "commits": 900 },

  "agents": { "commits": 900, "withAgent": 540, "share": 0.6, "top": [{ "name": "Claude", "count": 500 }, { "name": "Codex", "count": 40 }] },

  "team": {
    "org": "acme",
    "total": 1000,
    "members": [
      { "login": "octocat", "firstName": "Mona", "merged": 310, "viewer": true },
      { "login": "hubot", "firstName": "Sam", "merged": 400, "viewer": false }
    ]
  },

  "dropped": [{ "field": "agents", "reason": "no local clones were given" }]
}
```

## How each field is counted

* **calendar**: GitHub's own contribution calendar for the signed-in user (`viewer.contributionsCollection.contributionCalendar` over the year), cut off at `asOf`. `days` lists every day from January 1 to `asOf`. `activeDays` counts days above zero. `longestStreak` is the longest run of consecutive days above zero; on a tie the earliest wins. `busiestDay` is the highest day; on a tie the earliest wins.
* **pullRequests**: every pull request the user wrote that merged in the year, read through GitHub search (`is:pr is:merged author:<login> merged:<start>..<end>`). Search returns at most 1,000 results for one query, so the year is read a month at a time and any window holding more than 1,000 is split in half until each part fits. The sum of the parts must equal the count GitHub reports for the whole year, or the script fails.
  * `features`: merged pull requests whose title starts with `feat`, followed by `(`, `:` or `!`, in any letter case.
  * `byRepo`: sorted by `merged`, highest first. `language` is the repo's primary language and may be null.
  * `biggest`: the highest additions plus deletions.
  * `onBusiestDay`: merged on `calendar.busiestDay.date` in `zone`, at most 10, biggest first.
  * `featureTitles`: the 20 biggest feature pull requests.
  * `mergedByHour`: merges by hour of day in `zone`.
  * `reviewed`: `is:pr reviewed-by:<login> -author:<login> created:<start>..<end>`, the count only.
* **languages**: each repo's primary language weighted by the user's merged pull requests there, as shares that sum to 1, highest first, at most 5. Repos with no language are left out.
* **hours** and **agents** (null without `--clones`): read from `git log` on each clone's default branch (`origin/HEAD`, else the checked-out branch), for commits in the year whose author address is one of the user's: the clone's `git config user.email`, `<id>+<login>@users.noreply.github.com`, `<login>@users.noreply.github.com`, and any `--email`. A commit that appears in two clones is counted once, by hash.
  * `hours.byHour`: hour of the commit's author date in the author's own offset.
  * `agents.withAgent`: commits with at least one `Co-authored-by` trailer that names a coding agent. The trailer text is matched, in any letter case, in this order: `claude` or `anthropic` is Claude; `codex`, `openai` or `chatgpt` is Codex; `copilot` is Copilot; `cursor` is Cursor; `gemini` or `jules` is Gemini; `devin` is Devin; `aider` is aider; `windsurf` or `codeium` is Windsurf; `sourcegraph` or the whole word `amp` is Amp. A commit counts once however many agent trailers it has; `top` counts each agent named.
* **commits**: `hours.commits` with source `clones` when clones were given, otherwise GitHub's `totalCommitContributions` with source `github`.
  * `commits.activeDays` counts distinct dates with a counted commit across all clones, using the author's local date (the first 10 characters of `%aI`). It is null with source `github`.
* **team** (null without `--org`): for each member of the org (`orgs/<org>/members`), the count of pull requests they wrote that merged in the org in the year. Members with zero are left out. `total` is the org's own merged count, which can be higher than the members' sum (former members, bots). `firstName` is the first word of the member's GitHub name, or their login when no name is set.
* **dropped**: every field that came back null or empty, with a plain reason.
