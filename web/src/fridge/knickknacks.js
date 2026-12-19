import * as THREE from 'three'
import { plastic, solid } from './models.js'

// The knick-knacks. Each builder returns
//   { object, width, height, thickness }   the thing, its back on the plane y = 0
// and, when it does something of its own:
//   step(dt, it)   advance it; returns whether it is still moving
//   tap(p)         it was clicked, at a point on it
//   hold(p)        a finger went down at p; return true to keep the finger
//   drag(p)        that finger moved
//   letGo()        and lifted
//   look(p)        something worth watching is at p on the door, or null
// Points on a thing are { x, z } in centimetres from its middle, z down.

const UP = -Math.PI / 2
const flat = geometry => geometry.rotateX(UP)        // drawn facing you, laid on the door
const at = (mesh, x, y, z) => { mesh.position.set(x, y, z); return mesh }
const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g }

function canvasTexture(w, h, px, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * px)
  canvas.height = Math.round(h * px)
  const ctx = canvas.getContext('2d')
  ctx.scale(px, px)
  draw(ctx, w, h)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return { map, ctx }
}

// ─── Googly eyes ────────────────────────────────────────────────────────────
function googlyEye(lit, { r = 1.2 } = {}) {
  const white = solid(new THREE.CylinderGeometry(r, r, 0.22, 18).translate(0, 0.11, 0), plastic(lit, '#f7f4ee'))
  const pupil = solid(new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.1, 14), lit(new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.35 })))
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1),
    lit(new THREE.MeshPhysicalMaterial({ color: '#ffffff', opacity: 0.13, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false,
      // Blended by hand so it is drawn with the solid things, in order, not after them.
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor })))
  dome.position.y = 0.2
  dome.userData.late = true
  const room = r * 0.42, p = { x: 0, z: room, vx: 0, vz: 0 }
  let last = null, lastV = { x: 0, z: 0 }, watching = null
  const show = it => {
    // The pupil rolls in world directions, so undo the eye's own turn.
    const c = Math.cos(it?.r ?? 0), s = Math.sin(it?.r ?? 0)
    pupil.position.set(p.x * c - p.z * s, 0.28, p.x * s + p.z * c)
  }
  show()
  return {
    sticker: true, object: group(white, pupil, dome), width: r * 2, height: r * 2, thickness: 0.7,
    look(at) { watching = at },
    tap() { p.vx += (Math.random() - 0.5) * 60 * r; p.vz -= 26 * r },
    step(dt, it) {
      const v = last ? { x: (it.x - last.x) / dt, z: (it.z - last.z) / dt } : lastV
      const kick = (now, was) => Math.max(-9, Math.min(9, now - was)) * 0.9
      p.vx -= kick(v.x, lastV.x)
      p.vz -= kick(v.z, lastV.z)
      last = { x: it.x, z: it.z }
      lastV = v
      // Watching something, the pupil is pulled toward it. Otherwise it just falls.
      const goal = { x: 0, z: room }
      if (watching) {
        const dx = watching.x - it.x, dz = watching.z - it.z, far = Math.hypot(dx, dz)
        const out = room * Math.min(1, far / (r * 1.3)) / Math.max(far, 0.001)
        Object.assign(goal, { x: dx * out, z: dz * out })
        p.vx += (goal.x - p.x) * 260 * dt
        p.vz += (goal.z - p.z) * 260 * dt
      } else p.vz += 120 * dt
      const drag = Math.exp(-(watching ? 22 : 1.1) * dt)
      p.vx *= drag; p.vz *= drag
      p.x += p.vx * dt; p.z += p.vz * dt
      const d = Math.hypot(p.x, p.z)
      if (d > room) {                               // roll around the rim, losing a little each bounce
        const nx = p.x / d, nz = p.z / d, out = p.vx * nx + p.vz * nz
        p.x = nx * room; p.z = nz * room
        if (out > 0) { p.vx -= nx * out * 1.45; p.vz -= nz * out * 1.45 }
      }
      show(it)
      const resting = Math.hypot(goal.x - p.x, goal.z - p.z) < (watching ? 0.006 : 0.01) && Math.hypot(p.vx, p.vz) < (watching ? 0.2 : 2.4)
      if (resting) { p.vx = p.vz = 0; p.x = goal.x; p.z = goal.z; show(it) }
      return !resting
    },
  }
}

// ─── Kitchen timer ──────────────────────────────────────────────────────────
function timer(lit) {
  const R = 2.7
  const { map } = canvasTexture(6, 6, 100, ctx => {
    ctx.fillStyle = '#f3eee4'; ctx.fillRect(0, 0, 6, 6)
    ctx.translate(3, 3); ctx.fillStyle = ctx.strokeStyle = '#3d352e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = '600 0.5px Inter, sans-serif'
    for (let i = 0; i < 60; i++) {
      const a = i * 6 * Math.PI / 180, long = i % 5 === 0
      ctx.lineWidth = long ? 0.06 : 0.03
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * 2.45, -Math.cos(a) * 2.45); ctx.lineTo(Math.sin(a) * (long ? 2.22 : 2.32), -Math.cos(a) * (long ? 2.22 : 2.32)); ctx.stroke()
      if (i % 10 === 0) ctx.fillText(String(i), Math.sin(a) * 1.86, -Math.cos(a) * 1.86)
    }
  })
  const face = lit(new THREE.MeshPhysicalMaterial({ map, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.2 }))
  const body = solid(new THREE.CylinderGeometry(R, R * 1.05, 1.3, 24).translate(0, 0.65, 0), plastic(lit, '#c8452f'))
  const disc = at(solid(flat(new THREE.CircleGeometry(R * 0.93, 24)), face), 0, 1.31, 0)
  const geo = disc.geometry, pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) geo.attributes.uv.setXY(i, pos.getX(i) / 6 + 0.5, 0.5 - pos.getZ(i) / 6)
  const knob = group(
    solid(new THREE.CylinderGeometry(1.15, 1.25, 0.7, 16).translate(0, 0.35, 0), plastic(lit, '#f3eee4')),
    solid(new THREE.BoxGeometry(0.42, 0.6, 2.5).translate(0, 0.85, 0), plastic(lit, '#c8452f')),
    solid(new THREE.BoxGeometry(0.16, 0.1, 0.8).translate(0, 1.16, -0.75), plastic(lit, '#f3eee4')))
  knob.position.y = 1.3
  const object = new THREE.Group(), inner = group(body, disc, knob)
  object.add(inner)

  let minutes = 0, from = null, ringing = 0
  const turn = () => { knob.rotation.y = -minutes * 6 * Math.PI / 180 }
  const angle = p => Math.atan2(p.x, -p.z) * 180 / Math.PI
  return {
    object, width: R * 2.1, height: R * 2.1, thickness: 1.9,
    hold(p) {
      if (Math.hypot(p.x, p.z) > 1.7) return false
      from = angle(p); ringing = 0
      return true
    },
    drag(p) {
      const now = angle(p)
      minutes = Math.max(0, Math.min(58, minutes + (((now - from + 540) % 360) - 180) / 6))
      from = now
      turn()
    },
    letGo() { from = null },
    tap(p) { if (Math.hypot(p.x, p.z) <= 1.7) minutes = Math.min(58, minutes + 5) },
    step(dt) {
      if (from === null && minutes > 0) {           // one "minute" a second, so nobody has to wait
        const before = minutes
        minutes = Math.max(0, minutes - dt)
        // It ticks: the knob jumps four times a second instead of gliding.
        knob.rotation.y = -Math.ceil(minutes * 4) / 4 * 6 * Math.PI / 180
        if (!minutes && before) ringing = 1.3
      }
      ringing = Math.max(0, ringing - dt)
      inner.position.x = Math.sin(ringing * 95) * 0.09 * Math.min(1, ringing * 3)
      inner.rotation.y = Math.sin(ringing * 80) * 0.07 * Math.min(1, ringing * 3)
      return minutes > 0 || ringing > 0
    },
  }
}

// ─── Fortune ball ───────────────────────────────────────────────────────────
// Seen from straight above: a black ball with a window in the top, and in the
// window a die floating in dark ink. A tap sinks it and brings up another face.
const ANSWERS = [
  'Yes', 'Nope', 'Certainly', 'Not today', 'Probably', 'Doubtful', 'Go for it', 'Sleep on it', 'It is known', 'Ha. No.',
  'Yes, weirdly', 'No, but nicely', 'Ask the moon', 'Outlook soft', 'Signs say soup', 'Ask again after coffee',
  'The fridge says yes', 'Ask a googly eye', 'Unclear. Tap harder', 'Only on a Tuesday',
]
function eightBall(lit) {
  const R = 2.1, WINDOW = R * 0.68, PX = 128
  const dome = [[0, 0], [R * 0.96, 0], [R, 0.25], [R, 0.7], [R * 0.93, 1.1], [R * 0.78, 1.42], [WINDOW + 0.12, 1.62], [0, 1.62]].map(p => new THREE.Vector2(...p))
  const body = solid(new THREE.LatheGeometry(dome, 20), lit(new THREE.MeshPhysicalMaterial({ color: '#0a090c', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 })))
  const { map, ctx } = canvasTexture(1, 1, PX, () => {})
  const glass = at(new THREE.Mesh(flat(new THREE.CircleGeometry(WINDOW, 20)), lit(new THREE.MeshStandardMaterial({ map, roughness: 0.3 }))), 0, 1.63, 0)
  glass.receiveShadow = true
  const rim = at(solid(new THREE.TorusGeometry(WINDOW, 0.07, 4, 20).rotateX(Math.PI / 2), lit(new THREE.MeshStandardMaterial({ color: '#3a3640' }))), 0, 1.63, 0)

  let said = ANSWERS[Math.floor(Math.random() * ANSWERS.length)], next = null
  let up = 1                                    // how far the die has risen to the glass, 0 to 1
  let turn = 0.2, wobble = 0
  function draw() {
    ctx.fillStyle = '#070a1c'; ctx.fillRect(0, 0, 1, 1)
    const rise = up * up * (3 - 2 * up)
    ctx.save()
    ctx.translate(0.5, 0.5)
    ctx.rotate(turn + (1 - rise) * 0.9 + Math.sin(wobble * 9) * 0.05 * wobble)
    ctx.scale(0.55 + 0.45 * rise, 0.55 + 0.45 * rise)
    ctx.globalAlpha = rise
    ctx.fillStyle = '#2f43c9'                    // the die's face, a triangle
    ctx.beginPath(); ctx.moveTo(0, -0.46); ctx.lineTo(0.43, 0.3); ctx.lineTo(-0.43, 0.3); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#eef0ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const words = said.split(' '), lines = []
    for (const w of words) {                     // short lines, widening toward the base
      const last = lines.length - 1
      if (last >= 0 && (lines[last] + ' ' + w).length <= 6 + last * 3) lines[last] += ' ' + w
      else lines.push(w)
    }
    const tall = Math.min(0.17, 0.44 / lines.length)
    ctx.font = `700 ${tall}px Inter, sans-serif`
    lines.forEach((line, n) => ctx.fillText(line.toUpperCase(), 0, 0.1 + (n - (lines.length - 1) / 2) * tall * 1.1, 0.26 + n * 0.17 + (lines.length === 1 ? 0.2 : 0)))
    ctx.restore()
    map.needsUpdate = true
  }
  draw()
  const object = group(body, glass, rim)
  return {
    object, width: R * 2, height: R * 2, thickness: 1.7,
    // Shaken: this answer sinks, and another floats up.
    tap() {
      do next = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]; while (next === said)
    },
    step(dt) {
      if (next) {                                // sinking
        up = Math.max(0, up - dt * 3.2)
        if (!up) { said = next; next = null; turn = (Math.random() - 0.5) * 0.7; wobble = 1 }
      } else if (up < 1) up = Math.min(1, up + dt * 1.5)
      else if (wobble > 0) wobble = Math.max(0, wobble - dt * 0.9)
      else return false
      draw()
      return true
    },
  }
}

// ─── Words ──────────────────────────────────────────────────────────────────
function word(lit, { text }) {
  const H = 1.15, THICK = 0.42                 // cut from thick magnet sheet: a printed face on dark rubber
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = '500 80px Georgia, serif'
  const W = probe.measureText(text).width / 80 * 0.78 + 0.5
  const { map } = canvasTexture(W, H, 110, (c, w, h) => {
    c.fillStyle = '#f6f2e9'; c.fillRect(0, 0, w, h)
    c.fillStyle = '#26211d'; c.font = '500 0.78px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'
    c.fillText(text, w / 2, 0.8)
  })
  const print = at(solid(flat(new THREE.PlaneGeometry(W, H)), lit(new THREE.MeshStandardMaterial({ map, roughness: 0.6 }))), 0, THICK + 0.005, 0)
  print.castShadow = false                      // the tile under it already does
  const object = group(
    solid(new THREE.BoxGeometry(W, THICK, H).translate(0, THICK / 2, 0), lit(new THREE.MeshStandardMaterial({ color: '#4a4039', roughness: 0.8 }))),
    print)
  return { object, width: W, height: H, thickness: THICK + 0.01 }
}

const BUILDERS = { googlyEye, timer, word, eightBall }
export const buildKnickknack = (spec, lit) => BUILDERS[spec.kind](lit, spec)
