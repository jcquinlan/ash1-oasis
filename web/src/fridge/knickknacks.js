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

// ─── Pomodoro timer ─────────────────────────────────────────────────────────
// A flip clock in the radio's family: a cream case, and four dark cards that
// show the minutes and seconds left. Press it and it counts 25 minutes down,
// really, rings, and then counts five of rest. Press it again to stop it. The
// wheel on its side sets the minutes, and two lamps say which it is doing.
const WORK = 25, REST = 5, MOST = 60           // minutes
const FLIP = 0.22                              // seconds a card takes to fall
const ROLL = 0.3                               // centimetres the wheel is rolled for each minute
const KEPT = 'fridge-timer'                    // where a running timer is remembered, so a reload does not stop it
function timer(lit) {
  const BW = 7, BH = 4.6, DEEP = 1.5                        // the case
  const BAR = 0.35, WHEEL = 0.45                            // how far the bar and the wheel stick out of it
  const W = BW + WHEEL, H = BH + BAR
  const CW = 1.2, CH = 2, CARDS = [-2.2, -0.85, 0.85, 2.2], ROW = -0.65  // the cards, and where they sit on the case
  const mat = props => lit(new THREE.MeshStandardMaterial(props))
  const cream = mat({ color: '#d8cba8' }), ribbed = mat({ color: '#2f2a25', flatShading: true })
  const { map } = canvasTexture(BW, BH, 64, ctx => {
    ctx.fillStyle = '#d8cba8'; ctx.fillRect(0, 0, BW, BH)
    ctx.fillStyle = '#39332d'; ctx.fillRect(0.35, BH / 2 + ROW - CH / 2 - 0.3, BW - 0.7, CH + 0.6)
    ctx.fillStyle = '#d8cba8'
    for (const z of [-0.4, 0.4]) { ctx.beginPath(); ctx.arc(BW / 2, BH / 2 + ROW + z, 0.12, 0, Math.PI * 2); ctx.fill() }
    ctx.fillStyle = '#39332d'; ctx.textBaseline = 'middle'
    ctx.font = '700 0.38px Inter, sans-serif'
    ctx.fillText('WORK', 1.9, 4); ctx.fillText('REST', 4.4, 4)
  })
  const box = new THREE.BoxGeometry(BW, DEEP, BH).translate(0, DEEP / 2, 0), uv = box.attributes.uv, pos = box.attributes.position
  for (let n = 0; n < pos.count; n++) uv.setXY(n, pos.getX(n) / BW + 0.5, 0.5 - pos.getZ(n) / BH)
  const body = solid(box, mat({ map }))
  const bar = solid(new THREE.BoxGeometry(BW * 0.7, DEEP * 0.7, 0.6).translate(0, DEEP * 0.35, -BH / 2 - BAR + 0.3), cream)
  const wheel = at(solid(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 12).rotateZ(Math.PI / 2), ribbed), BW / 2 + WHEEL - 0.25, DEEP - 0.45, ROW)
  // Two lamps, lit from inside.
  const lamp = (x, off) => at(new THREE.Mesh(flat(new THREE.CircleGeometry(0.22, 10)), new THREE.MeshBasicMaterial({ color: off })), x, DEEP + 0.02, 1.68)
  const working = lamp(-1.95, '#3a1410'), resting = lamp(0.55, '#16301c')

  // The cards. All ten digits are printed in a row on one sheet, and each half
  // of a card looks at half of one of them. A card is an upper half, a lower
  // half, and a flap that lies on the upper half until it falls onto the lower.
  const { map: digits } = canvasTexture(CW * 10, CH, 96, ctx => {
    ctx.fillStyle = '#26221e'; ctx.fillRect(0, 0, CW * 10, CH)
    ctx.fillStyle = '#e9dfc4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `700 ${CH * 0.8}px Inter, sans-serif`
    for (let d = 0; d < 10; d++) ctx.fillText(String(d), (d + 0.5) * CW, CH / 2 + 0.08)
    ctx.fillStyle = '#12100e'; ctx.fillRect(0, CH / 2 - 0.025, CW * 10, 0.05)
  })
  const paper = mat({ map: digits, roughness: 0.7, side: THREE.DoubleSide })
  const half = z => new THREE.Mesh(flat(new THREE.PlaneGeometry(CW, CH / 2)).translate(0, 0, z), paper)
  // Which digit a half shows, and how much of it: `far` and `near` are how high
  // up the digit its far and near edges are, from 0 at its foot to 1 at its top.
  function print(mesh, digit, far, near) {
    const uv = mesh.geometry.attributes.uv
    uv.setXY(0, digit / 10, far); uv.setXY(1, (digit + 1) / 10, far)
    uv.setXY(2, digit / 10, near); uv.setXY(3, (digit + 1) / 10, near)
    uv.needsUpdate = true
  }
  const cards = CARDS.map(x => {
    const card = { upper: half(-CH / 4), lower: half(CH / 4), flap: half(-CH / 4), is: null, to: null, t: 0 }
    card.flap.position.y = 0.01
    card.all = at(group(card.upper, card.lower, card.flap), x, DEEP + 0.02, ROW)
    return card
  })
  // Moves a card on toward a digit, and says whether it is still falling.
  function turn(card, digit, dt) {
    if (card.to === null) {
      if (card.is === digit) return false
      if (card.is === null) {                      // the first time, it is simply there
        for (const top of [card.upper, card.flap]) print(top, digit, 1, 0.5)
        print(card.lower, digit, 0.5, 0)
        card.is = digit
        return false
      }
      card.to = digit
      card.t = 0
      print(card.upper, digit, 1, 0.5)
    }
    // The flap carries the top of the old digit on its front and the bottom of
    // the new one on its back, so it changes over as it passes upright.
    card.t = Math.min(1, card.t + dt / FLIP)
    if (card.t < 0.5) print(card.flap, card.is, 1, 0.5)
    else print(card.flap, card.to, 0, 0.5)
    card.flap.rotation.x = card.t * Math.PI
    if (card.t < 1) return true
    print(card.lower, card.to, 0.5, 0)
    print(card.flap, card.to, 1, 0.5)
    card.flap.rotation.x = 0
    card.is = card.to
    card.to = null
    return false
  }

  // The case is a little off the middle, to leave room for the bar and the wheel.
  const inner = group(body, bar, wheel, working, resting, ...cards.map(card => card.all))
  const object = new THREE.Group().add(at(new THREE.Group().add(inner), -WHEEL / 2, 0, BAR / 2))

  // What it is doing. `until` is the clock time the phase ends at.
  let phase = null, until = 0                    // null, 'work' or 'rest'
  let set = WORK                                 // minutes the next round of work will be
  let wound = 0, from = null                     // minutes on the wheel while a finger is rolling it, and where that finger was
  let ringing = 0, pressed = 0, beat = null, even = false
  let hooks = {}
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT))
    if (kept && kept.until > Date.now() && (kept.phase === 'work' || kept.phase === 'rest')) ({ phase, until } = kept)
  } catch { /* unreadable or blocked: it starts stopped */ }
  const keep = () => { try { phase ? localStorage.setItem(KEPT, JSON.stringify({ phase, until })) : localStorage.removeItem(KEPT) } catch { /* private window */ } }
  const left = () => Math.max(0, (until - Date.now()) / 60000)
  // The four digits it should be showing: the time left, or the minutes it is set to.
  const reading = () => {
    const seconds = phase ? Math.ceil(left() * 60) : set * 60, m = Math.floor(seconds / 60), s = seconds % 60
    return [Math.floor(m / 10), m % 10, Math.floor(s / 10), s % 10]
  }
  const light = () => {
    working.material.color.set(phase === 'work' ? '#ff5a36' : '#3a1410')
    resting.material.color.set(phase === 'rest' ? '#6dff8a' : '#16301c')
  }
  function begin(to, minutes) {
    phase = to
    until = Date.now() + minutes * 60000
    keep(); light(); run()
    hooks.wake?.()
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
    }, 1000)
  }
  if (phase) { light(); run() }
  cards.forEach((card, n) => turn(card, reading()[n], 0))
  const onWheel = p => p.x > W / 2 - WHEEL - 0.7 && Math.abs(p.z - BAR / 2 - ROW) < 1.3
  return {
    object, width: W, height: H, thickness: DEEP + 0.4,
    // Who to tell: tick(even), crank(), ring(), started(minutes), finished(phase), wake().
    listen(to) { hooks = to },
    dispose() { clearInterval(beat) },
    // Only the wheel keeps the finger. Anywhere else, the clock is picked up like any other thing.
    hold(p) {
      if (!onWheel(p)) return false
      from = p.z
      wound = phase === 'work' ? Math.round(left()) : set
      return true
    },
    // Rolling the wheel up adds minutes: to the round under way, or else to the next one.
    drag(p) {
      const before = Math.round(wound)
      wound = Math.max(1, Math.min(MOST, wound + (from - p.z) / ROLL))
      from = p.z
      const minutes = Math.round(wound)
      if (minutes === before) return
      wheel.rotation.x -= (minutes - before) * 0.4
      hooks.crank?.()
      if (phase === 'work') { until = Date.now() + minutes * 60000; keep() }
      else set = minutes
    },
    letGo() { from = null },
    // A tap anywhere but the wheel presses the bar: it starts if it was stopped, and stops if it was going.
    tap(p) {
      if (onWheel(p)) return
      pressed = 0.15
      ringing = 0
      hooks.crank?.()
      if (phase) stop()
      else { begin('work', set); hooks.started?.(set) }
    },
    step(dt) {
      const now = reading()
      let falling = false
      cards.forEach((card, n) => { if (turn(card, now[n], dt)) falling = true })
      pressed = Math.max(0, pressed - dt)
      bar.position.z = pressed > 0 ? 0.2 : 0
      ringing = Math.max(0, ringing - dt)
      inner.position.x = Math.sin(ringing * 95) * 0.09 * Math.min(1, ringing * 3)
      inner.rotation.y = Math.sin(ringing * 80) * 0.06 * Math.min(1, ringing * 3)
      return falling || pressed > 0 || ringing > 0 || from !== null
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

const BUILDERS = { googlyEye, timer, word }
export const buildKnickknack = (spec, lit) => BUILDERS[spec.kind](lit, spec)
