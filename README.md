# Year in Code

Your year on GitHub as a short video, made by your own coding agent on your own machine.

It counts your contributions, streak, busiest day, working hours, merged pull requests, how much you built with coding agents, your repos and languages, the features you shipped and how you compare with your team, then renders a 45 to 60 second vertical MP4 and a still card to share. The video has no sound; add a track of your own if you want one.

## Make yours

Install the skill into Claude Code, Codex, Cursor or Gemini CLI:

```sh
npx skills add lanterninc/year-in-code
```

Then ask your agent:

> Make my year in code.

It stops once, to show you every line of text that will be on screen, and renders when you say go.

## What you need

- A coding agent with a terminal
- [GitHub CLI](https://cli.github.com), signed in (`gh auth login`)
- Node.js 22.19 or newer
- FFmpeg (`brew install ffmpeg`)

## What it reads, and where it goes

- It reads your GitHub activity through your own `gh` sign-in, including private repos you can see. That data goes to GitHub and nowhere else.
- If you point it at local clones, it reads their `git log` for commit times and agent co-author lines.
- The video is rendered on your machine by [HyperFrames](https://github.com/heygen-com/hyperframes), which downloads its own files the first time it runs.
- Nothing is uploaded or posted. There is no account, no server and no usage reporting.
- Private repo names and pull request titles never appear in the video. Your agent describes that work in plain words, and the build stops if a private name slips through. Teammates appear as animals, never by name.

## What you get

- `year-in-code-2026.mp4`: 1080 by 1920, 30 fps
- `year-in-code-2026.png`: the closing card as a still
- `project/`: the video as plain HTML you can edit and render again

## How the numbers are counted

Every number comes from GitHub or from your own git history, and a scene with no data is left out. The comparison with other developers is an estimate, labelled as one on screen. With local clones it places you on a bell curve of how many days a year developers commit, using the percentiles GitClear published for 578,917 developer-years of developers with 241 to 10,000 commits a year. Without clones it shows your commits against the median of 673 a year that GitClear measured across public GitHub profiles from 2020 to 2024. [`references/stats.md`](skills/year-in-code/references/stats.md) lists every count and how it is made.

## Credit

Design by [Lantern](https://lantern.is). Built on HyperFrames (Apache 2.0). Animal pictures are from Noto Emoji (Apache 2.0).

This project is not affiliated with or endorsed by GitHub.

## Licence

MIT
