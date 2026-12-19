# What the radio plays

Three tracks by HoliznaCC0, from the album
[Winter Lofi](https://freemusicarchive.org/music/holiznacc0/winter-lofi) on Free Music Archive.
Each is released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/),
which puts it in the public domain. No credit is required. This is one anyway.

| File | Track | Source |
|---|---|---|
| `2-hour-delay.mp3` | 2 Hour Delay | https://freemusicarchive.org/music/holiznacc0/winter-lofi/2-hour-delay-1/ |
| `winter-blues.mp3` | Winter Blues | https://freemusicarchive.org/music/holiznacc0/winter-lofi/winter-blues/ |
| `first-snow.mp3` | First Snow | https://freemusicarchive.org/music/holiznacc0/winter-lofi/first-snowmp3/ |

One bossa nova by John Bartmann, from the album Chinese Valentine on Free Music Archive.
It is also released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

| File | Track | Source |
|---|---|---|
| `oriental-bossa.mp3` | Oriental Bossa | https://freemusicarchive.org/music/John_Bartmann/chinese-valentine/oriental-bossa/ |

Downloaded on 2026-12-18 as MP3s (the lofi at 320 kbps stereo, the bossa nova at 96 kbps), then made smaller for the radio,
which filters most of the sound away regardless: mono, 32 kHz, 56 kbps, evened out to the same loudness.

    ffmpeg -i in.mp3 -map 0:a -map_metadata -1 -af loudnorm=I=-16:TP=-1.5:LRA=11 -ac 1 -ar 32000 -b:a 56k out.mp3

To change the music, put any `.mp3`, `.ogg` or `.m4a` files in this folder. `radio-sound.js` plays whatever is here.
