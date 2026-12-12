# Gas or Trash Live Control

The control room for Jovaun Jemison’s live music-review show. It stays off the public pages. After this is on `main`, open:

[https://contactmrjemison-dotcom.github.io/gas-or-trash/live/](https://contactmrjemison-dotcom.github.io/gas-or-trash/live/)

Run it in Chrome on the show laptop. The same page works on a phone. Add it to the home screen if you want an app icon. The install covers `/live/` only.

## How to run a show

1. Open the live page on the laptop. Tap **TAP TO ARM AUDIO** once so Chrome will play sound.
2. **Cam** → Start camera and Start mic. Pick the devices. Mirror is only for a selfie preview.
3. **Library** → Choose folder. On the show PC that folder is `C:\Users\new\Music\GasOrTrash`. Chrome remembers it. Next time, hit **Allow folder again** if the browser asks.
4. Cut a scene (or press its key), play a song, and hit **GAS** or **TRASH**.
5. Click **Program** so a second window opens, or point OBS at the program page. The program window has no buttons. Songs, pads, and stingers play in the room. The microphone goes to the program mix only, unless **Monitor mic in speakers** is on.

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

Mic presets: clean, demon, chipmunk, robot, radio, echo, stadium, tune, distort, plus a noise gate. Pick the microphone on the **Mic** tab (the Focusrite, if that is what is plugged in). **Voice processing** is off, so echo cancel, noise suppression, and auto gain stay off for a music-grade vocal. Turn it on only for a laptop mic.

**Monitor mic in speakers** is off. The processed voice goes into the program mix and does not play out of the room speakers. Turn it on only with headphones, or the mic will howl.

**Hear songs and sound effects in speakers** stays on. Songs, pads, and GAS/TRASH play in the room and in the program mix together with the voice. The Sound tab meters show Mic, Music, SFX, and Program. Where Chrome allows it, **Speakers** picks the local output device.

## Phone camera

**Cam → Create phone link.** Scan the code or type it on the phone at `/live/cam/`. The phone can be the whole show (open `/live/` on the phone) or just the camera for the laptop. The link uses PeerJS’s public broker, so the phone needs a network. A locked-down guest Wi-Fi can block it.

## Scenes

Full cam, song card, split, picture-in-picture, verdict, countdown, be right back, ending, artist spotlight, crowd meter, lower third, and trunk. Transitions are a gold flash. The countdown starts when you cut to that scene.

## Audio setup with OBS and a Focusrite

1. Plug the Focusrite into the show PC and pick it as **Microphone** on the Mic tab. Leave **Voice processing** off. Leave **Monitor mic in speakers** off so the room does not hear a live copy of his voice.
2. Arm audio, start the mic, and play a song or a pad. He should hear the music and the sound effects from this PC. He should not hear his own voice from the speakers. The Program meter should move when he talks, when a song plays, and when a pad or GAS/TRASH stinger fires.
3. In OBS, add a **Browser Source**. Width 1920, height 1080. Check **Control audio via OBS** so OBS takes that audio and it does not also blast the room speakers. Shut the source off when it is not visible: off. Custom CSS: empty.

Desktop app (this is the one that reaches OBS on the same PC, including with no internet):

`http://127.0.0.1:47831/live/?output=1&nosw=1`

Leave the Live Control window open behind OBS. The Sound tab shows the program address, including the port if 47831 was already taken.

Website or installed Chrome app, same browser: open the control room, click **Program**, and allow the pop-up. Capture that program window, or use a Browser Source only when it can see the control room. A Browser Source inside OBS cannot see a control room that is open in Chrome on github.io, because those are two different browsers. Use the desktop address above for that setup.

`https://contactmrjemison-dotcom.github.io/gas-or-trash/live/?output=1`

If the program page cannot find the control room, it says so and shows **Open control room** instead of waiting with a blank screen. Open the control room first, then the program page.

Songs, pads, stingers, screen-share audio, and the processed mic are in the program mix. A YouTube embed plays its own audio in the program window (browsers will not hand a YouTube frame to the mixer). A direct video file URL does go through the mixer.

## Install on this PC

Two ways. Either one keeps working after the browser is closed. The show files in `C:\Users\new\Music\GasOrTrash` stay on the PC. They are not part of the app download.

### Chrome app (installed page)

The live page is its own installable app. In Chrome, open the live page and choose **Install Gas or Trash Live Control** (the install icon in the address bar, or the menu). The name is Gas or Trash Live Control. It opens in its own window.

The service worker stores the app, the pads, the stingers, and the cutout model on the first online visit. After that it opens with no network. When a new version is published, the app shows **A new version of Live Control is ready** and waits for **Reload**, so a show is not swapped out from under him.

The installed window is always the control room. **Program** opens the output beside it. If a pop-up is blocked, this window stays on the controls and tells him so.

### Windows desktop app

The desktop build is a normal Windows app under `desktop/`. It does not need GitHub Pages to start, and it does not need a network once it is installed. Camera, microphone, screen share, and **Choose folder** use the same Chrome features as the website.

Download the latest Windows build from the Releases page:

[https://github.com/contactmrjemison-dotcom/gas-or-trash/releases/latest](https://github.com/contactmrjemison-dotcom/gas-or-trash/releases/latest)

- `GasOrTrash-Live-Control-Portable.exe` runs without an installer. Put it anywhere and double-click it.
- `GasOrTrash-Live-Control-Setup.exe` installs a Start menu shortcut.

Windows may warn that the app is unsigned. That is the same file built by the Windows desktop workflow. The app serves itself at `http://127.0.0.1:47831/live/` and listens only on this PC.

GitHub builds it from the **Windows desktop** workflow. The workflow attaches both exe files to the `live-desktop-v1` release.

## Offline

Static files, stingers, pads, and the bundled cutout model are stored after the first online visit. The phone link and YouTube still need a network. The desktop app already has those files on disk and opens with no network.

## Phone beside the laptop

**Cam → Create phone link.** The phone at `/live/cam/` is a second camera. Split, PiP, and Duo show it next to the laptop webcam. It does not replace that webcam. The phone retries the code if the network blips. Both sides need a network for the pairing service. A guest Wi-Fi that blocks WebRTC will still fail.

## Screen, frames, backgrounds

Share a screen, then drag the crop box or the crop sliders. Frame styles (gold, TV, fire, neon, glitch) draw on the camera tiles and the screen tile. Backgrounds are the built-in plates or a picture or looping video you supply. **Pulse the background with the music** is on by default. The app does not ship background videos.

Transitions on the Show tab: flash, wipe, zoom, glitch, and stinger. Light leak sits with the other effects.

## Phone as the control room

Open `/live/` on the phone. That is the same control room: camera, mic, pads, GAS, TRASH, and scenes. Add it to the home screen. The layout stacks and the buttons stay large enough to tap. Folder memory is a desktop Chrome feature. On a phone, use **Add files**.

## Go live

The **Live** tab stores YouTube, Facebook, and custom RTMP addresses in this browser only.

- **Windows app:** Go live pushes all of the filled-in destinations at once through ffmpeg (RTMP and RTMPS). Export in **Edit** writes an MP4. Magic audio on that export is a high-pass, EQ, compression, and loudness normalize.
- **Website and phone:** a browser cannot open a raw RTMP socket. Paste a WHIP URL if YouTube (or another host) gives you one. That is a single WebRTC ingest. To put a phone picture on YouTube and Facebook together, pair the phone to the Windows app and go live there.

## Record, edit, thumbnail

**Record program** saves the program mix on this device. Leave **Also keep mic, music, and SFX tracks** on to store those separately. **Edit** trims, splits at the playhead, and plays a cut with a fade, wipe, or glitch between pieces. Grade sliders and Warm / Bleach / Noir / Neon sit on the preview. **Vertical clip** center-crops 9:16. **Thumbnail** grabs the program frame, adds a title and a GAS or TRASH sticker, and saves a 1280×720 PNG.

The browser download of an edit is WebM. MP4, including magic audio, is the Windows app.

## Screen share

Share screen opens a picker of every screen and window in the Windows app, with a thumbnail. Include system audio puts that sound in the program mix only. **Monitor shared audio in speakers** is off, so the capture is not played back into the room and looped into the mix again. Right-click a stream key to paste, or use the Paste button. Ctrl+V works from the Edit menu.

Recordings land in `Desktop\Gas or Trash Recordings` as MP4, with mic, music, and SFX beside them when that box is on. Stop shows the path and **Open folder**. Change the folder on the Live tab. The editor can open those saved files.

When a song plays, the program shows cover art when the file or the artist folder has it, plus the artist and title across the bottom. Card seconds `0` keeps it up for the whole song.

## Limits

- The announcer is a processed neural voice, not a booth recording.
- GUN, RELOAD, BOO, BASS DROP, SCRATCH, CRICKETS, DRUM ROLL, RIMSHOT, WHOOSH, BUZZER, FLUSH, and TRASH CAN are original foley. Replace any pad by dropping a file on it.
- The program window is a local WebRTC feed of the preview, so OBS is a frame or two behind the laptop preview. Full and Float are the same canvas with no extra encode.
- Folder memory uses the File System Access API in Chrome. Phones get **Add files** and **Add a folder of files** instead.
