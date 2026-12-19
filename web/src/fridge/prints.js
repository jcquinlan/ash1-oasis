// The photos and what kind of print each one is. Lengths are centimetres. The
// files are in photos/, and layout.js says where each one hangs.

// Border widths of each kind of print.
const BORDERED = { top: 0.4, side: 0.4, bottom: 0.4 }
const BORDERLESS = { top: 0, side: 0, bottom: 0 }

export const PRINTS = [
  { id: 'ferris',  file: 'postcard-richmond.jpg', kind: 'postcard', width: 10.4, border: BORDERED },   // a postcard, as below
  { id: 'wedding', file: 'postcard.jpg', kind: 'postcard', width: 10.8, border: BORDERLESS },   // a postcard; the id is what saved arrangements know it by
  { id: 'beanie',  file: 'drawing.jpg', kind: 'lustre', width: 10.6, border: BORDERLESS },          // a child's painting, on the same terms
  { id: 'summer',  file: 'summer.jpg',  kind: 'glossy',  width: 11.6, border: BORDERED },             // a film print, with the lab's white edge
  { id: 'laugh',   file: 'laugh.jpg',   kind: 'glossy',  width: 9.6,  border: BORDERLESS, glitter: 'laugh-glitter.png' },   // the sticker on it sparkles
]
