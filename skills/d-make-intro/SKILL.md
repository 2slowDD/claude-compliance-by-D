---
name: d-make-intro
description: Use when asked for a short narrated video that explains or introduces a project, its architecture, or how a feature works - an explainer, intro, teaser or walkthrough clip with voice-over - or when `/d-make-intro` is invoked. Also when an earlier video of this series needs new wording, a re-render, or a sibling for another project.
---

# Make an intro video

## Overview

A narrated MP4 of about 15 to 18 seconds (the tool accepts 14 to 18.5): one map of the system, and a camera that follows one thing through it. Every video belongs to one series, so voice, speed, loudness, colours, fonts, camera feel and file format are fixed in `scripts/`. You write two files: the words and the scene.

`example/` is the approved reference video. Before you design anything, look at `example/look.jpg`, then read `example/scene.js` and the function list at the top of `scripts/kit.js`.

**Not for:** screen recordings, tutorials over a minute, music or advertising clips.

## Fixed and yours

| Fixed (in the scripts, same for every project) | Yours (per project) |
|---|---|
| Voice `af_heart`, speed 1.12, made on this machine | `script.json`: title, output path, five spoken lines |
| 1080p, 60 fps, −16 LUFS, no music, subtitles as a switchable track | `scene.js`: the map, the travelling thing, the camera stops |
| Navy map, Inter and JetBrains Mono, drawn with the kit's functions and `K.C` colours | names, labels, the closing lockup |

A project with its own brand colours still gets this look; its name goes in the lockup. `brand: 'Dr. Speed'` (with the cross) is for Dr. Speed products only; other projects leave `brand` out.

## Every video is public

Write for strangers, competitors and attackers: they will see every frame.

**Names come from public pages.** Everything on screen, in the narration, in `title` and in the file name uses names that anyone can already read: on the store listing, the product page, in public docs or a public repository. Code confirms that a step is true; it does not supply the name. A part without a public name is called by what it does: "Scan worker", "online service", "the rules".

**These stay out. The tool cannot recognise most of them, you can:**
- private repositories, internal project names, unreleased products and features
- table, class, function, setting and URL-switch names; hosting, database, queue or library, unless a public page of the project says so
- customers and their sites, people, prices or volumes that are not published
- how a protection works or could be got round, limits, known weaknesses
- real data and screenshots: everything shown is made up

**Not sure, or nothing about the project is public yet:** ask the user which names may appear before you write the script. Nobody to ask: use roles only, and say so when handing over.

**`public` in `script.json`** gives the reason for every name that looks like code or a host:

```json
"public": {
  "wpservice.pro": "https://wpservice.pro/our-products/ai-assets-scanner/",
  "slider.js": "example",
  "one-click": "word"
}
```

A page is opened without a login and must contain the name; `example` = made up for the video; `word` = an ordinary hyphenated word. Marking a real name as `example` is a leak.

The tool also blocks e-mail addresses, keys, local paths, internal addresses, and every name on this computer's private list: the user's private repositories (asked from GitHub through `gh`) plus `~/.cache/d-make-intro/private-terms.txt`, one name per line. Names the user calls private go into that file. Only the user can release one: after their yes, add it there as `!name`. Keep the list out of repositories, commit messages, web searches and chat with others.

**A clean check is not permission.** It knows patterns and lists, not that "Falcon" is a codename. `INTRO stills` prints every text in the video as `on screen:`; read it item by item and ask: on which public page could a stranger read this?

## Steps

`INTRO` = `python <this skill>/scripts/intro.py`. First use on a machine: `INTRO setup`.

1. **Facts.** Open the project's public pages first and list the names they use. Then read its README and architecture notes and confirm in the code every step the narration will name. Keep a list of what you leave out, and why.
2. **Folder.** `<name>-source/` beside the video's final place (default: the folder the session started in), with `script.json` (`"out": "../<name>.mp4"`; `title` is the file's own title, viewers see the lockup's `tagline`) and `scene.js`. Name the video `<public product name>-<topic>`, e.g. `shop-sync-how-it-works`: upload sites show the file name, and a repository or folder name in it is a leak.
3. **Words.** Five lines, 42 to 50 words: where it starts → the first hand-off → the core work → the check or decision → the result. Present tense, active, one action per clause. Spell for the ear in `say` and for the eye in `show` (`"say": "W P Service", "show": "wpservice.pro"`). `INTRO voice DIR` prints every word with its time, the length, and words it heard differently. Too long means fewer or shorter words.
   Only when the user names another length: `"target": <seconds>` in `script.json`.
4. **Scene.** Write `scene.js` to the contract below. `INTRO stills DIR`, then **look at `work/sheet.jpg`**: it holds the key moments and every camera move. For a closer look at one beat, name the seconds: `INTRO stills DIR 3.4 3.6 3.8`. Repeat until every still reads well, no warning is left that you cannot explain, and nothing is reported as private or not cleared. The warnings cover text and the ticket only; cut shapes and labels hidden for a moment are yours to spot.
5. **Render.** `INTRO render DIR` draws, encodes and checks the finished file (length, format, loudness, speech). It refuses while anything private or uncleared is in it. **Look at `work/final-sheet.jpg`**, then delete `work/`; the two source files stay, so wording can change later.
6. **Hand over** as described below.

## The scene contract

- **The map comes first.** Lay out the closing frame (1920 × 1080): three to five `K.panel` parts (a surrounding `K.site` and browser windows come on top), title = its public name or its role, line below = what it is in plain words ("online service"). Keep about 520 × 160 free for the lockup. Close-ups are boxes on that map.
- **One travelling thing** (`K.ticket`, `K.pill`) moves along the wires and changes state at each stop. The camera follows it.
- **At most five camera positions.** The first frame is already the first stop. The last position is `{ all: true }`, starts with the last line, and stands still for the final second with every wire labelled and the lockup in.
- **Beats hang on words:** `cue(3, 'blocks')`, `line(5).start`, plus or minus a fraction. No typed clock times.
- **The picture shows it happening; text only names it.** Labels of one to four words. The spoken sentence is in the subtitle track, not on screen.
- **Colour has one meaning:** green = travelling or passed, blue = in use, amber = in question, red = broken, grey = checked and does not apply.
- **The core stop shows one real decision** on example data: something is tested, something fails, something is kept. Example names are made up and neutral (`/shop`, `slider.js`); any number shown is true for the product and published.

## Handing over

Link the MP4 and give its length. Then a table (time, narration, on screen), **the names shown and the public page of each, and what you kept out because it is not public**, which steps you confirmed in code, what the video simplifies, and that the voice is computer-generated and nobody has listened to it yet. Publishing or uploading it is the user's decision; a title or description you write for the upload follows the same rules.

A video rendered before this check existed: run `INTRO stills` on its source folder before anyone uploads it.

## When something goes wrong

| Sign | Do |
|---|---|
| "too long: cut about N words" | cut words; the speed stays |
| a name is heard as something else | respell it in `say`; same-sounding spellings (cues / queues) are fine |
| "cut off by the frame edge" | change that shot's `box` or `pad`, or fade the label for that shot (`far` in the example) |
| "overlap", or "the ticket is out of the frame" | move the path or the shot; acceptable only under half a second (the reference does it for 0.3 s as the token passes the plugin) |
| "the scene never finished drawing" | endless loop, or a function that calls itself |
| "looks like a name from code or a host" | say what the part does instead; an entry in `public` only if it is public, made up or a plain word |
| "is a private repository", "on the user's private list" | say what the part does; there is no entry that clears it |
| "cannot tell which names are private" | `gh auth login`, or ask the user for the names and write them to the file it prints |
| `cue: "x" is not in line n` | use the word as written in `say` |
