// What the radio on top of the fridge sounds like: its music, made to sound like
// a small speaker in a kitchen (no bass, not much treble, a little of the room
// coming back), and the clicks of its switch and knobs.
// Nothing here is fetched or started until the radio is first touched.
//
// The radio outlives the page that started it: the site changes pages without
// reloading (ClientRouter in layouts/BaseLayout.astro), so this file runs once
// and its music carries on. Away from the fridge it is heard through a wall.
// Whenever it is switched or silenced, `window` gets a "radio" event, which is
// how the fridge and the button in the site's header keep up with each other.
//
// The music is every file in ./music. See CREDITS.md there for where it is from.

const FILES = import.meta.glob('./music/*.{mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' })
const TRACKS = Object.values(FILES)
const FIRST = 'oriental-bossa'                // the track it is tuned to until someone turns the knob
const LOUDEST = 0.3                           // with the knob all the way up. Still a radio across a room
export const VOLUME = 0.5                     // where the knob starts, 0 to 1

const WALL = { above: 420, gain: 1.2 }        // through a wall: nothing above this many Hz, and turned up a little, since so little is left

let made = null, loud = VOLUME, close = 1, muted = false, walled = false, tuned = false
let station = Math.max(0, Object.keys(FILES).findIndex(file => file.includes(FIRST)))      // which track it is tuned to. It counts on past the last
// Where things were left on an earlier visit. Whether it was playing is not kept: a page may not start playing by itself.
try {
  const kept = JSON.parse(localStorage.getItem('fridge-radio')) || {}
  if (kept.volume >= 0 && kept.volume <= 1) loud = kept.volume
  if (kept.tuned && Number.isInteger(kept.station)) { station = kept.station; tuned = true }      // only a station somebody chose
  muted = localStorage.getItem('fridge-sound') === 'off'
} catch { /* unreadable or blocked: it starts where it starts */ }
const tell = () => dispatchEvent(new Event('radio'))
// How loud the music is: the knob, bent so its low end is fine, and how near the listener is.
// From another page it is the same wherever on the fridge they were when they left.
const level = () => LOUDEST * loud ** 2 * (walled ? 0.5 : 0.14 + 0.86 * close * close)

function make() {
  const audio = new AudioContext(), player = new Audio()
  player.preload = 'auto'
  const cue = () => { if (TRACKS.length) player.src = TRACKS[((station % TRACKS.length) + TRACKS.length) % TRACKS.length] }
  player.addEventListener('ended', () => { station++; cue(); player.play() })
  cue()

  // A two-inch speaker: nothing below 450 Hz, a honk around 1.8 kHz, gone by 3.6 kHz.
  const low = audio.createBiquadFilter(), honk = audio.createBiquadFilter(), high = audio.createBiquadFilter()
  low.type = 'highpass'; low.frequency.value = 450
  honk.type = 'peaking'; honk.frequency.value = 1800; honk.Q.value = 0.9; honk.gain.value = 7
  high.type = 'lowpass'; high.frequency.value = 3600
  // Driven a little too hard, as a cheap one is.
  const drive = audio.createWaveShaper()
  drive.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.2) / Math.tanh(2.2))
  // The kitchen: a short burst of noise dying away stands in for its walls.
  const hiss = audio.createBuffer(1, audio.sampleRate * 0.45, audio.sampleRate), data = hiss.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const room = audio.createConvolver(), echo = audio.createBuffer(2, hiss.length, audio.sampleRate)
  for (let side = 0; side < 2; side++) {
    const walls = echo.getChannelData(side)
    for (let i = 0; i < walls.length; i++) walls[i] = (Math.random() * 2 - 1) * (1 - i / walls.length) ** 3
  }
  room.buffer = echo
  const wet = audio.createGain(), volume = audio.createGain(), scope = audio.createAnalyser()
  wet.gain.value = 0.3
  volume.gain.value = 0
  scope.fftSize = 256

  // The same music twice: as it is in the kitchen, and as it is from the next
  // room, where only the low end gets through the wall. One is heard at a time.
  const music = audio.createMediaElementSource(player), here = audio.createGain(), wall = audio.createGain()
  const dull1 = audio.createBiquadFilter(), dull2 = audio.createBiquadFilter()
  dull1.type = dull2.type = 'lowpass'; dull1.frequency.value = dull2.frequency.value = WALL.above
  here.gain.value = walled ? 0 : 1
  wall.gain.value = walled ? WALL.gain : 0
  music.connect(low).connect(honk).connect(high).connect(drive)
  drive.connect(scope)
  drive.connect(here)
  drive.connect(room).connect(wet).connect(here)
  here.connect(volume)
  music.connect(dull1).connect(dull2).connect(wall).connect(volume)
  // Everything goes out through here, so one switch silences the lot.
  const out = audio.createGain()
  out.gain.value = muted ? 0 : 1
  volume.connect(out).connect(audio.destination)
  // The timer is not the radio, and is heard the same whether that is on or off:
  // as from the next room, thin, with the walls in it.
  const away = audio.createGain(), thin = audio.createBiquadFilter(), dull = audio.createBiquadFilter(), walls = audio.createGain()
  thin.type = 'highpass'; thin.frequency.value = 520
  dull.type = 'lowpass'; dull.frequency.value = 3300
  walls.gain.value = 0.55
  away.connect(thin).connect(dull).connect(out)
  dull.connect(room)
  room.connect(walls).connect(out)
  return {
    audio, player, volume, scope, hiss, out, away, here, wall, speaker: low, treble: high, walls: wet,
    retune(by) { station += by; cue() },
  }
}
const radio = () => (made ??= make())

// A burst of noise through a filter, dying away: the stuff every click here is made of.
function tick({ pitch, sharp = 1, lasts, loud: gain, into, after = 0 }) {
  const { audio, hiss, out } = radio(), at = audio.currentTime + after
  const noise = audio.createBufferSource(), tone = audio.createBiquadFilter(), fade = audio.createGain()
  noise.buffer = hiss
  tone.type = 'bandpass'; tone.frequency.value = pitch; tone.Q.value = sharp
  fade.gain.setValueAtTime(gain, at)
  fade.gain.exponentialRampToValueAtTime(0.0001, at + lasts)
  noise.connect(tone).connect(fade).connect(into ?? out)
  noise.start(at, Math.random() * 0.3, lasts + 0.02)
}

// Switches the music on or off. Call it from a click, or the browser will refuse.
export function play(on) {
  const { audio, player, volume } = radio()
  audio.resume()
  if (on && TRACKS.length) player.play().catch(error => console.error('The radio could not play.', error))
  else player.pause()
  volume.gain.setTargetAtTime(on ? level() : 0, audio.currentTime, 0.08)
  tell()
}
// Whether the music is on, and whether everything is silenced.
export const playing = () => !!made && !made.player.paused
export const silenced = () => muted
// The listener has left the kitchen for another page, or come back.
export function nextRoom(gone) {
  walled = gone
  if (!made) return
  if (!made.player.paused) made.volume.gain.setTargetAtTime(level(), made.audio.currentTime, 0.15)
  made.here.gain.setTargetAtTime(gone ? 0 : 1, made.audio.currentTime, 0.15)
  made.wall.gain.setTargetAtTime(gone ? WALL.gain : 0, made.audio.currentTime, 0.15)
}
// The switch itself: a rocker going over, with the thump of the case behind it.
export function clunk(on) {
  radio().audio.resume()
  tick({ pitch: on ? 2600 : 2100, sharp: 1.2, lasts: 0.03, loud: 0.3 })
  tick({ pitch: on ? 240 : 190, sharp: 3, lasts: 0.09, loud: 0.5, after: 0.004 })
}
// A knob going over a detent. `firm` is 0 to 1, and even 1 is barely there.
export function click(firm) {
  radio().audio.resume()
  tick({ pitch: 3400, sharp: 2, lasts: 0.012, loud: 0.02 + 0.03 * firm })
}
// Silences everything here, or lets it be heard again, and keeps that between visits.
// The radio carries on playing to itself.
export function mute(to) {
  muted = to
  if (made) made.out.gain.setTargetAtTime(to ? 0 : 1, made.audio.currentTime, 0.02)
  try { localStorage.setItem('fridge-sound', to ? 'off' : 'on') } catch { /* private window: it won't be kept */ }
  tell()
}
// Where the knobs are: as left on an earlier visit, until they are turned.
export const knobs = () => ({ volume: loud, station, tuned })
// ─── The timer ──────────────────────────────────────────────────────────────
// Its escapement: tick, then tock a little lower. Quiet.
export function tock(even) {
  if (!made || made.audio.state !== 'running') return       // nothing has been touched yet, so the browser would refuse
  tick({ pitch: even ? 2300 : 1750, sharp: 5, lasts: 0.035, loud: 0.5, into: made.away })
}
// Winding it: one click of the ratchet.
export function ratchet() {
  const { audio, away } = radio()
  audio.resume()
  tick({ pitch: 1300, sharp: 2.5, lasts: 0.03, loud: 0.9, into: away })
  tick({ pitch: 3100, sharp: 3, lasts: 0.012, loud: 0.5, into: away, after: 0.012 })
}
// Time is up, gently: a soft chord played up and back down, each note a mallet
// on something wooden and warm, left to ring. Nothing to make anyone jump.
export function ring() {
  const { audio, out, away } = radio()
  audio.resume()
  const notes = [349.2, 440, 523.3, 659.3, 523.3, 440, 698.5]        // F major seventh, up, back, and one on top
  notes.forEach((pitch, n) => {
    const at = audio.currentTime + 0.05 + n * 0.36
    const tone = audio.createOscillator(), air = audio.createOscillator(), soft = audio.createBiquadFilter(), fade = audio.createGain(), high = audio.createGain()
    tone.type = 'sine'; tone.frequency.value = pitch
    air.type = 'sine'; air.frequency.value = pitch * 2        // a little of the octave, for the mallet
    high.gain.value = 0.18
    soft.type = 'lowpass'; soft.frequency.value = 1800
    fade.gain.setValueAtTime(0.0001, at)
    fade.gain.exponentialRampToValueAtTime(0.2, at + 0.018)
    fade.gain.exponentialRampToValueAtTime(0.0001, at + 2.2)
    tone.connect(fade); air.connect(high).connect(fade)
    fade.connect(soft)
    soft.connect(out)                                         // mostly as it is, warm
    soft.connect(away)                                        // and some from the next room, for the walls
    tone.start(at); air.start(at); tone.stop(at + 2.3); air.stop(at + 2.3)
  })
}
// The volume knob, 0 to 1.
export function volume(to) {
  loud = to
  if (made && !made.player.paused) made.volume.gain.setTargetAtTime(level(), made.audio.currentTime, 0.05)
}
// The tuning knob: on by that many stations, through a moment of static.
export function tune(by) {
  const { player, speaker, retune } = radio(), on = !player.paused
  retune(by)
  if (!on) return
  tick({ pitch: 1500, sharp: 0.4, lasts: 0.22, loud: 0.5, into: speaker })
  player.play().catch(error => console.error('The radio could not play.', error))
}
// How near the listener is, 0 for the far end of the kitchen and 1 for right beside it.
export function near(by) {
  close = by
  if (!made) return
  const { audio, player, volume, treble, walls } = made
  if (!player.paused) volume.gain.setTargetAtTime(level(), audio.currentTime, 0.3)
  // From further off the top goes first, and more of what arrives has come off the walls.
  treble.frequency.setTargetAtTime(900 + 2700 * by, audio.currentTime, 0.3)
  walls.gain.setTargetAtTime(0.3 + 0.9 * (1 - by), audio.currentTime, 0.3)
}
// Fills `into` with the sound going out now. Returns whether there is any.
export function hear(into) {
  if (!made || made.player.paused) return false
  made.scope.getByteTimeDomainData(into)
  return true
}
