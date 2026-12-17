import { PHONE } from './device.js'
import { ps2 } from './ps2.js'
import { windowLight } from './surfaces.js'

// The same kitchen at two times of day. Light theme: early on a Tuesday, the sun
// has just reached the window and lands on the fridge in panes. Dark theme: the
// middle of the night, with the moon in that window and the stove light left on
// off to the right, which is the `spill`.
export const THEMES = {
  light: { sun: '#ffe2ba', strength: 1.04, room: '#b6aa9c', roomStrength: 0.84, spill: '#000000', shine: '#ffffff', glow: 0.3 },
  dark:  { sun: '#86b4ea', strength: 0.36, room: '#284a78', roomStrength: 0.8, spill: '#ffb25a', shine: '#6f93c4', glow: 0.3 },
}

// `blur` is how soft every shadow's edge is, in centimetres.
export const { addLights, lit } = ps2({
  sun: { from: [-62, 88, -62], at: [2, 0, 10], angle: 0.6, map: PHONE ? 2048 : 4096, blur: 0.2 },
  window: windowLight(), stove: [42, 20, 13],
  themes: THEMES,
})
