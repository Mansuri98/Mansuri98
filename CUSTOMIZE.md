# How this profile works

Every card in the README is an animated SVG made of squares. A GitHub Action rebuilds them every day with your real numbers, so you never edit the README by hand.

## Change the content

Edit `profile.config.json` on GitHub and commit. The Action rebuilds everything in about a minute.

| Field | What it does |
| --- | --- |
| `name` | The big pixel name. Letters, digits and spaces. |
| `tagline` | The line under the name. |
| `location` | Shown under the tagline. Empty shows your GitHub link. |
| `palette` | `red`, `green` or `blue`. |
| `cycleSeconds` | Length of one build, hold and clear loop. |
| `portrait.source` | `headset` (the drawn one), `avatar` (your GitHub picture) or `file:assets/me.png` (any photo you upload). |
| `about` | The `git log` lines. The first one gets `HEAD -> main`. |
| `stack` | Icons. `icon` is a [Simple Icons](https://simpleicons.org) slug. Without one, `glyph` is drawn in pixel letters. |
| `projectsFrom` | `pinned` uses the repos you pin on your profile. `config` uses the `projects` list. |
| `projects` | Used when nothing is pinned. A `description` here replaces the one on GitHub. |
| `links` | The buttons at the bottom. |

## Numbers

The Action reads your contributions, streak, stars and languages from the GitHub API with its built in token. That sees public work only. To count private contributions:

1. On your GitHub profile, open "Contribution settings" and turn on "Private contributions".
2. Optional: create a fine grained personal token with read access, and save it as a repository secret named `PROFILE_TOKEN`.

## Profile picture

`assets/avatar.png` is a still of the portrait. Upload it in GitHub settings, Public profile, Profile picture, so your avatar matches the README.

## Run it locally

```
npm ci
GITHUB_TOKEN=your_token npm run build
```

Without a token the build uses the last numbers saved in `data/github.json`.
