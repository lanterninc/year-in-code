---
name: year-in-code
description: Make a year-in-review video from a person's GitHub activity, like a music app's end-of-year recap but for their code. Use for "make my year in code", "GitHub wrapped", "my year on GitHub", "wrapped video of my commits" or "recap my pull requests this year". Counts with the GitHub CLI, renders a vertical MP4 on the person's own machine with HyperFrames.
metadata:
  version: "0.1.0"
---

# Year in Code

Make a 45 to 60 second vertical video of the person's year on GitHub: contributions, the calendar, streak, busiest day, working hours, pull requests, how much was built with coding agents, repos and languages, features shipped, their team, and how they compare with other developers. A request to make it calls for the finished video. Do not ask the person to fill in a form or choose a storyboard.

`SKILL` below is the folder that holds this file. `PRIVATE` is a new scratch folder outside any output folder. `OUT` is where the person wants the video (default: `year-in-code` in the current folder).

## Rules

- **Counts only.** Every number on screen comes from `stats.json`. Never type, round up or guess a number that is not in it. A scene whose data is missing is left out.
- **Private work stays private.** Private repo names and private pull request titles never appear on screen. Describe that work in plain words ("a new sign-in flow"). Teammates appear as animals, never by name.
- **Nothing leaves the machine through this skill.** The person's GitHub data goes only to GitHub, through their own `gh` sign-in, and the video is rendered locally. Do not upload, post or share the video or the working files. If asked whether anything touches the network, say plainly: `gh` talks to GitHub, and HyperFrames downloads its own files the first time it runs.
- **Working files are private.** `stats.json` and `story.json` hold private names and titles. Keep them in `PRIVATE`, never in the project or the output folder, and do not paste their contents into the chat beyond what you need to show.
- **Do not install anything without asking.** If a requirement is missing, give the person the one command that fixes it and wait.
- **Do not run `hyperframes init`, `hyperframes skills` or `npx skills`.** This skill does not need them, and they change the person's agent setup.

## 1. Check what is needed

```sh
gh auth status
node --version      # 22.19 or newer
ffmpeg -version
git --version
```

Missing or signed out: tell the person the fix (`gh auth login`; `brew install ffmpeg` on a Mac, `sudo apt install ffmpeg` on Debian or Ubuntu) and stop until they have done it.

## 2. Count

Defaults: the current year (in the first two weeks of January, last year), and this machine's time zone.

Two optional sources make the video better. Use them when they are there, without asking:

- **Local clones** give the hours scene real commit times and make the "built with agents" scene possible. Pass the repo you are in, if it is one, and any sibling folders that are clones of repos the person works in.
- **An organisation** gives the team scene. If the person named one, or `gh api user/orgs --jq '.[].login'` lists exactly one, pass it. If it lists several, ask which one in a single line, or leave the scene out.

```sh
node "$SKILL/scripts/stats.mjs" --year "$YEAR" --out "$PRIVATE/stats.json" \
  --clones "$CLONE_A,$CLONE_B" --org "$ORG"
```

The script only reads. If it fails it prints one line saying what to do and writes nothing. A person with thousands of pull requests can take a few minutes; it waits out GitHub's rate limits by itself.

Read `dropped` in the result. It lists what could not be counted and why. You will pass that on at the end.

## 3. Draft the story

```sh
node "$SKILL/scripts/draft.mjs" "$PRIVATE/stats.json" --out "$PRIVATE/story.json"
```

This writes every scene the numbers support. [The field guide](references/story.md) describes each scene; [the example](references/example-story.json) is fictional, so keep its content out of real videos.

## 4. Write the lines only you can write

Open `story.json`. Every scene that has a `needs` list is waiting for you:

- Each entry names a field and where to look in `stats.json`. Read the pull request titles there, then write what the work did for someone who has never seen the codebase: "Faster search results", not "perf(search): memoize facet query".
- Stay inside the length given for the field in the field guide.
- For the features scene pick up to five that a stranger would find interesting. Add an `image` only if the person gives you a screenshot.
- Delete the `needs` list when its fields are filled.

Change nothing else. Do not edit numbers, add scenes or reorder them.

## 5. Show what will be on screen

```sh
node "$SKILL/scripts/build.mjs" "$PRIVATE/story.json" "$OUT/project" --stats "$PRIVATE/stats.json" --list
```

Show the person that list and ask if it is good to render. This is the one pause in a normal run. If the build stops on private text, rewrite that line and list again.

## 6. Build, check and render

```sh
node "$SKILL/scripts/build.mjs" "$PRIVATE/story.json" "$OUT/project" --stats "$PRIVATE/stats.json"
cd "$OUT/project"
npx --yes hyperframes@0.10.66 check --json
npx --yes hyperframes@0.10.66 snapshot --at 2,10,20,30,40,50
```

Look at the frames before rendering. If text is clipped or cramped, shorten that line in `story.json` and build again with `--force`. Leave the scene files alone unless the person asks for a design change.

```sh
npx --yes hyperframes@0.10.66 render --fps 30 --quality delivery --output "../year-in-code-$YEAR.mp4"
```

For the still share card, take a snapshot of the last second and copy that frame next to the video as `year-in-code-$YEAR.png`.

## 7. Hand it back

Give the person:

- the video, the still, and the project folder (it is theirs to edit: plain HTML, `npx hyperframes preview` opens it);
- one short note on scope: the dates counted, where the numbers came from, and anything in `dropped` with its reason;
- nothing else. Do not post it anywhere.

The video has no sound. If the person asks for music, use a track they give you and have the rights to, never one you pick from the web without telling them its licence. Lay it under the video without re-encoding the picture:

```sh
ffmpeg -i "year-in-code-$YEAR.mp4" -i "$TRACK" -filter_complex "[1:a]loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.3[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -shortest "year-in-code-$YEAR-music.mp4"
```

If they want a change to wording, edit `story.json` and rebuild. If they want a change to the look, edit the project's files directly.
