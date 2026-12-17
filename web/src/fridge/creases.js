import * as THREE from 'three'
import { PHONE } from './device.js'

// Wear from being handled: creases, dents and bent corners.
//
// Points are fractions of the print, from its top left. Each crease has:
//   path   the line it follows
//   press  how deep it is
//   wear   how much ink has cracked off along it, 0 to 1
//   fold   optional: 'forward' bends the paper past the line toward you,
//          'back' bends it away, which leaves a ridge along the line.
//          "Past" is the right-hand side when walking along the path.
//   slope  how sharply it folds
export const CREASES = {
  ferris: [
    { path: [[0.66, 1], [1, 0.77]], press: 1, wear: 0.55, fold: 'forward', slope: 0.42 },
    { path: [[0.10, 0.17], [0.17, 0.145], [0.235, 0.16]], press: 0.35, wear: 0 },
  ],
  beanie: [
    { path: [[0, 0.74], [0.5, 0.715], [1, 0.735]], press: 0.8, wear: 0.4, fold: 'back', slope: 0.2 },
    { path: [[0, 0.84], [0.24, 1]], press: 0.5, wear: 0.2, fold: 'forward', slope: 0.26 },
  ],
  flowers: [
    { path: [[1, 0.22], [0.70, 0]], press: 1, wear: 0.6, fold: 'forward', slope: 0.38 },
  ],
  laugh: [
    { path: [[0.25, 0], [0, 0.22]], press: 0.9, wear: 0.5, fold: 'forward', slope: 0.34 },
    { path: [[0.62, 1], [1, 0.70]], press: 0.7, wear: 0.35, fold: 'back', slope: 0.17 },
    { path: [[0.09, 0.72], [0.12, 0.79], [0.19, 0.83]], press: 0.3, wear: 0 },
  ],
  torn: [
    { path: [[0.02, 0.60], [0.45, 0.635], [0.86, 0.60]], press: 1, wear: 0.4, fold: 'forward', slope: 0.15 },
    { path: [[0.36, 0.02], [0.33, 0.5], [0.37, 1]], press: 0.7, wear: 0.25, fold: 'back', slope: 0.14 },
  ],
}

const PX = PHONE ? 28 : 40                                // surface map resolution, per cm
const WIDTH = 0.045                          // of the pressed line, cm

const wobble = (t, seed) => Math.sin(t * 5.1 + seed) * 0.5 + Math.sin(t * 13.7 + seed * 2.3) * 0.3 + Math.sin(t * 31.3 + seed * 4.1) * 0.2

// Walks each crease in small steps, calling back with the point in centimetres.
// No fold is ruler straight, so the line wanders by a hair.
function walk(crease, w, h, step, visit) {
  const curve = new THREE.CatmullRomCurve3(crease.path.map(([u, v]) => new THREE.Vector3(u * w, v * h, 0)))
  const length = curve.getLength(), n = Math.ceil(length / step), seed = crease.path[0][1] * 40 + 3
  const open = [crease.path[0], crease.path.at(-1)].map(p => p.every(c => c > 0.01 && c < 0.99))
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = t * length
    const p = curve.getPointAt(t), along = curve.getTangentAt(t)
    const off = wobble(s, seed) * 0.018
    // An end in the middle of the print fades out; one at the rim does not.
    const fade = Math.min(open[0] ? s / 0.35 : 1, open[1] ? (length - s) / 0.35 : 1, 1)
    visit(p.x - along.y * off, p.y + along.x * off, fade, 0.5 + 0.5 * wobble(s * 2.7, seed + 9))
  }
}

// The folded shape of a print at a point, cm from its top left: how far it
// rises, and how far it is drawn in, since a folded sheet covers less width.
const RIDGE = 4.5                            // how far either side a ridge reaches, cm
export function foldAt(id, x, y, w, h) {
  const out = { rise: 0, dx: 0, dy: 0 }
  for (const { path, fold, slope } of CREASES[id] ?? []) {
    if (!fold) continue
    const [ax, ay] = [path[0][0] * w, path[0][1] * h], [bx, by] = [path.at(-1)[0] * w, path.at(-1)[1] * h]
    const length = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / length, ny = (bx - ax) / length
    const past = (x - ax) * nx + (y - ay) * ny
    out.rise += fold === 'forward' ? Math.max(0, past) * slope : Math.max(0, 1 - Math.abs(past) / RIDGE) ** 2 * RIDGE / 2 * slope
    const drawnIn = Math.max(0, past) * (1 - 1 / Math.hypot(1, slope))
    out.dx -= nx * drawnIn
    out.dy -= ny * drawnIn
  }
  return out
}

// Cracked ink: pale flecks of bare paper along the sharper creases.
export function wearInk(ctx, id, w, h, pxPerCm) {
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'      // never paint outside a torn edge
  for (const crease of CREASES[id] ?? []) {
    if (!crease.wear) continue
    walk(crease, w, h, 0.012, (x, y, fade, chance) => {
      if (Math.random() > 0.25 + chance * 0.75) return
      const size = (0.004 + Math.random() * 0.014 * chance) * pxPerCm
      ctx.fillStyle = `rgba(244, 239, 229, ${crease.wear * fade * (0.25 + Math.random() * 0.6)})`
      ctx.beginPath()
      ctx.arc((x + (Math.random() - 0.5) * 0.018) * pxPerCm, (y + (Math.random() - 0.5) * 0.018) * pxPerCm, size, 0, 7)
      ctx.fill()
    })
  }
  ctx.restore()
}

// The surface of one print: the tooth of its paper, with the creases pressed in.
export function surfaceMap(id, w, h, tooth, anisotropy) {
  const nx = Math.round(w * PX), ny = Math.round(h * PX)
  const height = new Float32Array(nx * ny)
  for (const crease of CREASES[id] ?? []) {
    const reach = Math.ceil(WIDTH * 3 * PX)
    const pressed = new Float32Array(nx * ny)
    walk(crease, w, h, 0.5 / PX, (x, y, fade, uneven) => {
      const cx = Math.round(x * PX), cy = Math.round(y * PX), deep = crease.press * fade * (0.55 + 0.45 * uneven)
      for (let j = Math.max(0, cy - reach); j <= Math.min(ny - 1, cy + reach); j++)
        for (let i = Math.max(0, cx - reach); i <= Math.min(nx - 1, cx + reach); i++) {
          const d2 = ((i / PX - x) ** 2 + (j / PX - y) ** 2) / WIDTH ** 2
          const dent = deep * Math.exp(-d2)
          if (dent > pressed[j * nx + i]) pressed[j * nx + i] = dent
        }
    })
    for (let i = 0; i < height.length; i++) height[i] -= pressed[i] * 0.02
  }
  const grain = Float32Array.from({ length: nx * ny }, () => Math.random() - 0.5)
  const canvas = document.createElement('canvas')
  canvas.width = nx
  canvas.height = ny
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(nx, ny)
  for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) {
    const l = k ? i - 1 : i, r = k < nx - 1 ? i + 1 : i, t = j ? i - nx : i, b = j < ny - 1 ? i + nx : i
    const sx = (height[r] - height[l]) * PX / 2 + (grain[r] - grain[l]) * tooth * 0.3
    const sy = (height[b] - height[t]) * PX / 2 + (grain[b] - grain[t]) * tooth * 0.3
    const len = Math.hypot(sx, sy, 1)
    img.data[i * 4] = 127.5 - sx / len * 127.5
    img.data[i * 4 + 1] = 127.5 + sy / len * 127.5
    img.data[i * 4 + 2] = 127.5 + 127.5 / len
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const map = new THREE.CanvasTexture(canvas)
  map.anisotropy = anisotropy
  return map
}
