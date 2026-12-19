import * as THREE from 'three'
import { fluid } from './fluid.js'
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

// ─── Pomodoro timer ─────────────────────────────────────────────────────────
// A chunky clockwork timer in the radio's family: a cream case, a dark face, and
// one big dial. Wind the dial to a number of minutes and let go: it counts them
// down, really, rings, and then counts five of rest. A tap winds it to 25, or
// stops it. Two lamps say which it is doing, and the dial's pointer how long is left.
const WORK = 25, REST = 5                      // minutes
const SWEEP = 300                              // degrees the dial turns from 0 to WORK
const KEPT = 'fridge-timer'                    // where a running timer is remembered, so a reload does not stop it
function timer(lit) {
  const W = 6.4, H = 7.5, DEEP = 1.5, DIAL = 0.5            // the dial sits below the middle, under the lamps
  const mat = props => lit(new THREE.MeshStandardMaterial(props))
  const cream = mat({ color: '#d8cba8' }), dark = mat({ color: '#2f2a25' }), chrome = mat({ color: '#f1e6d2', metalness: 1 }), red = plastic(lit, '#b5482f')
  const { map } = canvasTexture(W, H, 64, ctx => {
    ctx.fillStyle = '#d8cba8'; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#39332d'; ctx.fillRect(0.4, 0.4, W - 0.8, H - 0.8)
    ctx.fillStyle = ctx.strokeStyle = '#d8cba8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = '700 0.42px Inter, sans-serif'
    ctx.fillText('WORK', 2.0, 1.2); ctx.fillText('REST', W - 2.0, 1.2)
    ctx.translate(W / 2, H / 2 + DIAL)
    ctx.font = '700 0.46px Inter, sans-serif'
    for (let m = 0; m <= WORK; m++) {                          // a mark for every minute, a number every five
      const a = m / WORK * SWEEP * Math.PI / 180, long = m % 5 === 0
      ctx.lineWidth = long ? 0.09 : 0.045
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * 2.02, -Math.cos(a) * 2.02); ctx.lineTo(Math.sin(a) * (long ? 2.32 : 2.2), -Math.cos(a) * (long ? 2.32 : 2.2)); ctx.stroke()
      if (long) ctx.fillText(String(m), Math.sin(a) * 2.68, -Math.cos(a) * 2.68)
    }
  })
  const box = new THREE.BoxGeometry(W, DEEP, H).translate(0, DEEP / 2, 0), uv = box.attributes.uv, pos = box.attributes.position
  for (let n = 0; n < pos.count; n++) uv.setXY(n, pos.getX(n) / W + 0.5, 0.5 - pos.getZ(n) / H)
  const body = solid(box, mat({ map }))
  const lip = solid(new THREE.BoxGeometry(W + 0.3, 0.5, 0.4).translate(0, DEEP / 2 + 0.1, -H / 2 - 0.1), cream)
  // The dial, built like the radio's knobs, only bigger.
  const dial = group(
    solid(new THREE.CylinderGeometry(1.75, 1.82, 0.22, 20).translate(0, 0.11, 0), dark),
    solid(new THREE.CylinderGeometry(1.3, 1.58, 0.95, 14).translate(0, 0.69, 0), red),
    solid(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 14).translate(0, 1.2, 0), chrome),
    solid(new THREE.BoxGeometry(0.2, 0.07, 0.95).translate(0, 1.21, -0.95), cream),
    solid(new THREE.BoxGeometry(0.2, 0.5, 0.1).translate(0, 0.45, -1.62), cream))
  dial.position.set(0, DEEP, DIAL)
  // Two lamps, lit from inside.
  const lamp = (x, off) => at(new THREE.Mesh(flat(new THREE.CircleGeometry(0.24, 10)), new THREE.MeshBasicMaterial({ color: off })), x, DEEP + 0.02, -H / 2 + 1.2)
  const working = lamp(-W / 2 + 0.85, '#3a1410'), resting = lamp(W / 2 - 0.85, '#16301c')
  const object = new THREE.Group(), inner = group(body, lip, dial, working, resting)
  object.add(inner)

  // What it is doing. `until` is the clock time the phase ends at.
  let phase = null, until = 0                    // null, 'work' or 'rest'
  let wound = 0, from = null, notch = 0          // minutes on the dial while a hand is winding it
  let shown = 0, ringing = 0, beat = null, even = false
  let hooks = {}
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT))
    if (kept && kept.until > Date.now() && (kept.phase === 'work' || kept.phase === 'rest')) ({ phase, until } = kept)
  } catch { /* unreadable or blocked: it starts stopped */ }
  const keep = () => { try { phase ? localStorage.setItem(KEPT, JSON.stringify({ phase, until })) : localStorage.removeItem(KEPT) } catch { /* private window */ } }
  const left = () => Math.max(0, (until - Date.now()) / 60000)
  const light = () => {
    working.material.color.set(phase === 'work' ? '#ff5a36' : '#3a1410')
    resting.material.color.set(phase === 'rest' ? '#6dff8a' : '#16301c')
  }
  function begin(to, minutes) {
    phase = to
    until = Date.now() + minutes * 60000
    keep(); light(); run()
  }
  function stop() {
    phase = null
    clearInterval(beat); beat = null
    keep(); light()
    hooks.wake?.()
  }
  // Once a second while it runs: a tick, and a look at the time.
  function run() {
    clearInterval(beat)
    beat = setInterval(() => {
      if (!phase) return
      if (left() > 0) { hooks.tick?.(even = !even); hooks.wake?.(); return }
      ringing = 2.4
      hooks.ring?.()
      hooks.finished?.(phase)
      if (phase === 'work') begin('rest', REST)
      else stop()
      hooks.wake?.()
    }, 1000)
  }
  if (phase) { light(); run() }
  const angle = p => Math.atan2(p.x, -(p.z - DIAL)) * 180 / Math.PI
  const onDial = p => Math.hypot(p.x, p.z - DIAL) < 1.9
  return {
    object, width: W, height: H, thickness: DEEP + 1.25,
    // Who to tell: tick(even), crank(), ring(), started(minutes), finished(phase), wake().
    listen(to) { hooks = to },
    dispose() { clearInterval(beat) },
    hold(p) {
      if (!onDial(p)) return false
      from = angle(p)
      wound = phase === 'work' ? left() : 0
      notch = Math.round(wound)
      ringing = 0
      return true
    },
    drag(p) {
      const now = angle(p)
      wound = Math.max(0, Math.min(WORK, wound + (((now - from + 540) % 360) - 180) / (SWEEP / WORK)))
      from = now
      if (Math.round(wound) !== notch) { notch = Math.round(wound); hooks.crank?.() }
    },
    letGo() {
      if (from === null) return
      from = null
      if (notch > 0) { begin('work', notch); hooks.started?.(notch) }
      else stop()
    },
    // A tap on the dial: wound to the full 25 if it was stopped, and stopped if it was going.
    tap(p) {
      if (!onDial(p)) return
      hooks.crank?.()
      if (phase) stop()
      else { begin('work', WORK); hooks.started?.(WORK) }
    },
    step(dt) {
      const goal = from !== null ? wound : phase ? left() : 0
      const before = shown
      shown += (goal - shown) * Math.min(1, dt * (from !== null ? 30 : 9))
      if (Math.abs(goal - shown) < 0.002) shown = goal
      dial.rotation.y = -shown / WORK * SWEEP * Math.PI / 180
      ringing = Math.max(0, ringing - dt)
      inner.position.x = Math.sin(ringing * 95) * 0.09 * Math.min(1, ringing * 3)
      inner.rotation.y = Math.sin(ringing * 80) * 0.06 * Math.min(1, ringing * 3)
      return shown !== before || shown !== goal || ringing > 0 || from !== null
    },
  }
}

// ─── Fortune ball ───────────────────────────────────────────────────────────
// Seen from straight above: a black ball with a window in the top, and in the
// window a die floating in dark ink. Shake it, by carrying it about, and the ink
// churns and hides the die. When it settles, another face has come up.
const ANSWERS = [
  'Yes', 'Nope', 'Certainly', 'Not today', 'Probably', 'Doubtful', 'Go for it', 'Sleep on it', 'It is known', 'Ha. No.',
  'Yes, weirdly', 'No, but nicely', 'Ask the moon', 'Outlook soft', 'Signs say soup', 'Ask again after coffee',
  'The fridge says yes', 'Ask a googly eye', 'Unclear. Tap harder', 'Only on a Tuesday',
]
function eightBall(lit) {
  const R = 2.7, WINDOW = R * 0.68, PX = 128, CELLS = 20
  const dome = [[0, 0], [R * 0.96, 0], [R, 0.25], [R, 0.8], [R * 0.93, 1.3], [R * 0.78, 1.7], [WINDOW + 0.12, 1.95], [0, 1.95]].map(p => new THREE.Vector2(...p))
  const body = solid(new THREE.LatheGeometry(dome, 20), lit(new THREE.MeshPhysicalMaterial({ color: '#0a090c', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 })))
  const { map, ctx } = canvasTexture(1, 1, PX, () => {})
  const glass = at(new THREE.Mesh(flat(new THREE.CircleGeometry(WINDOW, 20)), lit(new THREE.MeshStandardMaterial({ map, roughness: 0.3 }))), 0, 1.96, 0)
  glass.receiveShadow = true
  const rim = at(solid(new THREE.TorusGeometry(WINDOW, 0.08, 4, 20).rotateX(Math.PI / 2), lit(new THREE.MeshStandardMaterial({ color: '#3a3640' }))), 0, 1.96, 0)

  // The ink the die floats in (fluid.js). Moving the ball throws it about, and
  // while it is churning the die is lost in it. It clears as it settles.
  const inside = fluid(CELLS, CELLS), murk = document.createElement('canvas')
  murk.width = murk.height = CELLS
  const cloud = murk.getContext('2d'), dots = cloud.createImageData(CELLS, CELLS)

  let said = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]
  let up = 1                                    // how far the die has risen to the glass, 0 to 1
  let turn = 0.2, drift = { x: 0, z: 0 }
  let shaken = 0                                // how much shaking it has had since it last gave an answer
  let asked = false                             // it has been shaken enough to owe a new one
  let last = null, lastV = { x: 0, z: 0 }, churn = 0
  function draw() {
    ctx.globalAlpha = 1
    ctx.fillStyle = '#070a1c'; ctx.fillRect(0, 0, 1, 1)
    const rise = up * up * (3 - 2 * up)
    ctx.save()
    ctx.translate(0.5 + drift.x, 0.5 + drift.z)
    ctx.rotate(turn + (1 - rise) * 0.9)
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
    // The ink over it: bubbles and swirls, paler than the dark behind.
    const { ink } = inside
    for (let i = 0; i < ink.length; i++) {
      const y = CELLS - 1 - ((i / CELLS) | 0), x = i % CELLS, o = (y * CELLS + x) * 4      // the fluid's up is the picture's up
      const thick = Math.min(1, ink[i])
      dots.data[o] = 40 + 70 * thick; dots.data[o + 1] = 60 + 90 * thick; dots.data[o + 2] = 190 + 60 * thick; dots.data[o + 3] = 235 * thick
    }
    cloud.putImageData(dots, 0, 0)
    ctx.globalAlpha = 1
    ctx.drawImage(murk, 0, 0, 1, 1)
    map.needsUpdate = true
  }
  draw()
  const object = group(body, glass, rim)
  // Throws the ink about: du, dv in the fluid's cells a second, and how hard that was, 0 to 1 or so.
  function slosh(du, dv, hard) {
    inside.jolt(du, dv)
    for (let n = 0; n < 4; n++) {                // and it does not all go the same way
      const x = 3 + Math.random() * (CELLS - 6), y = 3 + Math.random() * (CELLS - 6)
      inside.shove(x, y, (Math.random() - 0.5) * 60 * hard, (Math.random() - 0.5) * 60 * hard, 2.5)
      inside.drop(x, y, 0.5 * hard, 2.4)
    }
    shaken += hard
    if (shaken > 1.6) asked = true
  }
  return {
    object, width: R * 2, height: R * 2, thickness: 2.05,
    // A tap is a small shake: enough for an answer, if you would rather not carry it about.
    tap() { slosh((Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, 1.7) },
    step(dt, it) {
      // Being moved is what shakes it: every change of speed goes into the ink, the other way.
      const v = last && dt > 0 ? { x: (it.x - last.x) / dt, z: (it.z - last.z) / dt } : lastV
      const ax = v.x - lastV.x, az = v.z - lastV.z, jerk = Math.hypot(ax, az)
      last = { x: it.x, z: it.z }; lastV = v
      if (jerk > 1.5) slosh(-ax * 0.9, az * 0.9, Math.min(1, jerk / 45) * 0.5)
      inside.step(Math.min(dt, 0.04), { thin: 0.9, slow: 1.6 })
      churn = inside.stir()
      const calm = churn < 0.35
      // While it churns the die stays down. Once it is still, the answer comes up: a new one if it was shaken enough.
      if (!calm) up = Math.max(0, up - dt * 4)
      else {
        if (asked && up < 0.05) {
          let next
          do next = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]; while (next === said)
          said = next; asked = false; shaken = 0; turn = (Math.random() - 0.5) * 0.7
        }
        if (!asked) up = Math.min(1, up + dt * 1.3)
        else up = Math.max(0, up - dt * 4)
      }
      drift.x += (Math.sin(performance.now() / 900) * 0.012 * (1 - up) - drift.x) * 0.1
      drift.z += (Math.cos(performance.now() / 700) * 0.012 * (1 - up) - drift.z) * 0.1
      draw()
      let left = 0
      for (const d of inside.ink) left = Math.max(left, d)
      return up < 1 || churn > 0.02 || left > 0.02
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
