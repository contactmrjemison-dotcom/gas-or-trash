# Audio and code credits

Commercial use is allowed for every file shipped in `live/audio/`. Nothing here is a submitted song or an artist tag. Those stay on the show computer.

## Announcer stingers

Spoken lines were synthesized with [edge-tts](https://github.com/rany2/edge-tts) (Microsoft neural voices), then pitched down, equalized, compressed, and given a short echo. They are layered with the effects below.

| File | Voice | Line |
| --- | --- | --- |
| `audio/stingers/gas-1.mp3` | en-US-GuyNeural | GAS! |
| `audio/stingers/gas-2.mp3` | en-US-ChristopherNeural | That's GAS! |
| `audio/stingers/gas-3.mp3` | en-US-RogerNeural | It's GAS! |
| `audio/stingers/trash-1.mp3` | en-US-GuyNeural | TRASH! |
| `audio/stingers/trash-2.mp3` | en-US-ChristopherNeural | That's TRASH! |
| `audio/stingers/trash-3.mp3` | en-US-EricNeural | Straight TRASH! |
| `audio/sfx/bruh.mp3` | en-US-GuyNeural | Bruh. |
| `audio/sfx/wow.mp3` | en-US-RogerNeural | Wow! |

The show rotates the three GAS stingers and the three TRASH stingers.

## Recordings

| Pad / use | File | Source | License |
| --- | --- | --- | --- |
| AIR HORN, and a stab inside GAS stingers | `audio/sfx/airhorn.mp3` | Leslie A200-156 air horn, recorded by HarveyHenkelmann. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Leslie_A200-156.ogg) | CC0 1.0 |
| APPLAUSE, and part of CHEER | `audio/sfx/applause.mp3` | “applause-I” by thore, PDSounds. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Applause_i.ogg) | Public domain |
| CHEER (with the applause edit) | `audio/sfx/cheer.mp3` | “ohhh ahhh” by starlite, PDSounds, mixed with the applause edit. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Ohhh_ahhh.ogg) | Public domain |
| LAUGH | `audio/sfx/laugh.mp3` | “Laughter” by ezwa, PDSounds. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Laughter.ogg) | Public domain |
| SIREN | `audio/sfx/siren.mp3` | American police siren by lezer, PDSounds. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:American_police_siren_i.ogg) | Public domain |
| BLAST, and a hit inside GAS stingers | `audio/sfx/blast.mp3` | Explosion recorded by Fg2 at the Toshogu Spring Festival, Nikko. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Explosion-LS100155.ogg) | Public domain |

Edits are trims, compression, fades, and loudness matching. The recordings themselves were not replaced.

## Original foley (CC0)

These pads were synthesized for this app and released here under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Drop your own file on a pad any time.

| Pad | File | What it is |
| --- | --- | --- |
| BASS DROP | `audio/sfx/bass.mp3` | Sub pitch drop and impact |
| BOO | `audio/sfx/boo.mp3` | Layered crowd “boo” |
| GUN | `audio/sfx/gun.mp3` | Synthesized shot foley, not a field recording |
| RELOAD | `audio/sfx/reload.mp3` | Mechanical clicks |
| SCRATCH | `audio/sfx/scratch.mp3` | Vinyl scratch |
| CRICKETS | `audio/sfx/crickets.mp3` | Night insects |
| DRUM ROLL | `audio/sfx/roll.mp3` | Snare roll and final hit |
| RIMSHOT | `audio/sfx/rim.mp3` | Stick crack |
| WHOOSH | `audio/sfx/whoosh.mp3` | Rising air |
| BUZZER | `audio/sfx/buzzer.mp3` | Game buzzer |
| FLUSH | `audio/sfx/flush.mp3` | Water flush |
| TRASH CAN | `audio/sfx/can.mp3` | Metal can hit |

CC BY-SA recordings were not used.

## Fonts

- Anton, Copyright 2010 Vernon Adams, SIL Open Font License. See `fonts/OFL-Anton.txt`.
- Bebas Neue, Copyright 2010 Ryoichi Tsunekawa, SIL Open Font License. See `fonts/OFL-BebasNeue.txt`.

## Code

- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT. `js/vendor/qrcode.js`.
- Phone camera signaling: [PeerJS](https://github.com/peers/peerjs) 1.5.4, MIT. `js/vendor/peerjs.min.js`. The public broker is `0.peerjs.com`.
