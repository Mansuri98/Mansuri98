# How this profile works

Every card in the README is an animated SVG made of squares. A GitHub Action fetches your real numbers every day and redraws them, so you never edit the README by hand.

## Change the content

Edit `profile/config.json` and push. The Action redraws everything in about a minute. Run `git pull` before your next edit, because the daily update adds its own commits.

| Field | What it does |
| --- | --- |
| `name` | The big pixel name, up to 8 letters. |
| `tagline` | Your role, under the name. |
| `location` | Shown under the role. Empty shows your GitHub link. |
| `palette` | `red`, `green` or `blue`. |
| `cycleSeconds` | Length of one build, hold and clear loop. |
| `portrait.source` | `headset` (the drawn one), `avatar` (your GitHub picture) or `file:avatar.jpg` (a photo you put in `profile/`). |
| `about` | The `git log` lines, newest first. The first one gets `HEAD -> main`. |
| `stack` | Up to 16 tools. `icon` is a [Simple Icons](https://simpleicons.org) slug. Without one, `glyph` is drawn in pixel letters. |
| `projectsFrom` | `pinned` uses the repos you pin on your profile. `config` uses the `projects` list. |
| `projects` | Used when nothing is pinned. A `description` replaces the one on GitHub, and `tags` are the small pills. |
| `links` | The buttons at the bottom. Four buttons sit in one row. |

## Files

* `profile/fetch.mjs` reads your public numbers with the Action's token and saves them to `profile/data/` (not committed).
* `profile/render.mjs` draws every card in dark and light into `profile/cards/` and writes `README.md`.
* `profile/cards/profile-picture.png` is a still of the portrait. Upload it as your GitHub profile picture so it matches.

## Numbers

Only public work is counted, plus private contributions if you turn them on: open your profile, click Contribution settings above the graph and turn on private contributions. A build without fetched numbers shows sample data with a "Sample data" label.

## Run it on your computer

```
npm ci
GITHUB_TOKEN=your_token node profile/fetch.mjs
node profile/render.mjs
```
