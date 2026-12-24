# Ruthless Reversi

Classic Othello / Reversi with a cast of twenty rivals, eight venues and no
mercy. It is a single Go binary that serves a browser game: 2D and 3D boards,
animated characters and film sequences, procedural music for every level, a
40-level campaign with XP and experience ranks, eight rule variants, six
difficulty levels, a demo mode, a top 10 list and built-in help in English
and Swedish. It runs standalone, or as a game inside
[arcadelauncher](https://github.com/rom/arcadelauncher).

![Title screen](docs/images/title.jpg)

| | |
|---|---|
| ![3D board in the garden](docs/images/game-3d-garden.jpg) | ![2D board in the bar](docs/images/game-2d-bar.jpg) |
| *Level 1, 3D, in the cottage garden* | *2D board in the bar* |
| ![The campaign map](docs/images/campaign-map.jpg) | ![Film sequence](docs/images/cinematic-versus.jpg) |
| *The 40-level campaign map* | *Film sequence before a champion match* |
| ![Café](docs/images/game-cafe.jpg) | ![Living room](docs/images/game-livingroom.jpg) |
| *Café, marble discs* | *Living room* |
| ![Game room](docs/images/game-gameroom.jpg) | ![Gentlemen's club](docs/images/game-club.jpg) |
| *Game room, neon discs* | *Gentlemen's club* |
| ![Jazz lounge](docs/images/game-lounge.jpg) | ![The Ruthless Tower](docs/images/game-penthouse.jpg) |
| *Jazz lounge* | *Level 40 against Madame Noir* |
| ![Quick match and custom rules](docs/images/quick-match.jpg) | ![Settings in Swedish](docs/images/settings-sv.jpg) |
| *Quick match with custom rules* | *Settings (svenska)* |
| ![Help](docs/images/help.jpg) | ![Top 10](docs/images/top10.jpg) |
| *Built-in help: variants* | *Top 10* |
| ![Venue introduction](docs/images/cinematic-venue.jpg) | ![The cast](docs/images/characters.jpg) |
| *Venue introduction* | *The cast* |

<p align="center">
  <img src="docs/images/phone-title.jpg" width="24%" alt="Phone: title">
  <img src="docs/images/phone-2d.jpg" width="24%" alt="Phone: 2D game">
  <img src="docs/images/demo-4k.jpg" width="48%" alt="Demo mode on a TV">
</p>

## Features

- **Rules and variants**: classic Othello, Reversi (free opening), Anti-Reversi
  (fewest discs wins), 6×6 Mini, 10×10 Grand, Octagon (cut corners), Black
  holes (blocked squares) and Blitz (chess clock). Custom rules let you mix
  board size, opening, scoring, blocked squares, pass rules and time.
- **Campaign**: 40 levels in eight venues: garden, café, living room, game
  room, bar, gentlemen's club, jazz lounge and the penthouse. Every level has
  its own rival, variant, room mood and music. Champions wait at levels 10, 20
  and 30, and Madame Noir at 40. Each win earns score and XP. XP raises your
  experience rank from Novice to Ruthless.
- **Six difficulties**: super easy, easy, normal, hard, super hard and insane.
  The computer uses alpha-beta search with iterative deepening in a Web
  Worker, and solves endgames exactly on the higher levels.
- **2D and 3D**: a crisp canvas board and a three.js table with real
  lighting, shadows and flipping discs. Several camera angles, board themes and
  disc skins.
- **Characters**: twenty detailed, rigged vector characters with moods,
  gestures, eye tracking and speech bubbles, plus film sequences for the
  intro, venues, champion matches, wins, losses and the finale.
- **Sound**: procedural music in each venue's style (each level gets its own
  track) and synthesised sound effects. No audio files are shipped.
- **Demo mode**: computer against computer across the venues. It starts by
  itself after an idle period, and any key or tap stops it.
- **Top 10** per difficulty, stored by the server, with a local fallback.
- **Help** built in: rules, variants, campaign, controls and strategy.
- **English and Swedish**: follows the browser, or pick a flag in the top
  right corner or in Settings, at any time.
- **Settings**: key bindings for every action, gamepad, colour themes, disc
  skins, animation speed, view, camera, volume, language and more.
- **Responsive**: phones in portrait and landscape, tablets, desktops and 4K
  TVs. Mouse, touch, keyboard and gamepad.
- **Hardened server**: Landlock, seccomp, capability drop and no_new_privs at
  start-up, a locked-down systemd unit, an SELinux module and an AppArmor
  profile, and strict security headers (CSP without inline scripts).
- **Arcade launcher**: starts in arcade mode from a URL parameter, maps its
  keys and gamepad, and exits back to the launcher cleanly.

## Quick start

Needs Go 1.24 or later.

```bash
make build
```

```bash
bin/reversi -port 8080
```

Then open <http://localhost:8080/>. While working on the client, `make run`
serves `web/` from disk so edits show up without a rebuild.

Every option can be set in a JSON config file, through `REVERSI_*`
environment variables or as a flag:

```bash
bin/reversi -config configs/reversi.json -port 9000 -default-difficulty hard -default-language sv
```

```bash
bin/reversi -help
```

Certificates:

```bash
scripts/gen-selfsigned-cert.sh -o certs
```

```bash
sudo scripts/letsencrypt.sh -d reversi.example.com -m you@example.com
```

Install as a hardened systemd service:

```bash
sudo scripts/install.sh
```

## Documentation

- [docs/USAGE.md](docs/USAGE.md): how to play: rules, variants, campaign,
  controls and settings.
- [docs/INSTALL.md](docs/INSTALL.md): building, configuration, every option,
  HTTPS, systemd, SELinux / AppArmor, reverse proxy, arcade launcher, HTTP API.
- [docs/DESIGN.md](docs/DESIGN.md): design and architecture: server, client
  layers, rules engine, AI, campaign maths, rendering, characters, audio.
- [docs/SECURITY.md](docs/SECURITY.md): threat model and hardening.

## Development

```bash
make test
```

```bash
make lint
```

```bash
make screenshots
```

`make test` runs the Go tests (with the race detector) and the JavaScript
rules, AI and music tests under Node. `make screenshots` regenerates the
images above with Playwright. Preview pages for the characters, venues and
audio are in `web/dev/` (served when running with `-web-dir web`).

The client is plain ES modules with no build step; three.js is vendored in
`web/vendor/`. The server embeds the client, so `bin/reversi` is a single
static file.

## Licence

GPL-3.0. See [LICENSE](LICENSE).
