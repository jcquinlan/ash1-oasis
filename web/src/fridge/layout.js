// Where everything starts on the fridge. Centimetres: x runs right, r is
// degrees, and `letters` is how big every letter magnet is. z runs down, and the
// gap between the two doors is z = 0.
//
// Each layout's `start` is an arrangement James made on the page and copied out
// with fridgeLayout() in the browser's console, pasted here as it came. The
// freezer door's height depends on the window, so `measured` records what its
// top was when he copied it, and main.js fits places on the freezer to the door
// it has. `textEnd` is where the words and signup ended on his screen: on a
// narrower one they run further down the door, and what he put below them is
// moved out from under. Things lower in the list lie on top of things higher up.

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
// The loose letters. With the ones in the name (j a m e s c q) these spell the
// most silly words for their number: butt, poop, toot, nope, oops, soup, moist,
// potato, tomato, bonus, pesto, snout, tiptoe.
const SPARE = 'butdponoteip'
const WORDS = ['tinker', 'with', 'tiny', 'weird', 'software', 'and', 'the', 'slow', 'moon', 'is', 'a', 'garden', 'we', 'dream', 'of', 'soft', 'machines', 'my', 'coffee', 'sings']

// Everything on the door that is not a photo. Ids must stay the same between
// visits, because saved arrangements use them.
export const THINGS = [
  ...NAME.map((l, n) => ({ id: `name-${n}`, kind: 'letter', ...l })),
  ...[...SPARE].map((char, n) => ({ id: `spare-${n}`, kind: 'letter', char, color: COLORS[(n * 5 + 1) % 6] })),
  ...WORDS.map((text, n) => ({ id: `word-${n}`, kind: 'word', text })),
  { id: 'timer', kind: 'timer' },
  { id: 'eight-ball', kind: 'eightBall' },
  { id: 'eye-0', kind: 'googlyEye', r: 1.35 }, { id: 'eye-1', kind: 'googlyEye', r: 1.2 },
  { id: 'eye-2', kind: 'googlyEye', r: 0.75 }, { id: 'eye-3', kind: 'googlyEye', r: 0.75 },
]

// `across` is how many centimetres of kitchen the window is wide, `margin` the
// strip of room either side, and `fridge` the height of the lower door. The
// freezer door takes up the window, or is `tallFreezer` tall where that is given.
// `text` is where the words and the signup go, from the middle of the freezer door,
// and `textWide` how many centimetres across they may be.
// `attic` is how far the page scrolls up past that, to what is on top of the fridge.
export const LAYOUTS = {
  wide: {
    across: 56, margin: 1.7, above: 1.7, attic: 20, fridge: 40, sideHandles: true,
    letters: 0.65, text: -3.1, textWide: 20,
    measured: -33.82, textEnd: -15.45,
    start: {
      "eye-0": { x: -1.5, z: -6.31, r: 0 },
      "eye-1": { x: 1.3, z: -5.97, r: 0 },
      "spare-0": { x: -20.63, z: 24.82, r: 7.74 },
      "spare-1": { x: -12.06, z: 23.76, r: -12.21 },
      "spare-2": { x: -3.38, z: 23.11, r: -23.07 },
      "spare-3": { x: 5.37, z: 23.97, r: -3.1 },
      "spare-4": { x: 14.16, z: 24.88, r: 18.15 },
      "spare-5": { x: -19.06, z: 29.9, r: 9.39 },
      "spare-6": { x: -10.33, z: 28.81, r: -9.92 },
      "spare-7": { x: -1.68, z: 29.06, r: -3.06 },
      "spare-8": { x: 6.86, z: 30.22, r: 21.35 },
      "spare-9": { x: 15.26, z: 30.33, r: 23.61 },
      "spare-10": { x: -14.8, z: 35.1, r: -7 },
      "spare-11": { x: 2.9, z: 35.6, r: 11 },
      "name-0": { x: -10.82, z: -26.73, r: -5 },
      "name-1": { x: -7.84, z: -26.52, r: 4 },
      "name-2": { x: -3.7, z: -26.81, r: -2 },
      "name-3": { x: 0.45, z: -26.5, r: 5 },
      "name-4": { x: 3.74, z: -26.8, r: -6 },
      "name-5": { x: 6.84, z: -26.51, r: 3 },
      "name-6": { x: 10.22, z: -26.16, r: -3 },
      "word-0": { x: -13.91, z: -10.75, r: 9.27 },
      "word-1": { x: -11.04, z: -10.71, r: 1.35 },
      "word-8": { x: -7.93, z: -10.76, r: 3.1 },
      "word-4": { x: -4.68, z: -11.43, r: 9.46 },
      "word-13": { x: 3.88, z: -12.15, r: 1.36 },
      "word-3": { x: 1.04, z: -12.52, r: 3.01 },
      "word-5": { x: 6.28, z: -12.18, r: 3.98 },
      "word-17": { x: 2.14, z: -10.6, r: 4.01 },
      "word-18": { x: 4.48, z: -10.4, r: -5.83 },
      "word-11": { x: -14.66, z: -14.44, r: -10.09 },
      "word-10": { x: -18.83, z: -14.69, r: -6.37 },
      "word-7": { x: -17.35, z: -15.88, r: -4.82 },
      "word-2": { x: -19.72, z: -10.99, r: -3.63 },
      "word-9": { x: -19.8, z: -12.68, r: 2.91 },
      "word-6": { x: -16.57, z: -13.14, r: -5.57 },
      "word-16": { x: -7.43, z: -8.21, r: 9.55 },
      "word-19": { x: -7.22, z: -6.19, r: -4.74 },
      "word-15": { x: -4.45, z: -9.68, r: 3.11 },
      "word-12": { x: -4.81, z: -8.01, r: 9.44 },
      "word-14": { x: -0.6, z: -9.35, r: -3.29 },
      "laugh": { x: -17.78, z: -24.58, r: -0.39 },
      "eye-2": { x: -15.98, z: -26.03, r: -2.65 },
      "eye-3": { x: -14.33, z: -25.65, r: -2.63 },
      "ferris": { x: 15.29, z: -19.12, r: 2.61 },
      "wedding": { x: -16.8, z: -2.42, r: -0.09 },
      "beanie": { x: 14.38, z: -7.59, r: 2.28 },
      "timer": { x: 15.81, z: -28.15, r: 5.91 },
      "eight-ball": { x: -3.2, z: 9.4, r: 0 },
      "summer": { x: 12.2, z: 11.4, r: -3 },
    },
  },
  // Held upright.
  phone: {
    across: 23, margin: 0.55, above: 3.2, attic: 20, fridge: 75, sideHandles: false, tallFreezer: 31.5,
    letters: 0.54, text: -8.6,
    measured: -31.5, textEnd: -19.92,
    start: {
      "word-12": { x: -6.54, z: -4.87, r: 3.88 },
      "wedding": { x: -4.5, z: 8.7, r: -2 },
      "eye-0": { x: 4.6, z: 5.9, r: 0 },
      "eye-1": { x: 7.4, z: 6.1, r: 0 },
      "timer": { x: 6.2, z: 19.6, r: 6 },
      "spare-0": { x: -7.9, z: 64.17, r: 6.88 },
      "spare-1": { x: -4.12, z: 63.3, r: -10.85 },
      "spare-2": { x: -0.3, z: 62.77, r: -20.5 },
      "spare-3": { x: 3.56, z: 63.48, r: -2.75 },
      "spare-4": { x: 7.43, z: 64.22, r: 16.13 },
      "spare-5": { x: -7.2, z: 68.35, r: 8.35 },
      "spare-6": { x: -3.36, z: 67.45, r: -8.82 },
      "spare-7": { x: 0.45, z: 67.66, r: -2.72 },
      "spare-8": { x: 4.21, z: 68.61, r: 18.98 },
      "spare-9": { x: 7.91, z: 68.7, r: 20.99 },
      "spare-10": { x: -5.4, z: 72.3, r: -9 },
      "spare-11": { x: 2.3, z: 72.5, r: 12 },
      "beanie": { x: 3.51, z: 54.48, r: 2.64 },
      "word-19": { x: -7.04, z: -11.02, r: -6.12 },
      "word-17": { x: -0.55, z: -7.1, r: 4.21 },
      "word-14": { x: 1.61, z: -7.22, r: 3.02 },
      "word-15": { x: 7.82, z: -4.88, r: -4.38 },
      "word-6": { x: 5.79, z: -4.72, r: -6.21 },
      "name-0": { x: -8.88, z: -26.84, r: -5.01 },
      "name-3": { x: 0.85, z: -27.75, r: 4.99 },
      "name-4": { x: 3.22, z: -28.35, r: -6 },
      "name-5": { x: 5.37, z: -27.62, r: 3.09 },
      "name-6": { x: 8.36, z: -26.87, r: -2.98 },
      "name-2": { x: -2.52, z: -27.92, r: -2.09 },
      "name-1": { x: -5.97, z: -27.36, r: 4.05 },
      "ferris": { x: 4.81, z: -17.66, r: 1.77 },
      "word-0": { x: 4.64, z: -7.03, r: 3.2 },
      "word-5": { x: 3.69, z: -4.86, r: 0.21 },
      "word-18": { x: 1.58, z: -5.28, r: 2.61 },
      "word-9": { x: -2.17, z: -5.19, r: 6.72 },
      "word-8": { x: -7.06, z: -7.22, r: 5.43 },
      "word-2": { x: 0.28, z: -12.52, r: -9.1 },
      "word-16": { x: 3.43, z: -12.34, r: -2.44 },
      "word-1": { x: 7.15, z: -12.86, r: -4.3 },
      "word-3": { x: 0.98, z: -10.79, r: -3.11 },
      "word-4": { x: 4.2, z: -11.14, r: 3.49 },
      "word-13": { x: -4.11, z: -8.86, r: 8.81 },
      "word-10": { x: -2.19, z: -8.93, r: -0.02 },
      "word-7": { x: -0.23, z: -8.71, r: -3.37 },
      "word-11": { x: 2.56, z: -8.75, r: -2.7 },
      "laugh": { x: -4.4, z: -14.63, r: 0.62 },
      "eye-2": { x: -2.73, z: -16.15, r: 3.67 },
      "eye-3": { x: -1, z: -16.07, r: 3.64 },
      "eight-ball": { x: -4.4, z: 28, r: 0 },
      "summer": { x: 0.6, z: 40.5, r: 2.5 },
    },
  },
}

// Which magnet holds each photo, and where on it (from the middle of its top edge).
export const MAGNETS = {
  ferris:  { kind: 'dome',  color: '#c8452f', x: 0.2,  down: 0.9 },
  wedding: { kind: 'steel', x: 0, down: 0.5 },
  beanie:  { kind: 'dome',  color: '#e0a526', x: -0.3, down: 1.0 },
  laugh:   { kind: 'dome',  color: '#2f6fa8', x: 0.3,  down: 1.0 },
  summer:  { kind: 'dome',  color: '#3f7a4c', x: -0.2, down: 0.9 },
}
