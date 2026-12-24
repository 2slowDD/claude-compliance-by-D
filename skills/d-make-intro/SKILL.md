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

## Steps

`INTRO` = `python <this skill>/scripts/intro.py`. First use on a machine: `INTRO setup`.

1. **Facts.** Read the project's README and architecture notes, then confirm in the code every step the narration will name. Keep a list of what you leave out.
2. **Folder.** `<name>-source/` beside the video's final place (default: the folder the session started in), with `script.json` (`"out": "../<name>.mp4"`; `title` is the file's own title, viewers see the lockup's `tagline`) and `scene.js`. Name the video `<project>-<topic>`, e.g. `shop-sync-architecture`.
3. **Words.** Five lines, 42 to 50 words: where it starts → the first hand-off → the core work → the check or decision → the result. Present tense, active, one action per clause. Spell for the ear in `say` and for the eye in `show` (`"say": "W P Service", "show": "wpservice.pro"`). `INTRO voice DIR` prints every word with its time, the length, and words it heard differently. Too long means fewer or shorter words.
   Only when the user names another length: `"target": <seconds>` in `script.json`.
4. **Scene.** Write `scene.js` to the contract below. `INTRO stills DIR`, then **look at `work/sheet.jpg`**: it holds the key moments and every camera move. For a closer look at one beat, name the seconds: `INTRO stills DIR 3.4 3.6 3.8`. Repeat until every still reads well and no warning is left that you cannot explain. The warnings cover text and the ticket only; cut shapes and labels hidden for a moment are yours to spot.
5. **Render.** `INTRO render DIR` draws, encodes and checks the finished file (length, format, loudness, speech). **Look at `work/final-sheet.jpg`**, then delete `work/`; the two source files stay, so wording can change later.
6. **Hand over** as described below.

## The scene contract

- **The map comes first.** Lay out the closing frame (1920 × 1080): three to five `K.panel` parts (a surrounding `K.site` and browser windows come on top), title = the name people know, line below = its name in the code or its role. Keep about 520 × 160 free for the lockup. Close-ups are boxes on that map.
- **One travelling thing** (`K.ticket`, `K.pill`) moves along the wires and changes state at each stop. The camera follows it.
- **At most five camera positions.** The first frame is already the first stop. The last position is `{ all: true }`, starts with the last line, and stands still for the final second with every wire labelled and the lockup in.
- **Beats hang on words:** `cue(3, 'blocks')`, `line(5).start`, plus or minus a fraction. No typed clock times.
- **The picture shows it happening; text only names it.** Labels of one to four words. The spoken sentence is in the subtitle track, not on screen.
- **Colour has one meaning:** green = travelling or passed, blue = in use, amber = in question, red = broken, grey = checked and does not apply.
- **The core stop shows one real decision** on example data: something is tested, something fails, something is kept. Example names are neutral (`/shop`, `slider.js`); any number shown is true for the product.

## Handing over

Link the MP4 and give its length. Then a table (time, narration, on screen), which steps you confirmed in code, what the video simplifies or leaves out, and that the voice is computer-generated and nobody has listened to it yet. Publishing or uploading it is the user's decision.

## When something goes wrong

| Sign | Do |
|---|---|
| "too long: cut about N words" | cut words; the speed stays |
| a name is heard as something else | respell it in `say`; same-sounding spellings (cues / queues) are fine |
| "cut off by the frame edge" | change that shot's `box` or `pad`, or fade the label for that shot (`far` in the example) |
| "overlap", or "the ticket is out of the frame" | move the path or the shot; acceptable only under half a second (the reference does it for 0.3 s as the token passes the plugin) |
| "the scene never finished drawing" | endless loop, or a function that calls itself |
| `cue: "x" is not in line n` | use the word as written in `say` |
