# Gas or Trash Live Control

The control room for Jovaun Jemison’s live music-review show. It stays off the public pages. After this is on `main`, open:

[https://contactmrjemison-dotcom.github.io/gas-or-trash/live/](https://contactmrjemison-dotcom.github.io/gas-or-trash/live/)

Run it in Chrome on the show laptop. The same page works on a phone. Add it to the home screen if you want an app icon. The install covers `/live/` only.

## How to run a show

1. Open the live page on the laptop. Tap **TAP TO ARM AUDIO** once so Chrome will play sound.
2. **Cam** → Start camera and Start mic. Pick the devices. Mirror is only for a selfie preview.
3. **Library** → Choose folder. On the show PC that folder is `C:\Users\new\Music\GasOrTrash`. Chrome remembers it. Next time, hit **Allow folder again** if the browser asks.
4. Cut a scene (or press its key), play a song, and hit **GAS** or **TRASH**.
5. Click **Program** and capture that window in OBS (1920×1080, control audio on). The window has no buttons. Lowest delay on one screen: **Full** or **Float** on the preview, and capture Chrome’s audio.

Folder layout:

```
C:\Users\new\Music\GasOrTrash
  Songs\Artist Name\track.mp3
  Tags\Artist Name\drop.wav
  SFX\meme-clip.mp3
```

- `Songs` fills the searchable playlist. Play starts it. Queue lines up the next one. The artist name animates on the stage.
- `Tags` fills the **Artist tags** pads, labeled by artist.
- `SFX` fills the **My SFX** pads (meme clips and one-shots). Files sit directly in that folder.
- Drag audio onto the page to add it. Drag a file onto a built-in pad to replace that pad. Color, label, hotkey, and volume stick in this browser.

Nothing in those folders is uploaded. Do not put artist audio in this git repo.

## Keys

| Key | Action |
| --- | --- |
| 1–9, 0, -, = | Scenes. Hit 4 again to move the PiP corner. |
| G / T | GAS / TRASH. The word plays, then leaves the screen. |
| Q W E R A S D F Z X C V B Y U I H J K L | Built-in pads. Change any key in **edit**. |
| Space | Play or pause the song |
| N | Next in the queue |
| [ / ] | Add a trash or gas tick on the crowd meter |

## Picture

- **Green screen:** turn Chroma on, set the key color, or click the stage with **Pick color**. Similarity, smoothness, and spill are live.
- **AI cutout:** needs the network the first time (MediaPipe). Then you can blur behind him or put a background under the cutout.
- Backgrounds are the named plates (inferno, embers, gold, smoke, trash, night, versus, trunk, vinyl) or your own image or video.
- Effects (glitch, VHS, fire, smoke, sparks, grain, mirror, pixel, strobe, grade) stay on until you hit them again.

## Sound

GAS and TRASH each have three announcer stingers and they rotate. The built-in pads are real recordings where a free commercial recording was available, and original foley where it was not. Sources are in `CREDITS.md`.

Mic presets: clean, demon, chipmunk, robot, radio, echo, stadium, tune, distort, plus a noise gate. **Monitor mic** plays the processed voice in this window. Use headphones or it will howl. The processed mic is already in the program mix.

**Hear the mix in this window** follows the laptop speakers. When the program window connects, that box turns off so the room does not hear it twice.

## Phone camera

**Cam → Create phone link.** Scan the code or type it on the phone at `/live/cam/`. The phone can be the whole show (open `/live/` on the phone) or just the camera for the laptop. The link uses PeerJS’s public broker, so the phone needs a network. A locked-down guest Wi-Fi can block it.

## Scenes

Full cam, song card, split, picture-in-picture, verdict, countdown, be right back, ending, artist spotlight, crowd meter, lower third, and trunk. Transitions are a gold flash. The countdown starts when you cut to that scene.

## OBS

Browser source:

`https://contactmrjemison-dotcom.github.io/gas-or-trash/live/?output=1`

Open the control page first, then the program window, so they find each other. Width 1920, height 1080. Shut the source off when it is not visible: off. Custom CSS: empty.

Songs, pads, stingers, screen-share audio, and the processed mic are in that window’s audio. A YouTube embed plays its own audio in the program window (browsers will not hand a YouTube frame to the mixer). A direct video file URL does go through the mixer.

## Offline

The live page is its own installable app. Static files and the shipped stingers and pads cache after the first visit. The phone link, YouTube, and the first AI-cutout download need a network.

## Limits

- The announcer is a processed neural voice, not a booth recording.
- GUN, RELOAD, BOO, BASS DROP, SCRATCH, CRICKETS, DRUM ROLL, RIMSHOT, WHOOSH, BUZZER, FLUSH, and TRASH CAN are original foley. Replace any pad by dropping a file on it.
- The program window is a local WebRTC feed of the preview, so OBS is a frame or two behind the laptop preview. Full and Float are the same canvas with no extra encode.
- Folder memory uses the File System Access API in Chrome. Phones get **Add files** and **Add a folder of files** instead.
