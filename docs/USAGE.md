# Playing Ruthless Reversi

- [Quick start](#quick-start)
- [The rules in one minute](#the-rules-in-one-minute)
- [Game modes](#game-modes)
- [Variants and custom rules](#variants-and-custom-rules)
- [The campaign](#the-campaign)
- [Difficulty levels](#difficulty-levels)
- [Controls](#controls)
- [Settings](#settings)
- [Phones, tablets and TVs](#phones-tablets-and-tvs)
- [Playing in the arcade launcher](#playing-in-the-arcade-launcher)
- [Server options players notice](#server-options-players-notice)

Everything here is also in the game itself: press **F1** or **?**, or choose
**Help** on the title screen. The help is in English and Swedish.

## Quick start

```bash
make build
```

```bash
bin/reversi
```

Open <http://localhost:8080/>, choose **New campaign**, enter your name, pick
a difficulty and press **Begin**. To use another port, run
`bin/reversi -port 9000`. See [INSTALL.md](INSTALL.md) for everything about
running a server.

## The rules in one minute

- Two players, black and white. Each disc is black on one side and white on
  the other.
- On your turn, place a disc so that at least one straight line
  (horizontal, vertical or diagonal) of your opponent's discs lies between
  it and another of your discs. Every such line is flipped to your colour.
- If you cannot move, you pass. When neither player can move, the game ends.
- The most discs win (in Anti-Reversi, the fewest).

The game shows the legal moves as dots and, when you point at one, which
discs would flip. The last move is marked with a red dot.

## Game modes

| Mode | What it is |
|------|------------|
| **Campaign** | Forty levels against twenty rivals in eight venues, with three chips (lives), score, XP and the top 10 |
| **Quick match** | One game against any rival, any variant or custom rules, any difficulty, any venue, your choice of colour |
| **Two players** | Two people at one screen (hot seat) |
| **Demo** | The computer plays itself in a random venue; it also starts after a while on the title screen. Any key or tap ends it |

## Variants and custom rules

| Variant | Rules |
|---------|-------|
| Classic Othello | 8×8, crossed start, black first, empty squares go to the winner |
| Original Reversi | The 1883 rule: the first four discs are placed freely on the four centre squares; discs only are counted |
| Anti-Reversi | Misère: the fewest discs win |
| Mini 6×6 | A short, sharp game |
| Grand 10×10 | A long strategic game |
| Octagon | Three squares cut from every corner; new corners appear |
| Black Holes | Two point-symmetric blocked squares break lines |
| Blitz | Classic, but each player has two minutes; running out of time loses |

**Custom rules** (Quick match → Custom rules) can change each part:
board size 6, 8, 10 or 12; opening crossed, parallel, free or random; square
or octagon shape; 0, 1, 2 or 4 black holes; most or fewest discs win;
scoring with or without empty squares; a clock of 1–10 minutes; and who
moves first.

## The campaign

| Levels | Venue | Champion |
|--------|-------|----------|
| 1–5 | The Cottage Garden | |
| 6–10 | Café | Baron von Flip (10) |
| 11–15 | The Living Room | |
| 16–20 | Game Room | The Duchess (20) |
| 21–25 | Bar | |
| 26–30 | The Gentlemen's Club | Ironclad Ingrid (30) |
| 31–35 | Jazz Lounge | |
| 36–40 | The Ruthless Tower | Madame Noir, the Ruthless Queen (40) |

- Each level has its own rival, variant, room mood and music. Every third
  level you play white.
- You start with **three chips**. A lost level costs one; beating a champion
  gives one back. With no chips left, the run ends.
- A won level earns **score** and **XP**. Wider margins, corners and time left
  on a blitz clock count, and harder difficulties multiply both (up to ×3).
- **XP** raises your **experience rank**, from Novice through Strategist and
  Grandmaster up to Ruthless. XP is kept after a campaign ends; quick
  matches earn some as well.
- When the run ends (no chips, **Retire**, or level 40 won), your score is
  sent to the **top 10** for that difficulty and the overall list.
- Hints are limited per level: 5 on Super easy, Easy and Normal, 2 on Hard,
  1 on Super hard, none on Insane. Undo is only allowed up to Normal.

## Difficulty levels

| Difficulty | How the rivals play | Score |
|------------|---------------------|-------|
| Super easy | Often random, never looks ahead | ×0.5 |
| Easy | Looks one or two moves ahead, makes mistakes | ×0.75 |
| Normal | Three to five moves ahead by the end of the campaign | ×1 |
| Hard | Deep search, values corners, solves small endgames | ×1.5 |
| Super hard | Tournament strength, exact endgames from 12–14 empties | ×2 |
| Insane | Searches as deep as time allows, perfect endgames from 16 empties | ×3 |

Within each difficulty the rivals get stronger level by level, and
champions get an extra boost.

## Controls

| Action | Keys (default) | Gamepad |
|--------|----------------|---------|
| Move the cursor | Arrows, WASD | D-pad, left stick |
| Place a disc / select | Enter, Space | A |
| Hint | H | X |
| Undo | U, Backspace | LB |
| Toggle 2D / 3D | V | Y |
| Change the 3D camera | C | RB |
| Pause / back | Esc, P | B, Start |
| Help | F1, / | Select |
| Mute | M | |

With the mouse, click a square (the HUD buttons do the same as the keys).
On a touch screen, tap. Turn on **Tap twice to place** to preview first. In
menus, the arrow keys move between buttons and Enter selects. Every key can
be changed under **Settings → Controls**.

To switch between English and Swedish, press a flag in the top-right corner
of the title screen, or pick one under **Settings → General**. The choice is
saved and applies at once, including the help and the characters' lines.

## Settings

| Tab | Settings |
|-----|----------|
| General | Language (English, Svenska), your name, default difficulty, opponent banter, film sequences, tap twice to place, demo after idle |
| Display | 2D or 3D board; colour theme (Emerald, Midnight, Rosewood, Ocean, Noir, Candy, or the venue's own colours); disc skin (Classic, Pearl & onyx, Marble, Ebony & maple, Neon, Gold & silver, Ruby & sapphire); legal moves, flip preview, last-move marker, coordinates; animation speed; reduced motion |
| Sound | Music and effects volume, mute |
| Controls | Two keys per action, restore defaults |
| Data | Reset settings, erase XP and campaign |

Settings and progress are stored in the browser (`localStorage`); the top 10
is stored on the server.

## Phones, tablets and TVs

The layout adapts to the screen. In portrait the opponent sits above the
board and the toolbar wraps onto two rows. In landscape the opponent sits
beside the board (2D) or behind it (3D). All text and buttons scale with
the screen, from a small phone up to a 4K TV, where a gamepad or a TV
remote's arrow keys work in every menu. On phones you can add the game to
the home screen; it then opens full screen.

## Playing in the arcade launcher

Inside [the arcade launcher](https://github.com/rom/arcadelauncher) the game
starts straight on the title screen. **Hold Esc** (or Select + Start on a
gamepad) to go back to the arcade, or choose **Exit to arcade** on the title
screen or in the pause menu. Your campaign scores appear in the arcade's
hall of fame.

## Server options players notice

The person running the server can change the defaults that new players
get. Players can still change any of them in Settings.

```bash
bin/reversi -default-language sv -default-view 2d -default-difficulty hard -default-theme midnight -default-disc-skin marble
```

All options are listed in [INSTALL.md](INSTALL.md#all-options).
