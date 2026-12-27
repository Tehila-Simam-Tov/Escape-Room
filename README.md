# The Secret Chest — The Twelve Keys to the Treasure

<div align="center">

**A cinematic, Hebrew, browser-based Bat Mitzvah escape-room experience**

![React](https://img.shields.io/badge/React-18+-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Latest-646CFF?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.188+-black?logo=threedotjs&logoColor=white)
![Language](https://img.shields.io/badge/Language-Hebrew-blue)
![Direction](https://img.shields.io/badge/Layout-RTL-orange)
![License](https://img.shields.io/badge/License-Project%20Content-blueviolet)

[Features](#features) · [Game Experience](#game-experience) · [The Twelve Keys](#the-twelve-keys) · [Getting Started](#getting-started) · [Project Structure](#project-structure) · [Customization](#customization) · [Audio and Narration](#audio-and-narration) · [Media and Licensing](#media-and-licensing)

</div>

---

## Overview

**The Secret Chest** is an immersive digital escape room created for a Bat Mitzvah celebration. Players enter a cinematic world hidden in the Judean Desert, search for twelve keys, solve twelve meaningful challenges, collect the letters revealed by each key, and unlock a chest containing an ancient message.

The final password is:

```text
Love Is a Treasure
האהבה היא אוצר
```

The twelve letters revealed by the twelve locks, in order, are ה א ה ב ה ה י א א ו צ ר. On the final screen they are arranged (by tapping or dragging) into the sentence above.

The project combines React, Vite, Three.js, original CSS 3D artwork, Web Audio synthesis, pre-recorded Hebrew narration, responsive interaction, image-based puzzles, biblical content, character education, and persistent browser storage into one polished, completely client-side experience.

No account, backend, database, or API key is required.

---

## Features

- Cinematic opening sequence with a full-screen desert presentation
- Warm, tactile visual design inspired by parchment, stone, brass, oak, gold, and desert light
- Twelve progressively unlocked educational investigation rooms
- Fifteen puzzle types, including visual riddles, matching, crosswords, rapid-response games, audio challenges, and multiple-choice questions
- Hebrew RTL interface with keyboard support and mobile-first responsiveness
- Pre-recorded Hebrew narration with a natural browser voice as fallback
- Synchronized background music and sound effects
- Full-screen, narration, music, and effects controls
- Persistent player names, team names, progress, answers, collected letters, and room positions
- The chest found in the desert with twelve clickable padlocks, and a full-screen film for its opening
- Local progress reset and replay support
- Reduced-motion support
- Graceful fallback when local storage is unavailable
- Locally packaged images and media for reliable in-event use

---

## Game Experience

The experience begins on the entrance screen, where the story of the chest is introduced and a team name can be entered.

The main investigation board presents the chest at the center of the scene. Eleven of the twelve locks begin closed, and hovering over a lock reveals the name of its challenge. Players enter one room at a time and work through short stories, questions, puzzles, and reflection moments.

Each completed challenge reveals a brass letter plate and adds one letter to the central wooden letter board. The locks open in a fixed sequence, but completed rooms can be revisited at any time.

When all twelve rooms are complete, the player enters the collected password into the final screen. The chest opens, the secret scroll is revealed, and the treasure of the experience becomes clear: kindness, respect, humility, courage, and a good heart.

### Personalization

Players can enter or change a team name:

- From the room introduction
- From the room title
- From the investigation journal

The name is stored per room and is also shown during the lock-opening celebration.

### Persistence and Replay

Progress is saved in the browser with `localStorage`, including:

- Collected letters
- Completed locks
- Team names
- Current room position
- Reusable game state

The chest board includes a reset option that clears the saved game and allows the players to begin again.

If browser storage is unavailable or blocked, the interface displays a clear notice and the game continues in memory without permanent saving.

---

### The Ending

1. **The film** (`img/finale/finale.mp4`, cut by `scripts/make-finale.py`) ends with the scroll rising out of the chest and the heart of light.
2. **The letter** is written by hand on the open parchment in the picture itself (`img/finale/parchment.webp`). Its text is `LETTER` in `src/world/finale-grand/ChestFinaleGrand.jsx`.
3. **The closing song** starts from the button "לשיר הסיום" (`public/ending/song.mp3`), over films of the whole journey (`ClosingSong.jsx`).
4. **The closing logo** (`public/ending/logo.html`) opens by itself when the song has ended.

To replace the song or the logo, replace the file in `public/ending/` under the same name. `src/world/finale-grand/song-light.js` holds the loudness of this song; the light follows it.
Any stage can be opened directly with `?finaleStage=letter|end|song|logo` once the game is on its ending.

---

## The Twelve Keys

| Key | Investigation | Core Challenge |
|---:|---|---|
| 1 | **A Good Eye** | Zoomed object clues, hidden visual details, optical illusions, and positive description |
| 2 | **Sensitivity to Others** | Reading emotional cues and asking thoughtful questions without guessing or exposing a personal story |
| 3 | **A Cheerful Face** | Recognizing facial expressions as clues without assuming someone's identity or feelings |
| 4 | **Zarizut — Alacrity** | Collecting fifteen keys before time expires, followed by a rapid chest-collecting round |
| 5 | **Guarding One's Speech** | Identifying constructive and harmful words, pausing before sending, and rewriting messages respectfully |
| 6 | **Awareness of Heaven** | Matching books, sages, titles, Torah values, and Jewish sources |
| 7 | **Acts of Lovingkindness** | Matching nineteen biblical stories of kindness to their characters and sources |
| 8 | **Generosity** | Solving crossword riddles whose initial letters reveal **Tamar Bat Mitzvah** |
| 9 | **Contentment** | Solving ten “what do these words have in common?” questions |
| 10 | **Respect for People** | Identifying one person in a trio of childhood photographs and discovering the real names |
| 11 | **Derech Eretz** | Making courteous choices in visually presented everyday situations |
| 12 | **A Good Heart** | Biblical and ethical quiz covering Torah, Psalms, Esther, Ruth, and Pirkei Avot |

---

## Gameplay Design

### Room Introductions

Every room begins with a narrative entrance and a spoken introduction. The activity becomes available when narration finishes or when the player selects **Next**. Some rooms include additional short introductions before a new mini-game begins.

### Lock-Opening Moments

Each lock opens through a distinct event rather than a generic success screen:

- sealing an investigation journal
- stopping a set of wheels
- opening a hidden book
- completing a matching table
- finding the final clue

A letter is then transferred from the lock plate to the central letter board.

### Visual Material System

The rooms use distinct physical materials to give every challenge a recognizable identity:

- journal paper
- transcription documents
- archive cards
- stone tablets
- brass plates
- illuminated books
- parchment
- wooden boards

The calm interface is defined in `src/calm.css`, while the complete world layout, materials, room entrances, and opening states are defined in `src/world.css`.

---

## Interactive Room Highlights

### Lock 1 — Hidden Vision Laboratory

- Twenty close-up object photographs
- Magnifier interactions
- Incorrect guesses reveal broader context as a hint
- Correct answers reveal the complete object
- Ten visual illusions
- Step-by-step reveals for ambiguous images

### Lock 2 — Gallery of Sensitivity

- Twenty illustrated emotional portrait prompts
- Careful listening and reflection challenges
- Emphasis on curiosity without assumption

### Lock 5 — Hall of Speech

The hall contains two complete activities:

1. **Who Wishes Mazel Tov?** — Ten audio recordings; identify whether the speaker is a father, mother, or sister.
2. **The Reversed Song** — Songs play backward. After a correct guess, the corresponding audio clip plays normally.

### Lock 6 — Hall of Jewish Scholars

- Ten real photographs of Jewish sages
- Ten golden initials puzzles
- Ten interactive 3D book covers
- Source and identity matching

### Lock 10 — Who Is the Trio?

Each question presents three images and asks the player to identify the matching person or group. Placeholder trio assets are stored in `public/rooms/trios/` and can be replaced with real, approved photographs.

### Lock 11 — Hall of Right Conduct

Ten everyday situations present a rule, explanation, and source. Any source that has not yet been verified is intentionally left blank.

---

## Live-Themed Scenes

Themed stages replace static archive cards with scenes that respond to each answer. The implementation is centered in `src/rooms/ThemedStage.jsx`.

| Lock | Scene | Response |
|---:|---|---|
| 3 | Smiling sun over a spring | Correct answers create light; mistakes disturb the water |
| 5 | Reel-to-reel recorder and sound waves | Mistakes create red noise; correct answers produce calm gold waves |
| 7 | Tied scroll chest | Every correct match opens another scroll |
| 9 | Balanced scales | The treasure and key respond to the player's contentment answer |
| 10 | Portrait recesses | Each correct answer illuminates a frame |
| 12 | Night sky | Each correct answer creates a star; the final answer forms a complete heart |

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- npm
- A modern browser

### Install

```bash
npm install
```

### Start the Development Server

```bash
npm run dev
```

Vite will print the local development URL in the terminal, usually:

```text
http://localhost:5173/
```

### Create a Production Build

```bash
npm run build
```

The optimized static site is written to `dist/`.

### Preview the Production Build

```bash
npm run preview
```

### Complete Verification Workflow

```bash
npm install
npm run build
npm run preview
```

---

## Project Structure

```text
Bat_Misva/
├── index.html                 # HTML entry point and RTL page metadata
├── package.json               # Scripts and dependencies
├── public/
│   ├── narration/             # Pre-recorded Hebrew MP3 narration
│   └── rooms/
│       ├── illusions/         # Optical illusion assets
│       ├── rabbis/            # Rabbi portrait photographs
│       ├── sing/              # Forward and reversed song clips
│       ├── trios/             # Childhood trio artwork
│       ├── voices/            # Audio-guessing recordings
│       └── zoom/              # Close-up object photographs
├── scripts/
│   ├── build-narration.mjs    # Narration generation pipeline
│   ├── make-reversed-songs.py # Creates reversed song clips
│   ├── make-voices.py         # Creates demonstration voice clips
│   └── narration-texts.json   # Narration source text
└── src/
    ├── main.jsx               # Application screens and game state
    ├── audio.js               # Web Audio, music, effects, and narration
    ├── cinema.jsx             # Desert cinema scene and chest presentation
    ├── desert.js              # Desert media and credit data
    ├── world/ChestBoard.jsx  # The chest on the main board: its photograph with twelve padlock buttons
    ├── world/finale-grand/   # The ending: one film (scripts/make-finale.py), the parchment, the title
    ├── styles.css             # Core cinematic design system
    ├── calm.css               # Calm layout and interface rules
    ├── world.css              # World, materials, and room styles
    ├── upgrade.css            # Presentation enhancements
    ├── assets/fx/             # Chest, key, coin, gem, and watch artwork
    └── rooms/
        ├── content.js         # Room questions, answers, sources, and media
        ├── credits.json       # Image credit records
        ├── Face.jsx           # Face and expression interactions
        ├── RapidGame.jsx      # Timed collection activities
        ├── Crossword.jsx      # Crossword and riddle UI
        ├── ThemedStage.jsx    # Reactive themed scenes
        └── Stage.jsx          # General room stage component
```

---

## Technology Stack

| Area | Technology |
|---|---|
| UI framework | React |
| Build system | Vite |
| 3D rendering | Three.js |
| Audio synthesis | Web Audio API |
| Animations | CSS 3D and CSS transitions |
| Typography | Google Fonts: Heebo, Frank Ruhl Libre, and Amatic SC |
| Text direction | Hebrew RTL |
| Storage | Browser `localStorage` |
| Deployment | Static files generated by Vite |

---

## Customization

### Change Room Content

All room questions, answers, explanations, sources, images, and room-specific media can be edited in:

```text
src/rooms/content.js
```

This separation allows event organizers to replace a question or photograph without editing the main React application.

### Replace Zoom Images

Place up to twenty close-up images in:

```text
public/rooms/zoom/
```

Update the corresponding image references in `src/rooms/content.js`.

### Replace Voice Recordings

Replace:

```text
public/rooms/voices/voice-01.mp3
...
public/rooms/voices/voice-10.mp3
```

Then update the speaker metadata in `src/rooms/content.js`.

### Replace Trio Photographs

Replace the files in:

```text
public/rooms/trios/
```

Supported formats include JPG and SVG. Update `TRIOS` in `src/rooms/content.js` with the correct filenames and names.

### Replace Reversed Songs

Add source tracks to `sing/`, update `scripts/make-reversed-songs.py`, and run:

```bash
pip install miniaudio lameenc numpy
python scripts/make-reversed-songs.py
```

The generated clips will be written to:

```text
public/rooms/sing/
```

Add the final entries to `REVERSED` in `src/rooms/content.js`.

### Replace Rabbi Portraits

Place approved photographs in:

```text
public/rooms/rabbis/
```

Update the relevant room records and image credits.

---

## Audio and Narration

### Narration

The game uses natural, warm Hebrew narration recorded to MP3 and stored in `public/narration/`. Narration:

- Works in modern browsers and mobile devices
- Does not depend on browser voice availability
- Automatically lowers background music while playing
- Falls back to the browser's available voice for text without a recording

After changing narration text in `src/main.jsx`, regenerate narration with:

```bash
npm run narration
```

The Node build script reads the narration definitions and calls the Python narration pipeline. The Python workflow requires `edge-tts`:

```bash
pip install edge-tts
```

Only changed narration lines are generated. Obsolete recordings are removed by the script.

### Sound and Music

`src/audio.js` manages:

- desert ambience
- room-specific atmospheres
- lock-opening effects
- success and failure cues
- treasure reveal sounds
- narration ducking
- browser speech fallback

The project also exposes UI controls for:

- Music
- Sound effects
- Narration
- Full screen

---

## Accessibility and Device Support

- Full Hebrew RTL layout
- Responsive desktop and mobile presentation
- Keyboard-operable controls
- Clear visual states and result feedback
- Pre-recorded narration for consistent sound quality
- Reduced-motion mode support
- Browser speech fallback
- No login or personal account collection

For the best event experience, open the game on a modern Chrome, Edge, Safari, or Firefox browser and test it once on the exact display hardware used for the celebration.

---

## Media and Licensing

Please verify the rights and licenses for every final event photograph before public use.

### Room and Visual Credits

Rabbi portraits, close-up images, and optical-illusion assets are sourced from Wikimedia Commons or otherwise licensed image providers. Photographers and source licenses are maintained in:

```text
src/rooms/credits.json
```

The credits are presented in the game beneath the relevant room media.

### Gold Key Artwork

The gold key asset is based on **“Ancient warded lock key”** by Pethrus, with an adaptation by Adiblol. The original image is licensed under **CC BY-SA 3.0** and was recolored for the project.

- [Original Wikimedia Commons image](https://commons.wikimedia.org/wiki/File:Ancient_warded_lock_key_transparent.png)

### Desert Photography

Desert photographs under `IMG/desert/` are sourced from Wikimedia Commons. The closing and entrance screens present their associated credits.

| Subject | Creator | License |
|---|---|---|
| Judean Desert plain | Mujaddara | CC BY-SA 3.0 |
| Desert plateau | Manigal | Public Domain |
| Wadi Degania cliffs | Gilgamesh | Public Domain |
| Ein el-Gerba | Uri | CC BY-SA 3.0 |
| Ein Gedi palm grove | PikiWiki Israel | CC BY 2.5 |
| Ein Gedi stream and waterfall | Jan Helebrant | CC0 |

Additional chest, treasure, coin, gem, and watch artwork in `src/assets/fx/` is derived from the project's `IMG/` collection.

---

## Offline Behavior

The application is self-contained after its static assets are loaded. All bundled game media is packaged by Vite. Google Fonts are loaded when network access is available, with system-font fallbacks when they are not.

For an offline event, serve the production build locally with `npm run preview` or through any static web server, and confirm that all MP3, JPG, PNG, SVG, and font assets are accessible.

---

## Privacy

This application does not:

- create user accounts
- send player names to a server
- use analytics
- require API credentials
- upload puzzle answers
- store activity in a remote database

Only browser-local state is retained with `localStorage`.

---

## Troubleshooting

### The page is blank

- Confirm dependencies are installed: `npm install`
- Start Vite: `npm run dev`
- Check the browser console for JavaScript errors

### Audio does not start

- Most browsers require a player interaction before audio playback
- Select a room or press the sound control
- Verify that the MP3 files exist under `public/narration/` and `public/rooms/`

### The build fails

- Use Node.js 18 or newer
- Delete `node_modules/` and reinstall dependencies
- Run `npm run build` again

### Progress does not save

- Check whether browser storage is enabled
- Exit private browsing or confirm local storage permissions
- Use the reset option only when the celebration is ready to restart

---

## Deployment

Run:

```bash
npm run build
```

Deploy the contents of `dist/` to any static host, including GitHub Pages, Netlify, Vercel, an IIS server, or a local event laptop.

No server-side routing or environment variables are required.
