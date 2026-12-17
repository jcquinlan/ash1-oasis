import * as THREE from 'three'
import { enamel, facing, painted, woodgrain } from './surfaces.js'

// The fridge: two pressed steel doors with every edge left square, and the
// hardware bolted to them. Made to measure, like the room around it.
//
// Photos and magnets lie on the plane y = 0, so nothing on the doors stands
// above it except in the strips at the sides, where things cannot be put.

export const DOOR = 5.6                       // how thick the doors are
const GAP = 0.9                               // between the two doors
export const STEPS = [[0, 0.62], [0.55, 0.3], [1.1, 0]]   // the pressed rim: [in from the edge, below the face]

export function buildFridge({ W, top, bottom, seam, sideHandles, CASE }, color, { std, put, box }) {
  const chrome = std({ color: '#f1e6d2', metalness: 1 })
  const brass = std({ color: '#e0b568', metalness: 1 })
  const rubber = std({ color: color.rubber }), seal = std({ color: color.seal })
  const shadowy = std({ color: color.shadowy }), dark = std({ color: '#1d1510' })

  // A screw head, with its slot turned however it was left.
  const head = new THREE.CylinderGeometry(0.32, 0.36, 0.14, 8), slot = box(0.5, 0.04, 0.13)
  const screw = (x, y, z, turn) => {
    put(head, chrome, x, y + 0.07, z)
    put(slot, dark, x, y + 0.15, z).rotation.y = turn
  }

  // ─── Doors ────────────────────────────────────────────────────────────────
  const grip = sideHandles ? 1 - 5 / W : 0.5
  const doors = [
    { z0: top, z1: seam - GAP / 2, seed: 7, worn: [[grip, 0.72, 7], [0.5, 0.95, 6]] },
    { z0: seam + GAP / 2, z1: bottom, seed: 23, worn: [[grip, 0.2, 8], [grip, 0.42, 6], [0.5, 0.97, 9]] },
  ]
  for (const { z0, z1, seed, worn } of doors) {
    const h = z1 - z0, mid = (z0 + z1) / 2
    const paint = std({ color: color.enamel, map: enamel(W, h, seed, worn, STEPS.map(s => s[0])) })
    for (const [inset, drop] of STEPS) {
      const thick = drop ? 0.4 : DOOR - 0.8
      put(facing(box(W - inset * 2, thick, h - inset * 2, 6), W, h), paint, 0, -drop - thick / 2, mid)
    }
    // Behind the steel: the liner, then the folds of the rubber seal.
    put(box(W - 0.5, 0.5, h - 0.5), shadowy, 0, -DOOR + 0.5, mid)
    for (let fold = 0; fold < 4; fold++) put(box(W - 1.1 - (fold % 2) * 0.5, 0.36, h - 1.1 - (fold % 2) * 0.5), fold % 2 ? seal : rubber, 0, -DOOR - fold * 0.38, mid)
  }
  put(box(W - 0.8, CASE, bottom - top - 0.3), shadowy, 0, -DOOR - 1.6 - CASE / 2, (top + bottom) / 2)

  // A pair of bright strips let into the doors, flush with the paint.
  const inlay = (z, thick) => {
    put(box(W - 2.2, 0.1, thick + 0.16), dark, 0, -0.046, z)
    put(box(W - 2.2, 0.1, thick), chrome, 0, -0.04, z)
  }
  inlay(seam - GAP / 2 - 1.75, 0.2)
  inlay(seam + GAP / 2 + 1.75, 0.2)
  inlay(seam + GAP / 2 + 2.25, 0.12)

  // ─── Hinges, down the left ────────────────────────────────────────────────
  const leaf = sideHandles ? 2.5 : 1.5, hx = -W / 2 + leaf / 2 + 0.2
  const hinge = (z, h, screws) => {
    put(box(leaf + 0.3, 0.75, h + 0.3), shadowy, hx, -0.37, z)
    put(box(leaf, 0.9, h), chrome, hx, -0.2, z)
    put(box(leaf * 0.36, 0.2, h * 0.94), chrome, hx - leaf * 0.22, 0.34, z)
    for (const [dz, turn] of screws) screw(hx + leaf * 0.22, 0.25, z + dz, turn)
  }
  hinge(seam, 4.6, [[-1.5, 0.4], [1.5, 1.2]])
  hinge(top + 1.1, 1.9, [[0, 2.1]])
  for (const dz of [-0.9, 0, 0.9]) put(new THREE.CylinderGeometry(0.46, 0.46, 0.82, 8).rotateX(Math.PI / 2), dz ? chrome : brass, hx - leaf * 0.22, 0.42, seam + dz)   // the knuckles of the hinge
  put(box(6.4, 3.2, 0.5), chrome, -W / 2 + 3.4, -2.4, top - 0.25)
  put(box(3.4, 2.2, 0.35), shadowy, -W / 2 + 3, -2.4, top - 0.65)

  // ─── Handles ──────────────────────────────────────────────────────────────
  // A square chrome arch on two bolted plates, with a strip of "wood" let in.
  const pull = (x, z0, z1) => {
    const h = z1 - z0, mid = (z0 + z1) / 2, half = h / 2
    put(box(2.2, 1.3, h - 1.8, 4), chrome, x, 2.45, mid)
    for (const end of [-1, 1]) {                   // each leg steps out to meet the bar
      put(box(2.2, 2, 1.9), chrome, x, 1, mid + end * (half - 0.95))
      put(box(2.2, 0.5, 0.7), chrome, x, 1.7, mid + end * (half - 2.2))
    }
    for (const end of [-1, 1]) {
      const z = mid + end * (half - 0.7)
      put(box(3.3, 0.2, 3.6), shadowy, x, 0.06, z)
      put(box(3, 0.3, 3.3), chrome, x, 0.16, z)
      screw(x - 1.12, 0.3, z - end * 1.2, 0.5 + end); screw(x + 1.12, 0.3, z - end * 1.2, 1.9 + end)
      for (let n = 0; n < 3; n++) put(box(2.2, 0.08, 0.14), dark, x, 2.02, mid + end * (half - 0.22 - n * 0.24))     // ribs on the shoulders
    }
    const inset = h - 3.4
    put(box(1.75, 0.1, inset + 0.25), dark, x, 3.11, mid)
    put(facing(box(1.45, 0.24, inset), 1.45, inset), std({ map: woodgrain(1.45, inset, 5) }), x, 3.18, mid)
    for (const dx of [-0.36, 0.36]) put(box(0.07, 0.05, inset - 0.8), brass, x + dx, 3.31, mid)
    for (const end of [-1, 1]) put(box(1.45, 0.06, 0.3), brass, x, 3.31, mid + end * (inset / 2 - 0.3))
  }
  if (sideHandles) {
    const x = W / 2 - 3.5, z0 = Math.max(seam - 16.4, top + 8.6)
    pull(x, z0, seam - 2.7)
    pull(x, seam + 3.4, seam + 31)
    maker(x, top + 3.3)
    lock(x, (top + 5.1 + z0) / 2)
  } else {                                         // on a phone there is no room beside things, so a lip under the seam
    put(box(9, 1.5, 1), chrome, 0, 0.6, seam + 1.4)
    put(box(7.8, 0.1, 0.72), dark, 0, 1.36, seam + 1.4)
    put(facing(box(7.6, 0.2, 0.6), 7.6, 0.6), std({ map: woodgrain(7.6, 0.6, 5) }), 0, 1.4, seam + 1.4)
  }

  // ─── Maker's plate, and the lock that stopped children climbing in ────────
  function maker(x, z) {
    const art = painted(3.4, 3.4, 22, ctx => {
      ctx.fillStyle = '#7a2417'; ctx.fillRect(0, 0, 3.4, 3.4)
      ctx.fillStyle = '#5b170e'; ctx.fillRect(0, 2.2, 3.4, 1.2)
      ctx.translate(1.7, 1.12); ctx.strokeStyle = '#f6e6bf'; ctx.lineWidth = 0.15
      for (let arm = 0; arm < 6; arm++) {             // a snowflake
        ctx.rotate(Math.PI / 3)
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.86); ctx.moveTo(-0.25, -0.76); ctx.lineTo(0, -0.5); ctx.lineTo(0.25, -0.76); ctx.stroke()
      }
      ctx.setTransform(22, 0, 0, 22, 0, 0)
      ctx.fillStyle = '#f6e6bf'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = '700 0.95px Inter, sans-serif'; ctx.fillText('1000', 1.7, 2.84)
    })
    put(box(3.9, 0.3, 3.9), shadowy, x, 0.06, z)
    put(box(3.7, 0.36, 3.7), chrome, x, 0.14, z)
    put(facing(box(3.2, 0.1, 3.2), 3.2, 3.2), std({ map: art }), x, 0.33, z)
  }
  function lock(x, z) {
    put(box(2.3, 0.3, 2.3), shadowy, x, 0.04, z)
    put(box(2.1, 0.36, 2.1), chrome, x, 0.1, z)
    put(new THREE.CylinderGeometry(0.72, 0.8, 0.4, 8), chrome, x, 0.45, z)
    put(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 8), brass, x, 0.67, z)
    put(box(0.16, 0.06, 0.56), dark, x, 0.7, z)
  }

  // ─── Nameplate and the sticker nobody peeled off ──────────────────────────
  if (sideHandles) {
    const plate = painted(9, 1.7, 26, ctx => {
      ctx.fillStyle = '#6d2418'; ctx.fillRect(0, 0, 9, 1.7)
      ctx.fillStyle = '#4a150d'; ctx.fillRect(0, 1.1, 9, 0.6)
      ctx.fillStyle = '#f2dfb4'; ctx.textBaseline = 'middle'
      ctx.font = 'italic 700 1.1px Georgia, serif'; ctx.fillText('Tuesday', 0.4, 0.83)
      ctx.font = '700 0.52px Inter, sans-serif'; ctx.fillText('FROST', 6, 0.58); ctx.fillText('FREE 1000', 6, 1.18, 2.7)
    })
    const bx = -W * 0.155, bz = bottom - 2.9
    put(box(10.6, 0.3, 2.2), chrome, bx, 0.1, bz)
    put(facing(box(9, 0.1, 1.7), 9, 1.7), std({ map: plate }), bx, 0.26, bz)
    for (const end of [-1, 1]) screw(bx + end * 4.9, 0.22, bz, end)

    const rating = painted(5, 3.6, 24, ctx => {
      ctx.fillStyle = '#e8c65a'; ctx.fillRect(0, 0, 5, 3.6)
      ctx.fillStyle = '#2d2219'; ctx.fillRect(0.2, 0.2, 4.6, 0.8)
      ctx.fillStyle = '#e8c65a'; ctx.font = '700 0.56px Inter, sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText('ENERGY', 0.4, 0.62)
      ctx.fillStyle = '#2d2219'; ctx.fillRect(0.4, 2, 4.2, 0.12); ctx.fillRect(0.4, 2.7, 2.8, 0.16); ctx.fillRect(0.4, 3.05, 2, 0.16)
      ctx.beginPath(); ctx.moveTo(3.3, 1.9); ctx.lineTo(3, 1.3); ctx.lineTo(3.6, 1.3); ctx.fill()
      ctx.fillStyle = '#f6efdc'; ctx.beginPath(); ctx.moveTo(5, 2.7); ctx.lineTo(5, 3.6); ctx.lineTo(3.9, 3.6); ctx.fill()     // a lifted corner
    })
    put(facing(box(5, 0.02, 3.6), 5, 3.6), std({ map: rating }), W / 2 - 9, 0, bottom - 3.8)
  }

  // ─── Kick plate ───────────────────────────────────────────────────────────
  const kick = bottom + 0.5, KICK = 3.2, wide = W - 1.6
  put(box(wide, 2, KICK), dark, 0, -4.6, kick + KICK / 2)
  for (const [dz, h] of [[0.2, 0.4], [KICK - 0.2, 0.4]]) put(box(wide, 0.7, h), shadowy, 0, -3.3, kick + dz)
  for (const end of [-1, 1]) {
    put(box(2.4, 0.8, KICK), shadowy, end * (wide / 2 - 1.2), -3.3, kick + KICK / 2)
    screw(end * (wide / 2 - 1.2), -2.9, kick + KICK / 2, end)
  }
  const span = wide - 5.4, slats = Math.max(8, Math.round(span / 1.7))
  const slat = box(1, 0.4, KICK - 0.8).rotateZ(-0.35), vent = std({ color: color.shadowy })
  for (let i = 0; i < slats; i++) put(slat, vent, (i - (slats - 1) / 2) * span / slats, -3.4, kick + KICK / 2)
  const floor = kick + KICK + 0.6
  for (const x of [-1, 1]) {
    put(new THREE.CylinderGeometry(0.5, 0.5, 1, 6).rotateX(Math.PI / 2), chrome, x * (W / 2 - 4), -4.4, floor - 0.8)
    put(new THREE.CylinderGeometry(1.2, 1.2, 0.4, 6).rotateX(Math.PI / 2), rubber, x * (W / 2 - 4), -4.4, floor - 0.2)
  }
  return floor
}
