// Where everything starts on the fridge. Centimetres: x runs right, r is
// degrees, and `letters` is how big every letter magnet is. z runs down, and the gap between the two doors
// is z = 0. Places on the freezer are given from the middle of its door,
// because how tall it is depends on the window.

const NAME = [
  { char: 'j', color: '#c8452f', r: -5 },
  { char: 'a', color: '#e0a526', r: 4 },
  { char: 'm', color: '#3f7a4c', r: -2 },
  { char: 'e', color: '#2f6fa8', r: 5 },
  { char: 's', color: '#d0603a', r: -6 },
  { char: 'c', color: '#e0a526', r: 3 },
  { char: 'q', color: '#3f7a4c', r: -3 },
]
const COLORS = ['#c8452f', '#e0a526', '#3f7a4c', '#2f6fa8', '#d0603a', '#8a5a9e']
const SPARE = 'bdghiklort'
const WORDS = ['tinker', 'with', 'tiny', 'weird', 'software', 'and', 'the', 'slow', 'moon', 'is', 'a', 'garden', 'we', 'dream', 'of', 'soft', 'machines', 'my', 'coffee', 'sings']

// Everything on the door that is not a photo. Ids must stay the same between
// visits, because saved arrangements use them.
export const THINGS = [
  ...NAME.map((l, n) => ({ id: `name-${n}`, kind: 'letter', ...l })),
  ...[...SPARE].map((char, n) => ({ id: `spare-${n}`, kind: 'letter', char, color: COLORS[(n * 5 + 1) % 6] })),
  ...WORDS.map((text, n) => ({ id: `word-${n}`, kind: 'word', text })),
  { id: 'timer', kind: 'timer' },
  { id: 'eye-0', kind: 'googlyEye', r: 1.35 }, { id: 'eye-1', kind: 'googlyEye', r: 1.2 },
  { id: 'eye-2', kind: 'googlyEye', r: 0.75 }, { id: 'eye-3', kind: 'googlyEye', r: 0.75 },
]

// Lays things out in rows inside a patch of door, a bit untidily.
function scatter(prefix, count, { x, z, columns, dx, dz, tilt }) {
  return Object.fromEntries(Array.from({ length: count }, (_, n) => {
    const c = n % columns, row = Math.floor(n / columns), j = Math.sin(n * 12.9 + prefix.length) , k = Math.sin(n * 7.7 + 2)
    return [`${prefix}-${n}`, { x: x + c * dx + j * dx * 0.14, z: z + row * dz + k * dz * 0.16, r: k * tilt + j * tilt * 0.5 }]
  }))
}
const split = (prefix, from, places) => Object.fromEntries(Object.values(places).map((p, n) => [`${prefix}-${from + n}`, p]))

// `across` is how many centimetres of kitchen the window is wide, `margin` the
// strip of room either side, and `fridge` the height of the lower door. The
// freezer door takes up the window, or is `freezer` tall where that is given.
// `attic` is how far the page scrolls up past that, to what is on top of the
// fridge, and `onTop` where across the fridge those things are, as fractions of its width.
export const LAYOUTS = {
  wide: {
    across: 56, margin: 1.7, above: 1.7, attic: 17, fridge: 40, sideHandles: true,
    onTop: { radio: 0.2, mug: 0.36 },
    name: { z: -8.6 }, letters: 0.63, text: -3.1,
    freezer: {
      // The words flank the name, clear of the line of text under it.
      ...split('word', 0, scatter('l', 12, { x: -23.4, z: -12.6, columns: 3, dx: 4.9, dz: 2.5, tilt: 7 })),
      ...split('word', 12, scatter('r', 8, { x: 13.6, z: -12.4, columns: 2, dx: 5, dz: 2.5, tilt: 7 })),
      // The photos leave the middle clear for the signup form under the links.
      laugh:   { x: -13.2, z: 6.6, r: 3 },
      wedding: { x: 12.8, z: 6.2, r: -2 },
      'eye-0': { x: -1.5, z: 9.4, r: 0 }, 'eye-1': { x: 1.3, z: 9.7, r: 0 },
    },
    places: {
      ferris:  { x: -16.4, z: 9.6,  r: 2.5 },
      beanie:  { x: -3.2,  z: 11.2, r: -2.5 },
      timer:   { x: 8.8,   z: 7.6,  r: 6 },
      'eye-2': { x: 15.4,  z: 5.8,  r: 0 }, 'eye-3': { x: 17.2, z: 5.9,  r: 0 },
      ...scatter('spare', 10, { x: -19.5, z: 24, columns: 5, dx: 8.4, dz: 5.6, tilt: 18 }),
    },
  },
  // Held upright. One thumb wide, so two things side by side at most, with gaps
  // between rows.
  phone: {
    across: 23, margin: 0.55, above: 3.2, attic: 17, fridge: 75, sideHandles: false, tallFreezer: 31.5,
    onTop: { radio: 0.26, mug: -0.04 },
    name: { z: -12.3 }, letters: 0.5, text: -8.6,
    freezer: {
      ...scatter('word', 20, { x: -7.2, z: 2.5, columns: 4, dx: 4.8, dz: 2.6, tilt: 6 }),
    },
    places: {
      wedding: { x: -4.5, z: 8.7,  r: -2 },
      'eye-0': { x: 4.6,  z: 5.9,  r: 0 }, 'eye-1': { x: 7.4, z: 6.1, r: 0 },
      laugh:   { x: -4.6, z: 19.8, r: 2.5 },
      timer:   { x: 6.2,  z: 19.6, r: 6 },
      ferris:  { x: -5.2, z: 44.6, r: 2.5 },
      'eye-2': { x: 5.2,  z: 42.6, r: 0 }, 'eye-3': { x: 7.0, z: 42.7, r: 0 },
      beanie:  { x: 4.8,  z: 53.6, r: -2.5 },
      ...scatter('spare', 10, { x: -7.4, z: 63.5, columns: 5, dx: 3.7, dz: 4.6, tilt: 16 }),
    },
  },
}

// Which magnet holds each photo, and where on it (from the middle of its top edge).
export const MAGNETS = {
  ferris:  { kind: 'dome',  color: '#c8452f', x: 0.2,  down: 0.9 },
  wedding: { kind: 'steel', x: 0, down: 0.5 },
  beanie:  { kind: 'dome',  color: '#e0a526', x: -0.3, down: 1.0 },
  laugh:   { kind: 'dome',  color: '#2f6fa8', x: 0.3,  down: 1.0 },
}
