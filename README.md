<p align="center">
  <img src="assets/banner.png" alt="coding wrapped: five dithered story screens showing commits, a contribution calendar, a summary, AI tokens and the most-used model" width="100%">
</p>

<p align="center">
  Your year in code, as a Wrapped-style story video.<br>
  GitHub plus every AI coding tool you use, rendered to MP4 on your machine.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-it-shows">What it shows</a> ·
  <a href="#options">Options</a> ·
  <a href="#develop">Develop</a> ·
  <a href="#credits">Credits</a>
</p>

---

One command reads your GitHub year and the local logs of your AI coding tools,
then renders:

- a vertical story video (1080×1920, 30 fps, about 80 s) with its own generated soundtrack
- a summary card as a PNG, ready to post

Everything is drawn in ordered (Bayer) dither: backgrounds, bars, the
contribution calendar, your avatar and the eight transitions between scenes.
The dither engine comes from [dithercn](https://dithercn.dev) by
[Leo](https://x.com/leodev).

## Quick start

```sh
npx coding-wrapped
```

Node 22.5 or newer. Log in with `gh auth login` (or set `GITHUB_TOKEN`) for the
GitHub part. In a terminal it asks for anything you didn't pass as a flag:
quality, music on or off, and how to render.

The video and card land in `./coding-wrapped-<year>`, next to a `stats.json`
you can edit and render again with `--stats`.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="assets/card.png" alt="Summary card with commits, AI tokens, pull requests, cost, peak hour, top repo, languages, models and the contribution calendar">
    </td>
    <td width="50%" valign="top">
      <h3>The summary card</h3>
      <p>Commits, AI tokens, pull requests, active days, API cost, sessions,
      peak hour, top repo, languages, models and your contribution calendar on
      one screen.</p>
      <p>Shown here with demo data. Your own card uses your GitHub name,
      avatar and numbers.</p>
    </td>
  </tr>
</table>

## What it shows

**GitHub**, through `GITHUB_TOKEN`, `GH_TOKEN` or your `gh auth login` session:

- First commit of the year, with its time, message and repo
- Commits, active days, longest streak, busiest day, contribution calendar
- Pull requests opened and merged, reviews, issues
- Top languages and most-committed repos, private repos included
- The hour you code most, your favorite weekday and a coding personality

**AI coding tools**, read locally. Nothing leaves your machine.

| Tool | Where it reads |
| --- | --- |
| Claude Code | `~/.claude/projects`, `~/.config/claude/projects`, `CLAUDE_CONFIG_DIR` |
| Codex CLI | `~/.codex/sessions`, `~/.codex/archived_sessions`, `CODEX_HOME` |
| Gemini CLI | `~/.gemini/tmp/*/chats` |
| OpenCode | `~/.local/share/opencode` (JSON storage and `opencode.db`) |
| Cursor | Cursor's `state.vscdb` (best effort, Cursor stores few token counts) |
| Cline, Roo Code, Kilo Code | each extension's `tasks/*/ui_messages.json` in VS Code, Cursor, Windsurf and VSCodium |

From those: total tokens (input, output, cache reads and writes), your
most-used models and tools, sessions, active days, longest session, busiest
day, most-used project and what it would have cost at API list prices.

Scenes only appear when your data fills them. No AI logs means no AI chapter,
no GitHub means no GitHub chapter.

## Options

```
npx coding-wrapped [options]
npx coding-wrapped collect [options]   only write stats.json

--year <n>          Year to wrap (default: this year)
--out <dir>         Output folder (default: ./coding-wrapped-<year>)
--name <name>       Name shown in the video (default: your GitHub first name)
--stats <file>      Render from an existing stats.json (edit it first if you like)
--no-github         Skip GitHub
--no-ai             Skip local AI tool logs
--demo              Render with demo data
--quality <q>       small, normal or high
--browser <b>       download, system, or a path to a Chromium browser
--concurrency <n>   Frames rendered in parallel
-y, --yes           Don't ask anything, use defaults
```

The console warns when something limits your video: not logged in to GitHub,
an expired token, a token that can't see private repos, or no AI tool logs.

### Rendering

Rendering needs a Chromium browser. You pick one, and each option shows its cost:

| Option | Download | One video |
| --- | --- | --- |
| Headless Chrome (`--browser download`) | 130 MB, once | about 1 min |
| Your Chrome, Edge or Brave (`--browser system`) | nothing | about 4 min |

Every Windows has Edge, so nothing has to be downloaded. The headless Chrome
lives in your cache folder (`%LOCALAPPDATA%\coding-wrapped`,
`~/Library/Caches/coding-wrapped` or `~/.cache/coding-wrapped`), never in your
project. Delete that folder to remove it. Without a terminal (or with `--yes`)
it uses the headless Chrome if it's already there, else your browser, else it
downloads.

### Quality and size

| Quality | Video size |
| --- | --- |
| small (default) | about 19 MB |
| normal | about 23 MB |
| high | about 29 MB |

The npm package is 1.3 MB (2.7 MB unpacked). With Remotion's renderer and
React the install is about 48 MB. A full run (collect, video, card) takes about
1 min 20 s with the headless Chrome on an 8-core machine.

## Develop

```sh
npm install
npm run studio          # Remotion Studio with demo data
npm run dev -- --demo   # full CLI run from source
npm run stills -- out/stills [stats.json] [0.75] [scene,scene]
npm run readme:images   # assets/banner.png and assets/card.png
npm run music           # regenerate the soundtrack (public/*.opus)
npm run typecheck
npm run build           # dist/ (CLI) and build/ (prebuilt video bundle)
```

### Project layout

```
src/
  cli/                    the npx command
    index.ts              flags, prompts, the run
    collect.ts            builds stats.json from the collectors
    collectors/           github.ts, ai-tools.ts, pricing.ts and helpers
    render.ts             drives @remotion/renderer
    browser.ts            picks or downloads Chromium
    log.ts, prompt.ts     terminal output and the arrow-key picker
  shared/                 types, dates and demo data used by both sides
  video/                  the Remotion project
    Root.tsx              compositions: wrapped, card, promo, banner
    Wrapped.tsx           the story: scenes, chrome, soundtrack
    timeline.ts           which scenes your data fills, and for how long
    scenes/               github.tsx, ai.tsx, Background.tsx
    transitions/          ditherWipe.tsx, the eight dithered wipes
    dither/               FrameDither, fields (GLSL), avatar, pixel canvas
      engine/             vendored from dithercn (see THIRD_PARTY_NOTICES.md)
    components/ui.tsx     type scale, Reveal, Counter, DitherBar and friends
    theme.ts              every colour, as tokens
    Card.tsx              the summary card
    promo/                the 16:9 promo video
    readme/               the README banner
scripts/
  build/                  slim-build.mjs, strips Studio chunks from the bundle
  assets/                 music.mts, readme-images.mts
  dev/                    stills, frames, card and terminal previews
public/                   music.opus, whoosh.opus
assets/                   README images
```

### How the dither works in video

dithercn's `DitherShader` animates on `requestAnimationFrame`, which a video
renderer can't seek. `src/video/dither/FrameDither.tsx` drives the same GLSL
program from the video frame instead (time = frame / fps). Every render is
identical, and frames can render in parallel.

## Credits

- Dither engine and GLSL helpers: [dithercn](https://dithercn.dev) by
  [Leo](https://x.com/leodev) ([source](https://github.com/opencoredev/dithercn)), MIT
- Video: [Remotion](https://remotion.dev)
- Fonts: Geist, Geist Mono and Geist Pixel by Vercel

## License

[MIT](LICENSE). Vendored code keeps its own license, see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Remotion, which renders the video, has its own
[license](https://remotion.dev/license): free for individuals and small teams.
