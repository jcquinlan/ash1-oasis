// What the radio on top of the fridge plays, made to sound like a small speaker
// in a kitchen: no bass, not much treble, a little of the room coming back.
// Nothing here is fetched or started until the radio is first switched on.
//
// The music is every file in ./music. See CREDITS.md there for where it is from.

const TRACKS = Object.values(import.meta.glob('./music/*.{mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' }))
const LOUDEST = 0.2                           // quiet, as from across a room

export const hasMusic = TRACKS.length > 0

let made = null
function make() {
  const audio = new AudioContext(), player = new Audio()
  player.preload = 'auto'
  let playing = Math.floor(Math.random() * TRACKS.length)
  const cue = () => { player.src = TRACKS[playing % TRACKS.length] }
  player.addEventListener('ended', () => { playing++; cue(); player.play() })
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
  const room = audio.createConvolver(), echo = audio.createBuffer(2, audio.sampleRate * 0.45, audio.sampleRate)
  for (let side = 0; side < 2; side++) {
    const data = echo.getChannelData(side)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  }
  room.buffer = echo
  const wet = audio.createGain(), volume = audio.createGain(), scope = audio.createAnalyser()
  wet.gain.value = 0.3
  volume.gain.value = 0
  scope.fftSize = 256

  audio.createMediaElementSource(player).connect(low).connect(honk).connect(high).connect(drive)
  drive.connect(scope)
  drive.connect(volume)
  drive.connect(room).connect(wet).connect(volume)
  volume.connect(audio.destination)
  return { audio, player, volume, scope }
}

// Switches the music on or off. Call it from a click, or the browser will refuse.
export function play(on) {
  if (!hasMusic) return
  made ??= make()
  const { audio, player, volume } = made
  if (on) {
    audio.resume()
    player.play().catch(error => console.error('The radio could not play.', error))
  } else player.pause()
  volume.gain.setTargetAtTime(on ? LOUDEST : 0, audio.currentTime, 0.08)
}
// How near the listener is, 0 for the far end of the kitchen and 1 for right beside it.
export function near(by) {
  if (made && !made.player.paused) made.volume.gain.setTargetAtTime(LOUDEST * (0.4 + 0.6 * by), made.audio.currentTime, 0.3)
}
// Fills `into` with the sound going out now. Returns whether there is any.
export function hear(into) {
  if (!made || made.player.paused) return false
  made.scope.getByteTimeDomainData(into)
  return true
}
