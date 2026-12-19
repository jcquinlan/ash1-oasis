import * as THREE from 'three'

// Toy letters, cut flat out of thick white card with the colour printed on top,
// like die-cut magnets. Each stroke is a list of points on a little grid:
// x right, y up, 0 is the line the letters stand on.
const CELL = 0.15                              // how finely an outline is traced: coarse enough to see the facets
const STROKE = 0.64, BORDER = 0.32              // half a stroke's width, and the white card left showing around it
const CARD = 0.6, PRINT = 0.12                  // how thick the card is, and the colour on it (any thinner and the card shows through from afar)

function arc(cx, cy, r, from, to, wide = 1) {
  const n = Math.ceil(Math.abs(to - from) / 12)
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (from + (to - from) * i / n) * Math.PI / 180
    return [cx + r * wide * Math.cos(a), cy + r * Math.sin(a)]
  })
}
const line = (x0, y0, x1, y1) => [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]]
const ring = () => arc(0, 2, 1.6, 0, 360)
const arch = x => [...arc(x + 1.2, 2.45, 1.2, 180, 0), [x + 2.4, 1.4], [x + 2.4, 0.35]]

const STROKES = {
  a: [ring(), line(1.6, 3.7, 1.6, 0.35)],
  b: [ring(), line(-1.6, 5.6, -1.6, 0.35)],
  c: [arc(0, 2, 1.6, 48, 312)],
  d: [ring(), line(1.6, 5.6, 1.6, 0.35)],
  e: [line(-1.65, 2.1, 1.7, 2.1), arc(0, 2.15, 1.75, -2, 276)],      // a little larger than the other round letters, so its eye and mouth stay open
  f: [[...arc(1, 4.6, 1, 60, 180), [0, 3], [0, 0.35]], line(-1, 3.3, 1.1, 3.3)],
  g: [ring(), [[1.6, 3.7], [1.6, 1.6], [1.6, -0.3], ...arc(0.3, -0.5, 1.3, 0, -140)]],
  h: [line(0, 5.6, 0, 0.35), arch(0)],
  i: [line(0, 3.7, 0, 0.35), [[0, 5.5]]],
  j: [[[0, 3.7], [0, 2], [0, 0.2], ...arc(-1, -0.8, 1, 0, -115)], [[0, 5.5]]],
  k: [line(0, 5.6, 0, 0.35), line(2.1, 3.65, 0.2, 1.9), line(0.8, 2.3, 2.2, 0.35)],
  l: [line(0, 5.6, 0, 0.35)],
  m: [line(0, 3.7, 0, 0.35), arch(0), arch(2.4)],
  n: [line(0, 3.7, 0, 0.35), arch(0)],
  o: [ring()],
  p: [ring(), line(-1.6, 3.7, -1.6, -1.7)],
  q: [ring(), line(1.6, 3.7, 1.6, -1.7)],
  r: [line(0, 3.7, 0, 0.35), arc(1.2, 2.45, 1.2, 180, 50)],
  s: [[...arc(0.15, 3, 0.95, 35, 90, 1.3), ...arc(0, 3, 0.95, 90, 270, 1.3), ...arc(0, 1.1, 0.95, 90, -90, 1.3), ...arc(-0.15, 1.1, 0.95, -90, -145, 1.3)]],      // larger too, with short ends that stay clear of its middle
  t: [[[0, 5.1], [0, 3], [0, 1.4], ...arc(0.9, 1.25, 0.9, 190, 290)], line(-1.05, 3.5, 1.15, 3.5)],
  u: [[[0, 3.7], [0, 2.4], ...arc(1.2, 1.55, 1.2, 180, 360), [2.4, 2.4], [2.4, 3.7]], line(2.4, 3.7, 2.4, 0.35)],
  v: [line(-1.4, 3.65, 0, 0.4), line(1.4, 3.65, 0, 0.4)],
  w: [line(-2.2, 3.65, -1.15, 0.4), line(0, 3.3, -1.15, 0.4), line(0, 3.3, 1.15, 0.4), line(2.2, 3.65, 1.15, 0.4)],
  x: [line(-1.25, 3.65, 1.25, 0.35), line(1.25, 3.65, -1.25, 0.35)],
  y: [line(-1.4, 3.65, 0, 0.6), line(1.4, 3.65, -0.9, -1.6)],
  z: [line(-1.2, 3.6, 1.2, 3.6), line(1.2, 3.6, -1.2, 0.4), line(-1.2, 0.4, 1.3, 0.4)],
}

// How far a point is from the nearest stroke of a letter.
function distance(strokes, x, y) {
  let nearest = Infinity
  for (const stroke of strokes) for (let i = 0; i < stroke.length; i++) {
    const [ax, ay] = stroke[Math.max(i - 1, 0)], [bx, by] = stroke[i]
    const dx = bx - ax, dy = by - ay, along = dx || dy ? THREE.MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1) : 0
    nearest = Math.min(nearest, Math.hypot(x - ax - dx * along, y - ay - dy * along))
  }
  return nearest
}

// The outline of a letter whose strokes are `radius` thick each side, as
// shapes with their holes. The strokes overlap, so the outline is traced on a
// grid ("marching squares"): in each square the edge of the letter is one
// straight piece, running between the points where it crosses the square's sides.
function outline(strokes, radius) {
  const all = strokes.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1])
  // The grid starts a little over a square out, never a whole one: its lines must not lie along a straight side of the letter.
  const x0 = Math.min(...xs) - radius - CELL * 1.37, y0 = Math.min(...ys) - radius - CELL * 1.37
  const nx = Math.ceil((Math.max(...xs) + radius - x0) / CELL) + 1, ny = Math.ceil((Math.max(...ys) + radius - y0) / CELL) + 1
  // Above 0 is inside the letter. Worked out once for each corner of the grid, since every square around it asks.
  const field = new Float32Array((nx + 1) * (ny + 1))
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) field[i + j * (nx + 1)] = radius - distance(strokes, x0 + i * CELL, y0 + j * CELL)
  const inside = (i, j) => field[i + j * (nx + 1)]
  // Where the edge crosses the grid line from corner a to corner b.
  const crossing = (a, b) => {
    const va = inside(...a), vb = inside(...b), t = va / (va - vb)
    return { key: `${a}|${b}`, x: x0 + (a[0] + (b[0] - a[0]) * t) * CELL, y: y0 + (a[1] + (b[1] - a[1]) * t) * CELL }
  }
  // Each piece of edge, by the crossing it starts from. The letter is on its left.
  const pieces = new Map()
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
    const enters = [], leaves = []      // going round the square with the inside on the left, the edge leaves where inside turns to outside
    corners.forEach((a, n) => {
      const b = corners[(n + 1) % 4], va = inside(...a) > 0, vb = inside(...b) > 0
      if (va === vb) return
      const low = a[0] + a[1] < b[0] + b[1] ? [a, b] : [b, a]        // the same key from either square that shares this side
      ;(va ? enters : leaves).push(crossing(...low))
    })
    // Two pieces in one square (a saddle) only where strokes nearly touch; pairing them in order keeps the outlines closed.
    enters.forEach((from, n) => pieces.set(from.key, { from, to: leaves[n] }))
  }
  const path = new THREE.ShapePath()
  while (pieces.size) {
    let piece = pieces.values().next().value
    path.moveTo(piece.from.x, piece.from.y)
    while (pieces.delete(piece.from.key) && pieces.has(piece.to.key)) {
      piece = pieces.get(piece.to.key)
      path.lineTo(piece.from.x, piece.from.y)
    }
  }
  return path.toShapes(true)
}

// A letter as a flat slab between two heights. Along a straight side the
// triangles of its face can come out with no area; those are left out, since
// they have no direction to face and would be lit as garbage.
function slab(strokes, radius, from, to) {
  const all = new THREE.ExtrudeGeometry(outline(strokes, radius), { depth: to - from, bevelEnabled: false }).translate(0, 0, from).attributes.position
  const kept = [], [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3())
  for (let i = 0; i < all.count; i += 3) {
    a.fromBufferAttribute(all, i); b.fromBufferAttribute(all, i + 1); c.fromBufferAttribute(all, i + 2)
    if (new THREE.Triangle(a, b, c).getArea() > 1e-6) kept.push(...a.toArray(), ...b.toArray(), ...c.toArray())
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(kept, 3))
  geometry.computeVertexNormals()
  return geometry
}

// `card` is the white magnet, `print` the coloured letter on its face.
export function letterGeometry(char) {
  const card = slab(STROKES[char], STROKE + BORDER, 0, CARD), print = slab(STROKES[char], STROKE, CARD, CARD + PRINT)
  card.computeBoundingBox()
  const { min, max } = card.boundingBox.clone()
  for (const geometry of [card, print]) geometry.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, 0).rotateX(-Math.PI / 2)
  return { card, print, width: max.x - min.x, height: max.y - min.y, thickness: CARD + PRINT, middle: (min.y + max.y) / 2 }
}
