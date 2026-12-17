// Where everything starts on the fridge. Centimetres: x runs right, r is
// degrees, size scales a letter. z runs down, and the gap between the two doors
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
const SPARE = 'bdfghiklnoprtuvwxyzeaos'
const WORDS = ['tinker', 'with', 'tiny', 'weird', 'software', 'and', 'the', 'slow', 'moon', 'is', 'a', 'garden', 'we', 'dream', 'of', 'soft', 'machines', 'my', 'coffee', 'sings']

// Everything on the door that is not a photo. Ids must stay the same between
// visits, because saved arrangements use them.
export const THINGS = [
  ...NAME.map((l, n) => ({ id: `name-${n}`, kind: 'letter', ...l })),
  ...[...SPARE].map((char, n) => ({ id: `spare-${n}`, kind: 'letter', char, color: COLORS[(n * 5 + 1) % 6], size: 0.54 })),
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
export const LAYOUTS = {
  wide: {
    across: 56, margin: 1.7, above: 1.7, fridge: 63, sideHandles: true,
    name: { z: -8.4, size: 0.9 }, text: -3.1,
    note: { x: 12.4, z: 6.9, w: 13.4, h: 10.4 },
    freezer: {
      ...split('spare', 0, scatter('l', 6, { x: -23.2, z: -10.2, columns: 2, dx: 3.9, dz: 5.5, tilt: 14 })),
      ...split('spare', 6, scatter('r', 3, { x: 19, z: -11.8, columns: 1, dx: 2, dz: 5.2, tilt: 14 })),
      laugh:   { x: -11.2, z: 6.6, r: 3 },
      wedding: { x: -0.4, z: 6.2, r: -2 },
      'eye-0': { x: -21.4, z: 7.4, r: 0 }, 'eye-1': { x: -18.6, z: 7.7, r: 0 },
    },
    places: {
      ferris:  { x: -17.2, z: 9.4,  r: 2.5 },
      beanie:  { x: -4.6,  z: 10.2, r: -2.5 },
      timer:   { x: 8.8,   z: 7.4,  r: 6 },
      'eye-2': { x: 15.4,  z: 5.6,  r: 0 }, 'eye-3': { x: 17.2, z: 5.7,  r: 0 },
      flowers: { x: 13.4,  z: 17.4, r: -3 },
      torn:    { x: -15.6, z: 25.4, r: -3 },
      two:     { x: -4.2,  z: 24.4, r: 4 },
      baby:    { x: 5.0,   z: 25.8, r: -4 },
      ...scatter('word', 20, { x: -21.4, z: 37.4, columns: 5, dx: 5, dz: 2.3, tilt: 7 }),
      ...split('spare', 9, scatter('b', 14, { x: -22, z: 49, columns: 7, dx: 6.2, dz: 5, tilt: 18 })),
    },
  },
  // Held upright. One thumb wide, so two things side by side at most, with gaps
  // between rows, and the signup pad before anyone has to go looking for it.
  phone: {
    across: 23, margin: 0.55, above: 3.2, fridge: 91, sideHandles: false, tallFreezer: 19.8,
    name: { z: -7, size: 0.55 }, text: -2.9,
    note: { x: 0, z: 32.2, w: 19.4, h: 10.6 },
    freezer: {
      ...split('spare', 0, scatter('l', 5, { x: -7.2, z: 6.2, columns: 5, dx: 3.7, dz: 4, tilt: 14 })),
    },
    places: {
      wedding: { x: -4.5, z: 8.7,  r: -2 },
      'eye-0': { x: 4.6,  z: 5.9,  r: 0 }, 'eye-1': { x: 7.4, z: 6.1, r: 0 },
      flowers: { x: 6.2,  z: 12.2, r: 3 },
      laugh:   { x: -4.6, z: 19.8, r: 2.5 },
      timer:   { x: 6.2,  z: 21.2, r: 6 },
      ferris:  { x: -4.9, z: 45.2, r: 2.5 },
      torn:    { x: 5.0,  z: 45.6, r: -3 },
      beanie:  { x: -4.8, z: 58.6, r: -2 },
      two:     { x: 5.4,  z: 57.0, r: 3 },
      baby:    { x: 6.0,  z: 67.0, r: -3 },
      'eye-2': { x: -6.4, z: 68.4, r: 0 }, 'eye-3': { x: -4.6, z: 68.5, r: 0 },
      ...scatter('word', 20, { x: -7.1, z: 73.4, columns: 4, dx: 4.8, dz: 2.5, tilt: 6 }),
      ...split('spare', 5, scatter('b', 5, { x: -7.4, z: 87, columns: 5, dx: 3.8, dz: 4, tilt: 16 })),
    },
  },
}

// Which magnet holds each photo, and where on it (from the middle of its top edge).
export const MAGNETS = {
  ferris:  { kind: 'dome',  color: '#c8452f', x: 0.2,  down: 0.9 },
  wedding: { kind: 'steel', x: 0, down: 0.5 },
  beanie:  { kind: 'dome',  color: '#e0a526', x: -0.3, down: 1.0 },
  laugh:   { kind: 'dome',  color: '#2f6fa8', x: 0.3,  down: 1.0 },
  flowers: { kind: 'steel', x: 0, down: 0.5 },
  two:     { kind: 'dome',  color: '#3f7a4c', x: 0.1,  down: 0.5 },
  torn:    { kind: 'steel', x: 0.5, down: 1.2 },
  baby:    { kind: 'dome',  color: '#c8452f', x: -0.1, down: 0.5 },
}
