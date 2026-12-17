import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Toy letters, drawn as fat round strokes. Each stroke is a list of points on
// a little grid: x right, y up, 0 is the line the letters stand on.
const SIDES = 9                                // few enough to see the facets
const STROKE = 0.62, FLAT = 0.85                // stroke radius, and how squashed it is front to back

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
  e: [line(-1.5, 1.95, 1.55, 1.95), arc(0, 2, 1.6, 0, 312)],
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
  s: [[...arc(0, 2.88, 0.86, 25, 270, 1.4), ...arc(0, 1.16, 0.86, 78, -155, 1.4)]],
  t: [[[0, 5.1], [0, 3], [0, 1.4], ...arc(0.9, 1.25, 0.9, 190, 290)], line(-1.05, 3.5, 1.15, 3.5)],
  u: [[[0, 3.7], [0, 2.4], ...arc(1.2, 1.55, 1.2, 180, 360), [2.4, 2.4], [2.4, 3.7]], line(2.4, 3.7, 2.4, 0.35)],
  v: [line(-1.4, 3.65, 0, 0.4), line(1.4, 3.65, 0, 0.4)],
  w: [line(-2.2, 3.65, -1.15, 0.4), line(0, 3.3, -1.15, 0.4), line(0, 3.3, 1.15, 0.4), line(2.2, 3.65, 1.15, 0.4)],
  x: [line(-1.25, 3.65, 1.25, 0.35), line(1.25, 3.65, -1.25, 0.35)],
  y: [line(-1.4, 3.65, 0, 0.6), line(1.4, 3.65, -0.9, -1.6)],
  z: [line(-1.2, 3.6, 1.2, 3.6), line(1.2, 3.6, -1.2, 0.4), line(-1.2, 0.4, 1.3, 0.4)],
}

export function letterGeometry(char) {
  const parts = []
  for (const stroke of STROKES[char]) {
    const points = stroke.map(([x, y]) => new THREE.Vector3(x, y, 0))
    for (const end of [points[0], points.at(-1)]) parts.push(new THREE.SphereGeometry(STROKE, SIDES, 6).translate(end.x, end.y, 0))
    if (points.length > 1) parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(3, Math.round(points.length * 0.55)), STROKE, SIDES))
  }
  const geometry = mergeGeometries(parts).scale(1, 1, FLAT)
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox.clone()
  // The back is sliced off by the door: only this much of it stands out.
  const thickness = STROKE * FLAT * 1.55
  geometry.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, thickness - max.z)
  geometry.rotateX(-Math.PI / 2)
  geometry.computeVertexNormals()
  return { geometry, width: max.x - min.x, height: max.y - min.y, thickness, middle: (min.y + max.y) / 2 }
}
