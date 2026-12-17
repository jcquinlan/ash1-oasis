import * as THREE from 'three'
import { PHONE } from './device.js'

// Painted textures, in the spirit of a PlayStation 2 disc, with the wear and the
// shading in the corners painted in. Sizes are given as the console would have
// had them, in pixels per centimetre, and DETAIL is how much finer ours are.
const DETAIL = PHONE ? 2 : 3

// The same "random" every time, so the fridge keeps its scratches when the
// window changes size.
export function dice(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Texture coordinates straight off the shape, so paint lands where it is drawn.
export function facing(geometry, w, h) {
  const p = geometry.attributes.position, uv = geometry.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, 0.5 - p.getZ(i) / h)
  return geometry
}

export function painted(w, h, px, draw, { repeat } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(4, Math.round(w * px * DETAIL))
  canvas.height = Math.max(4, Math.round(h * px * DETAIL))
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / w, canvas.height / h)
  draw(ctx, w, h)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  if (repeat) {
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.repeat.set(...repeat)
  }
  return map
}

const glow = (ctx, x, y, r, color, alpha) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${color}, ${alpha})`)
  g.addColorStop(1, `rgba(${color}, 0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}
// Dark creeping in from each edge: [left, top, right, bottom] widths in cm.
export function grimyEdges(ctx, w, h, [l, t, r, b], color, alpha) {
  const side = (x0, y0, x1, y1, box) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, `rgba(${color}, ${alpha})`)
    g.addColorStop(0.35, `rgba(${color}, ${alpha * 0.35})`)
    g.addColorStop(1, `rgba(${color}, 0)`)
    ctx.fillStyle = g
    ctx.fillRect(...box)
  }
  side(0, 0, l, 0, [0, 0, l, h])
  side(0, 0, 0, t, [0, 0, w, t])
  side(w, 0, w - r, 0, [w - r, 0, r, h])
  side(0, h, 0, h - b, [0, h - b, w, b])
}

// Thirty years of enamel. `worn` lists spots hands have been, as fractions, and
// `steps` how far in from the edge the steel is pressed, in cm.
export function enamel(w, h, seed, worn, steps) {
  const roll = dice(seed)
  return painted(w, h, 11, ctx => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < w * h / 26; i++) glow(ctx, roll() * w, roll() * h, 3 + roll() * 9, roll() < 0.5 ? '120, 84, 40' : '255, 250, 235', 0.02 + roll() * 0.035)
    for (let i = 0; i < w * h * 1.6; i++) {                 // the pebble of sprayed paint
      ctx.fillStyle = roll() < 0.5 ? 'rgba(70, 48, 24, 0.05)' : 'rgba(255, 255, 255, 0.16)'
      ctx.fillRect(roll() * w, roll() * h, 0.16, 0.16)
    }
    grimyEdges(ctx, w, h, [2.6, 2.2, 2.6, 2.6], '74, 46, 18', 0.34)
    for (const [x, y, r] of worn) for (let i = 0; i < 5; i++)
      glow(ctx, x * w + (roll() - 0.5) * r, y * h + (roll() - 0.5) * r * 1.6, r * (0.5 + roll() * 0.7), '92, 60, 26', 0.07)
    for (let i = 0; i < w / 5; i++) {                       // drips that were never wiped off
      const x = roll() * w, top = roll() * h * 0.7, long = 2 + roll() * 8
      const g = ctx.createLinearGradient(0, top, 0, top + long)
      g.addColorStop(0, 'rgba(96, 62, 26, 0)'); g.addColorStop(0.8, 'rgba(96, 62, 26, 0.07)'); g.addColorStop(1, 'rgba(96, 62, 26, 0)')
      ctx.fillStyle = g
      ctx.fillRect(x, top, 0.3, long)
    }
    ctx.lineWidth = 0.12
    for (let i = 0; i < w / 4; i++) {                       // scratches from magnets being slid about
      const x = roll() * w, y = roll() * h, a = roll() * 6.3, d = 0.6 + roll() * 2.6
      ctx.strokeStyle = roll() < 0.6 ? 'rgba(255, 255, 255, 0.4)' : 'rgba(84, 58, 30, 0.22)'
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); ctx.stroke()
    }
    for (const d of steps) {                                // each fold in the steel: lit above and left, dark below and right
      const line = (x, y, lw, lh, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, lw, lh) }
      const a = w - d * 2, b = h - d * 2, t = 0.13
      line(d, d, a, t, 'rgba(255, 253, 244, 0.95)'); line(d, d, t, b, 'rgba(255, 253, 244, 0.8)')
      line(d, h - d - t, a, t, 'rgba(84, 54, 24, 0.5)'); line(w - d - t, d, t, b, 'rgba(84, 54, 24, 0.42)')
      if (!d) continue
      line(d - t, d - t, a + t * 2, t, 'rgba(84, 54, 24, 0.38)'); line(d - t, d, t, b, 'rgba(84, 54, 24, 0.32)')
      line(d - t, h - d, a + t * 2, t * 1.6, 'rgba(70, 42, 16, 0.55)'); line(w - d, d, t * 1.6, b, 'rgba(70, 42, 16, 0.5)')
    }
    for (let i = 0; i < 7; i++) {                          // chips down to the rust, along the folds
      const along = roll(), edge = Math.floor(roll() * 4), off = steps[1 + i % 2] - 0.1
      const x = [off, along * w, w - off, along * w][edge], y = [along * h, off, along * h, h - off][edge], size = 0.1 + roll() * 0.13
      const flake = (k, c) => {
        ctx.fillStyle = c; ctx.beginPath()
        for (let n = 0; n < 7; n++) { const a = n / 7 * 6.28 + along, d = size * k * (0.7 + 0.5 * Math.abs(Math.sin(n * 2.3 + i))); ctx.lineTo(x + Math.cos(a) * d * (edge % 2 ? 1.6 : 1), y + Math.sin(a) * d * (edge % 2 ? 1 : 1.6)) }
        ctx.fill()
      }
      flake(1.6, 'rgba(255, 252, 240, 0.9)'); flake(1, '#6a3d1e')
      const g = ctx.createLinearGradient(0, y, 0, y + 1.6)  // and the stain each one has run
      g.addColorStop(0, 'rgba(140, 78, 32, 0.3)'); g.addColorStop(1, 'rgba(140, 78, 32, 0)')
      ctx.fillStyle = g; ctx.fillRect(x - 0.1, y, 0.2, 1.6)
    }
  })
}

export const woodgrain = (w, h, seed, tones = ['#7a4a22', '#4f2c12', '#9c6833']) => painted(w, h, 14, ctx => {
  const roll = dice(seed), tall = h > w
  ctx.fillStyle = tones[0]; ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < (tall ? w : h) * 9; i++) {
    ctx.strokeStyle = tones[roll() < 0.55 ? 1 : 2]
    ctx.globalAlpha = 0.18 + roll() * 0.4
    ctx.lineWidth = 0.07 + roll() * 0.14
    const at = roll() * (tall ? w : h), bend = (roll() - 0.5) * 0.9, far = tall ? h : w
    ctx.beginPath()
    for (let d = 0; d <= 8; d++) {
      const along = d / 8 * far, off = at + Math.sin(d * 0.8 + i) * bend * 0.35
      tall ? ctx.lineTo(off, along) : ctx.lineTo(along, off)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  grimyEdges(ctx, w, h, [0.4, 0.4, 0.4, 0.4], '20, 8, 0', 0.5)
})

// ─── What the light comes through ───────────────────────────────────────────
// Painted tiny and left to blur, the way these games did it. White lets the
// light through. Positions are fractions of the beam.
export function windowLight() {
  const N = 128, canvas = document.createElement('canvas')
  canvas.width = canvas.height = N
  const ctx = canvas.getContext('2d', { willReadFrequently: true }), roll = dice(11)
  ctx.fillStyle = '#241b13'; ctx.fillRect(0, 0, N, N)
  const pane = (x, y, w, h) => {
    const g = ctx.createLinearGradient(x, y, x + w, y + h)
    g.addColorStop(0, '#fff6e2'); g.addColorStop(1, '#ffe9c0')
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h)
  }
  for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) pane(16 + c * 24.5 + (c > 1 ? 4 : 0), 30 + r * 23.5, 21, 20)
  // A plant on the sill, and the edge of a curtain.
  ctx.fillStyle = 'rgba(40, 28, 16, 0.82)'
  const leaf = (x, y, a, d) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(d / 2, 0, d / 2, d / 5.5, 0, 0, 7); ctx.fill(); ctx.restore() }
  for (let i = 0; i < 13; i++) leaf(96 + roll() * 8, 108 - i * 2.2, -Math.PI / 2 + (i % 2 ? 1 : -1) * (0.35 + roll() * 0.9), 11 + roll() * 9)
  const drape = ctx.createLinearGradient(12, 0, 30, 0)
  drape.addColorStop(0, 'rgba(60, 36, 18, 0.75)'); drape.addColorStop(0.55, 'rgba(90, 58, 30, 0.35)'); drape.addColorStop(1, 'rgba(90, 58, 30, 0)')
  ctx.fillStyle = drape; ctx.fillRect(10, 20, 22, 90)
  return soften(canvas, 1)
}
function soften(canvas, times) {                // ctx.filter is missing in Safari, so blur by hand
  const N = canvas.width, ctx = canvas.getContext('2d')
  for (let t = 0; t < times; t++) {
    const src = ctx.getImageData(0, 0, N, N), out = ctx.createImageData(N, N)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) {
      let sum = 0
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++)
        sum += src.data[(Math.min(N - 1, Math.max(0, y + j)) * N + Math.min(N - 1, Math.max(0, x + i))) * 4 + c]
      out.data[(y * N + x) * 4 + c] = sum / 9
    }
    ctx.putImageData(out, 0, 0)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}
