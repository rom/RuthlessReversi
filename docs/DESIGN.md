# Ruthless Reversi: design and architecture

Ruthless Reversi is Othello/Reversi with a cast: forty campaign levels
against twenty animated rivals in eight venues, eight rule variants, custom
rule sets, 2D and 3D boards, and music for every level. It is one static Go
binary. The binary serves a browser client written in plain ES modules (no
build step, no framework) plus a small JSON API. Nothing is downloaded at
run time: every character, room, disc, piece of music and sound effect is
generated in code in the browser.

- [1. Goals](#1-goals)
- [2. Overview](#2-overview)
- [3. Server](#3-server)
- [4. Client architecture](#4-client-architecture)
- [5. Rules engine](#5-rules-engine)
- [6. Computer opponents](#6-computer-opponents)
- [7. Campaign, score, XP and experience](#7-campaign-score-xp-and-experience)
- [8. Rendering](#8-rendering)
- [9. Characters and film sequences](#9-characters-and-film-sequences)
- [10. Venues](#10-venues)
- [11. Audio](#11-audio)
- [12. Input, settings and i18n](#12-input-settings-and-i18n)
- [13. Responsive layout](#13-responsive-layout)
- [14. Arcade launcher integration](#14-arcade-launcher-integration)
- [15. Testing](#15-testing)

## 1. Goals

- **A real Reversi game.** The rules are correct for every board size,
  shape and opening, the variants are well known (the 1883 original,
  tournament Othello, misère), and the AI ranges from a happy blunderer to
  a perfect endgame solver.
- **Personality.** Opponents are characters with faces, moods, gestures,
  lip-synced lines in English and Swedish, and their own rooms and music.
- **Runs anywhere a browser runs:** phones in portrait, tablets, desktops
  and 4K TVs. Mouse, touch, keyboard and gamepad.
- **Small and safe to host.** One self-contained binary that confines itself
  with Landlock, seccomp and dropped capabilities, and ships systemd,
  SELinux and AppArmor policies.
- **Works on its own and inside the arcade launcher**
  ([rom/arcadelauncher](https://github.com/rom/arcadelauncher)).

## 2. Overview

```
 browser                                                   server (Go, one binary)
 ┌───────────────────────────────────────────────┐        ┌──────────────────────────────┐
 │ index.html, css/main.css                      │  GET   │ internal/server              │
 │ js/main.js ─ boot: /api/config, settings,     │◄──────►│   static files (go:embed)    │
 │              i18n, art modules                │        │   GET  /api/config           │
 │ js/app.js  ─ screens and flow                 │        │   GET  /api/scores           │
 │ js/game.js ─ one match: turns, clock, banter  │  POST  │   POST /api/scores           │
 │ js/stage.js─ layered view                     │───────►│   GET  /healthz              │
 │   ├ art/scenes.js      venue backdrop + table │        │ internal/scores  (JSON file) │
 │   ├ art/characters.js  the opponent (SVG rig) │        │ internal/config  (flags/env/ │
 │   ├ render/board2d.js  Canvas 2D board        │        │                   JSON file) │
 │   └ render/board3d.js  three.js board         │        │ internal/sandbox (Landlock,  │
 │ js/engine/*  rules, AI (web worker), campaign │        │   seccomp, capabilities)     │
 │ js/audio/*   generated music and sound        │        └──────────────────────────────┘
 │ js/art/cinematics.js  film sequences          │
 └───────────────────────────────────────────────┘
```

The game logic runs entirely in the browser. The server serves files,
client defaults and the high-score lists. It holds no game state, so it can
be restarted at any time.

## 3. Server

| Package | Role |
|---------|------|
| `cmd/reversi` | flag parsing, logging, opening sockets, then the sandbox, then serving; graceful shutdown; SIGHUP reloads the TLS certificate |
| `internal/config` | every option has one name in the JSON file, the `REVERSI_*` environment and the command line; strict validation |
| `internal/server` | HTTP handlers, security headers (CSP, COOP/CORP, Permissions-Policy, HSTS), same-origin checks, per-IP rate limit, static files with ETag and gzip, TLS, the ACME webroot and the HTTP→HTTPS redirect |
| `internal/scores` | top-10 tables per difficulty plus an overall table, plausibility checks, atomic writes |
| `internal/sandbox` | user switch, `no_new_privs`, Landlock (read-only on the client, read-write on the data directory, no execution), capability drop, a seccomp allow-list |
| `web` | `go:embed` of the client |

See [INSTALL.md](INSTALL.md) for every option and [SECURITY.md](SECURITY.md)
for the hardening layers.

## 4. Client architecture

Every module is a plain ES module loaded by the browser. The CSP is
`script-src 'self'`, so there is no `eval` and no inline script.

| Module | Role |
|--------|------|
| `main.js` | boot: server config → settings → translations → art modules → `App` |
| `app.js` | screens (title, campaign map, quick match, two players, top 10, settings, help, pause, results), the campaign bookkeeping and the demo mode |
| `game.js` | `Match`: one game between two players (human or AI): turn loop, AI requests to the worker, animations, sound cues, opponent reactions, hints, undo, chess clock |
| `stage.js` | the layered view: backdrop, actor, table front, board, speech bubble. It loads the art modules lazily and falls back if one is missing |
| `engine/rules.js` | rules and geometry (pure, shared with the worker and the Node tests) |
| `engine/ai.js`, `engine/aiworker.js` | the search, run in a module web worker |
| `engine/campaign.js` | the forty levels, AI skill per difficulty and level, score, XP and ranks |
| `render/board2d.js`, `render/board3d.js` | the two board renderers with the same interface |
| `render/skins.js`, `render/layout.js` | themes and disc skins; the responsive layout |
| `art/characters.js`, `art/chars/*` | the twenty characters: an SVG rig with moods, gestures and lip-sync |
| `art/scenes.js`, `art/scene/*` | the eight venues: layered Canvas 2D paintings with animation |
| `art/cinematics.js` | the film sequences |
| `audio/*` | the Web Audio engine, music generator and sound effects |
| `settings.js`, `i18n.js`, `input.js`, `api.js`, `arcade.js` | persistence, translations, keyboard and gamepad, server API, launcher integration |

### Layers

```
z 30  #toast       notifications
z 20  #cine        film sequences (full screen)
z 10  #screen      menus and dialogs
z  5  #hud         top bar, status line, demo banner
z  4  #bubble      the opponent's speech bubble
z  3  #board2d | #board3d   transparent full-viewport canvases
z  2  #tablefront  the table's front edge, hiding the actor's waist
z  1  #actor       the opponent (SVG)
z  0  #scene       the venue backdrop and table top
```

Both board canvases are transparent and cover the viewport, so the room and
the opponent show through around the board, and particles can fly anywhere.

## 5. Rules engine

`engine/rules.js` stores a position as a flat `Int8Array` (`0` empty,
`1` black, `2` white, `3` blocked). For a given size and set of blocked
squares, `geometry()` precomputes the eight rays from every square (stopping
at edges and blocked squares). It also classifies every square as corner,
X-square, C-square, edge or inner. A square is a corner if it is closed
on one side along all four lines through it; this works for octagons and
boards with holes too. The cached geometry makes move generation a few
array walks.

A rule set is a variant preset plus overrides:

| Option | Values |
|--------|--------|
| `size` | 6, 8, 10, 12 |
| `opening` | `cross`, `parallel`, `free` (1883: the first four discs are placed on the centre squares without flipping), `random` |
| `shape` | `square`, `octagon` (a triangle of squares cut from every corner) |
| `holes` | 0, 1, 2, 4 point-symmetric blocked squares (seeded, never on the edge or in the centre) |
| `misere` | the fewest discs win |
| `clock` | seconds per player, 0 = none; running out of time loses |
| `scoring` | `count`, or `empties` (empty squares go to the winner, the tournament rule) |
| `first` | which colour moves first |

The variants: Classic Othello, Original Reversi (free opening, count
scoring), Anti-Reversi (misère), Mini 6×6, Grand 10×10, Octagon, Black Holes
and Blitz (two minutes each).

`play()` applies a move, then handles forced passes and the end of the game
(neither side can move). Passes are recorded in the history, so `undo()` can
step back over them.

## 6. Computer opponents

`engine/ai.js` is a negamax search with alpha-beta pruning and iterative
deepening under a time budget. It works on a private copy of the cells with
make/unmake and a preallocated flip buffer, so the search allocates almost
nothing.

- **Move ordering:** by square role (corners first, X-squares last); in
  exact endgames "fastest first" (fewest replies for the opponent).
- **Evaluation**, weighted by game phase: positional roles (an X/C-square is
  only penalised while its corner is empty), mobility, frontier discs,
  edge-anchored stable discs, and the disc count near the end. In misère
  games the material and corner terms are reversed.
- **Endgame:** below a threshold of empty squares the search plays to the
  end and returns the exact disc difference.
- **One "skill" value (0–100)** sets depth (1–12), the endgame threshold
  (0–16 empties), the time budget, score noise and a blunder rate. The
  weakest levels choose random moves half the time; the strongest use the
  full time budget and never blunder.

The search runs in a module web worker (`aiworker.js`), so animations stay
smooth. If workers are unavailable it falls back to the main thread. The
game also waits a short, human-looking moment before the opponent moves,
and the character looks at the square and reaches out to tap it.

## 7. Campaign, score, XP and experience

`engine/campaign.js` defines forty levels, five per venue:

| Levels | Venue | Rivals | Champion |
|--------|-------|--------|----------|
| 1–5 | The Cottage Garden | Grandma Greta, Pip Holloway | |
| 6–10 | Café | Amélie Rousseau, Oskar Lind | 10: Baron von Flip |
| 11–15 | The Living Room | Uncle Bertil, Tiffany Sparks | |
| 16–20 | Game Room | Rex "Glitch" Moreno, Professor Ada Quill | 20: The Duchess |
| 21–25 | Bar | Big Mo, Lola Vega | |
| 26–30 | The Gentlemen's Club | Sir Reginald Pembroke, Countess Vera Orlova | 30: Ironclad Ingrid |
| 31–35 | Jazz Lounge | Duke Ellison, Mei Tanaka | |
| 36–40 | The Ruthless Tower (penthouse) | Victor Crane, Sasha Blackwood | 40: Madame Noir |

Every level also has a rule variant, a backdrop mood (time of day, weather,
crowd) and its own music track. Every third level makes the player answer
as white.

- **AI strength:** each difficulty is a band of skill values. The rival's
  skill rises linearly from the first to the last value of the band over
  the forty levels, and champions get a bonus.
- **Chips (lives):** three. A loss costs one, beating a champion returns
  one. With none left the run ends.
- **Score:** a won level scores `(500 + 30·margin + 100·corners + 50·level +
  champion bonus + seconds left) × difficulty multiplier`. The multiplier
  runs from ×0.5 (Super easy) to ×3 (Insane), and the result is ×0.9. The
  formula stays within the server's plausibility bound of 12000·level +
  10000, which a unit test checks.
- **XP:** every win adds XP (also scaled by difficulty). Losses and draws
  give a small consolation, and quick matches earn some too. XP is kept
  across campaigns. **Experience rank** *r* needs 150·(r−1)·r XP, up to
  rank 30, with ten titles from Novice to Ruthless.
- At the end of a run (all chips lost, retired, or level 40 won) the total
  is POSTed to `/api/scores` as `variant: "campaign"`. The arcade launcher
  sees this request as "round over".

Progress (XP, wins, current campaign) is stored in `localStorage`.

## 8. Rendering

Both boards implement the same interface: `setGame`, `sync`, `setStyle`,
`setRect`, `setMarkers`, `animateMove` (returns a promise), `burst`,
`pick(x, y)` and `screenOf(cell)`. The match does not know which one is
active, and the player can switch with **V** at any time.

**2D** (`board2d.js`). The static board (frame with wood grain and bevels,
felt with fibres and an inner shadow, grid, star points, coordinates,
octagon cuts) is pre-rendered to an offscreen canvas. Discs are sprites
painted once per skin and size by `paintDiscFace`, with gradients,
patterns (marble veins, wood rings, pearl iridescence, neon rings, brushed
metal, gem facets), a groove and a specular highlight. A flip is a squash
along the direction of the flip with a visible edge band and a lifting
shadow. Flips cascade outwards from the placed disc. Black holes are
animated vortices.

**3D** (`board3d.js`, three.js). A varnished extruded wooden frame with a
clear-coat, a felt plane with a generated texture, and discs made from one
cylinder geometry with three physical materials (top, bottom, a two-tone
side band). A prefiltered environment map, made from a small generated
studio scene, gives the discs their reflections. A shadow-catcher plane
puts the board's shadow onto the painted table. A flip is a quaternion
rotation about the horizontal axis perpendicular to the flip direction,
with a lift. The camera is fitted with `setViewOffset` so that the board
lands exactly in the layout's board rectangle. **C** cycles three camera
angles, and a slow camera drift keeps the scene alive. Particles mark
corner captures.

Seven colour themes (including "venue", which takes the felt and wood from
the room) and seven disc skins apply to both views.

## 9. Characters and film sequences

The characters (`art/characters.js`, `art/chars/*`) are vector rigs. Each
character is a tree of SVG groups with layered gradients for skin,
hair and clothing, detailed eyes (iris gradients, catch-lights, lids,
lashes), teeth and tongue, hands with fingers, and props such as hats,
glasses, a monocle, a headset or a fan. One shared `requestAnimationFrame`
ticker animates every visible actor: breathing, blinking, saccades, head
sway, blended moods (`neutral`, `happy`, `sad`, `angry`, `thinking`,
`smug`, `surprised`, `nervous`), lip-sync from the text being spoken, and
keyframed gestures with two-bone arm IK (`tap`, `flip`, `think`, `point`,
`facepalm`, `celebrate`, `defeat` …). The ticker stops while the page is
hidden.

The match drives the opponent. It thinks while the AI searches, looks at
the square it is about to play, taps the board, gloats over a corner, gasps
when the player takes one and grows nervous when it falls behind late in
the game. Each character has its own lines for every situation in both
languages, shown in a speech bubble and lip-synced.

`art/cinematics.js` plays the film sequences in a full-screen layer: the
opening, arriving at a new venue, the versus splash, victory, defeat, a
champion's fall and the finale with credits. They use letterboxing,
camera moves, particles and subtitles. Every sequence can be skipped with a
click, tap or key.

## 10. Venues

`art/scenes.js` paints the eight venues on a canvas: the Cottage Garden, the
Café, the Living Room, the Game Room, the Bar, the Gentlemen's Club, the
Jazz Lounge and the Penthouse. Static layers (architecture, furniture,
textures made from noise) are pre-rendered when the size changes. Each
frame redraws only the animated details: fire, steam, candles, neon, rain
or snow in the windows, the swinging pendulum, the city traffic. Each venue
has five moods (`variant` 0–4), one per level, and draws a table that
matches the room. The game tells the scene where the table edge and the
board are (`setLayout`), so props stay clear of the board. A separate
transparent canvas draws the table's front edge over the seated opponent.

## 11. Audio

Everything is synthesized with the Web Audio API (`audio/*`). There are no
audio files. Each level's track takes its key, mode, tempo, progression,
melody motif and instrumentation from a seeded generator that follows the
venue's style:

| Venue | Style |
|-------|-------|
| Garden | pastoral acoustic |
| Café | bossa nova / café musette |
| Living room | lo-fi |
| Game room | chiptune / synthwave |
| Bar | blues / rockabilly |
| Club | baroque chamber |
| Lounge | jazz |
| Penthouse | dark tango-noir |

Champion levels get more intense arrangements. There are also title,
map, demo, victory, defeat and finale tracks. A look-ahead scheduler plays
the music through a generated convolution reverb, a glue compressor and a
limiter. `setIntensity` adds layers as the game gets tight (the match
raises it late in close games). Sound effects (disc clacks with pitch
variation, flip cascades rising in pitch, the heavy corner thunk, applause,
gasps, clock ticks, fanfares) share the same bus.

The audio context starts on the first user gesture (browsers require one)
and is suspended while the page is hidden, which also covers the arcade's
boss key.

## 12. Input, settings and i18n

- `input.js` turns key presses into actions (`up`, `down`, `left`, `right`,
  `place`, `hint`, `undo`, `view`, `camera`, `pause`, `help`, `mute`)
  through the editable key map (two keys per action), and polls the
  Gamepad API (standard mapping, with auto-repeat on the D-pad).
  In menus, the arrow keys move the focus between controls.
- `settings.js` keeps settings and the profile in `localStorage`. Any value
  the player has not changed comes from the server's `/api/config`, so
  `-default-view 2d`, `-default-language sv` and similar flags work for new
  players.
- `i18n.js` loads `i18n/<lang>.json` (English is the fallback) and fills
  `data-i18n` attributes. Characters, venues, music titles and cinematics
  carry their own `{en, sv}` strings. Adding a language means adding one
  JSON file plus those strings.

## 13. Responsive layout

`render/layout.js` computes, from the viewport size and the view, the board
rectangle, the table edge, the actor's box and the speech-bubble anchor:

- **Landscape 3D:** the board lies in the lower part of the screen in
  perspective, with the opponent seated behind it.
- **Landscape 2D:** the board on the left, the opponent at the table on the
  right.
- **Portrait (phones):** the opponent on top, the board below, the HUD
  wrapping to two rows.

All UI sizes use `clamp()` with `vmin`, so text and buttons scale smoothly
from a 360 px phone to a 3840 px TV. Canvases use the device pixel ratio
(capped at 2 and at a 3840 px backing width). Safe-area insets are
respected, and the `prefers-reduced-motion` preference (or the setting)
removes particles and camera drift.

## 14. Arcade launcher integration

The launcher runs the server as
`reversi -listen {address} -port {port} -data-dir {data} -trusted-proxies …`,
waits for `/healthz` and frames the game on its own origin. The catalog
entry is in [`deploy/arcade/arcade-entry.json`](../deploy/arcade/arcade-entry.json).

- **Starting:** the game boots straight to the title screen. There are no
  splash screens to click through, and the audio starts on the first input.
- **Leaving:** the launcher's bridge script lets the player hold Esc (or
  Select + Start) to exit. The title screen and the pause menu also offer
  **Exit to arcade**, which posts the same `exit` message to the launcher.
  `arcade-mode` (`auto`, `on`, `off`) controls whether that entry is shown;
  `auto` detects the frame.
- **Scores:** the launcher reads `GET /api/scores?difficulty=all` for its
  hall of fame and treats `POST /api/scores` as the end of a round.
- **Boss key / freeze:** the bridge fakes a hidden page; the game then
  suspends audio and stops its animation loops.
- **Gamepad:** `nativeGamepad: true`. The game reads the gamepad itself, so
  the launcher does not synthesize keys.
- **Framing:** the server sends CSP `frame-ancestors` (configurable with
  `-frame-ancestors`) and never sends `X-Frame-Options`, so the launcher
  can frame it.

## 15. Testing

- `make test` runs the Go tests (config, scores, server handlers and
  headers, the sandbox) with the race detector, then the JavaScript tests
  with Node's test runner. `web/js/engine/rules.test.mjs` checks the
  rules (every variant played to the end, the free opening, octagon and
  hole geometry, misère and tournament scoring, time-outs, passes and
  undo), the AI (legal moves at every skill, stronger beats weaker, exact
  endgames) and the campaign (forty levels, champions, scores within the
  server bound).
- `make screenshots` starts the server, drives the game in headless Chromium
  and writes the README images.
- Developer pages in `web/dev/` (not embedded) preview every character,
  gesture and mood, every venue and mood, every cinematic, and every music
  track and sound effect. Run `make run` and open
  `http://localhost:8080/dev/characters.html`.
