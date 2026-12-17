// The photos and what kind of print each one is. Lengths are centimetres. The
// files are in photos/, and layout.js says where each one hangs.

// Border widths of each kind of print.
const INSTANT = { top: 0.7, side: 0.4, bottom: 1.6 }
const BORDERED = { top: 0.4, side: 0.4, bottom: 0.4 }
const BORDERLESS = { top: 0, side: 0, bottom: 0 }

export const PRINTS = [
  { id: 'ferris',  file: 'postcard-richmond.jpg', kind: 'lustre', width: 10.4, border: BORDERED },   // a postcard, as below
  { id: 'wedding', file: 'postcard.jpg', kind: 'lustre',  width: 10.8, border: BORDERLESS },   // a postcard; the id is what saved arrangements know it by
  { id: 'beanie',  file: 'beanie.jpg',  kind: 'glossy',  width: 9.2,  border: BORDERLESS },
  { id: 'flowers', file: 'flowers.jpg', kind: 'lustre',  width: 5.8,  border: { top: 0.3, side: 0.3, bottom: 0.3 } },
  { id: 'two',     file: 'two.jpg',     kind: 'instant', width: 5.4,  border: INSTANT },
  { id: 'torn',    file: 'torn.webp',   kind: 'torn',    width: 8.8,  border: BORDERLESS },
  { id: 'baby',    file: 'baby.jpg',    kind: 'instant', width: 5.4,  border: INSTANT },
  { id: 'laugh',   file: 'laugh.jpg',   kind: 'glossy',  width: 9.6,  border: BORDERLESS },
]
