import { Pile, restOn, SLIDE, toLocal, topOf, toWorld } from './pile.js'
import { frontAt, settleOn } from './stacking.js'

// Things stuck to a fridge door. Like the pile, with "down" turned to point
// along the door: photos hang and swing from their magnet, and magnets jump
// the last bit to the steel.

const HAND = 4.4               // how far something in the hand is from the door, cm
const SNAP = 34                // how fast a magnet jumps back on
const STUCK = { pull: 95, calm: 6.5 }           // swinging on the door, where the paper drags on it
// In the hand, the far side of a thing trails behind the fingers: how far it
// leans, in radians, when the hand speeds up and when it just keeps moving.
// `at` is the hand's speed-up (cm/s each second) or speed (cm/s) that gets most
// of the way there. More than that adds little, however hard it is flung.
const TRAIL = { jolt: { most: 0.3, at: 800 }, drag: { most: 0.16, at: 130 } }
const GRAVITY = 981
const FLAT = { y: 0, sx: 0, sz: 0 }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

export class Door extends Pile {
  // photos: { id, sheet, solidAt, magnet }, things: { id, width, height, thickness }
  constructor(photos, things) {
    super([...photos, ...things])
    for (const it of this.items.values()) {
      if (it.sheet) it.sheet.curl = it.sheet.rest.slice()      // how it would lie with nothing on it
      else Object.assign(it, { reach: Math.hypot(it.width, it.height) / 2 + 0.3, y: 0, vy: 0, sx: 0, sz: 0, rest: FLAT })
      it.lean = 0
    }
    this.area = { x: 22, top: -20, bottom: 21 }
  }

  arrange(places) {
    this.order = Object.keys(places)
    for (const it of this.items.values()) it.away = !(it.id in places)      // not on the door in this layout
    this.held = null
    for (const id of this.order) {
      const { x, z, r } = places[id]
      const it = this.items.get(id)
      Object.assign(it, { x, z, r: r * Math.PI / 180, lean: r * Math.PI / 180, vx: 0, vz: 0, vr: 0, glide: null, swinging: false, on: undefined })
    }
    this.drape()
    for (const it of this.items.values()) {
      if (it.sheet) it.sheet.snap()
      else Object.assign(it, it.rest, { vy: 0 })
    }
  }

  glideTo(places) {
    super.glideTo(places)
    for (const it of this.items.values()) it.on = undefined     // worked out again once it arrives
    for (const id of this.order) {
      const it = this.items.get(id)
      it.lean = it.glide.r1
      it.swinging = false
    }
  }

  // ─── Stickers ───────────────────────────────────────────────────────────
  // A googly eye sticks to whatever it is put on and goes where that goes.
  // `on` is { it, x, z, r }: the thing, and the eye's place on it.

  // What is right under the middle of a sticker, if anything.
  stick(eye) {
    eye.on = null
    for (const id of this.order.slice(0, this.order.indexOf(eye.id)).reverse()) {
      const it = this.items.get(id), p = toLocal(it, eye.x, eye.z)
      const paper = it.sheet && it.solidAt(p.x / it.sheet.width + 0.5, p.z / it.sheet.height + 0.5)
      if (topOf(it, eye.x, eye.z) < 0 || (it.sheet && !paper)) continue
      eye.on = { it, ...p, r: eye.r - it.r }
      return
    }
  }

  stickers(it) {                             // everything stuck to it, and to those things
    return this.order.map(id => this.items.get(id)).filter(e => e.on?.it === it).flatMap(e => [e, ...this.stickers(e)])
  }

  inHand(it) {
    return it === this.held?.it || (!!it.on && this.inHand(it.on.it))
  }

  // Bring something to the front, with whatever is stuck to it on top.
  raise(id) {
    const moved = [id, ...this.stickers(this.items.get(id)).map(e => e.id)]
    this.order = [...this.order.filter(o => !moved.includes(o)), ...moved]
  }

  drape() {
    const out = this.order.map(id => this.items.get(id)).filter(it => !this.inHand(it))
    const pressed = this.tip && this.items.get(this.tip.id)
    out.forEach((it, n) => { if (it.sheet) pinDown(it, out.slice(n + 1).filter(o => o.on?.it !== it), it === pressed ? this.tip : null) })
    super.drape()
  }

  // Something narrow, a crayon's tip, pushes on a sheet at x, z from its middle. No id: it has lifted off.
  press(id, x, z) { this.tip = id === undefined ? null : { id, x, z } }

  pick(ray, missed = () => false) {
    const at = level => {
      const t = (level - ray.origin.y) / ray.direction.y
      return [ray.origin.x + ray.direction.x * t, ray.origin.z + ray.direction.z * t]
    }
    for (const id of [...this.order].reverse()) {
      const it = this.items.get(id)
      if (!it.sheet) {
        const p = toLocal(it, ...at(it.y + it.thickness))
        if (Math.abs(p.x) < it.width / 2 + 0.2 && Math.abs(p.z) < it.height / 2 + 0.2 && !missed(id)) return { id, ...p }
        continue
      }
      const { sheet } = it
      const p = toLocal(it, ...at(sheet.y[sheet.count >> 1]))
      const onMagnet = Math.hypot(p.x - it.magnet.x, p.z - it.magnet.z) < it.magnet.radius
      if (onMagnet || (sheet.topAt(p.x, p.z, sheet.y) >= 0 && it.solidAt(p.x / sheet.width + 0.5, p.z / sheet.height + 0.5))) return { id, ...p }
    }
    return null
  }

  // Where a ray meets the front of a thing, measured from its middle.
  pointOn(id, ray) {
    const it = this.items.get(id)
    const t = (it.y + it.thickness - ray.origin.y) / ray.direction.y
    return toLocal(it, ray.origin.x + ray.direction.x * t, ray.origin.z + ray.direction.z * t)
  }

  // Give something a nudge, as if it had been flicked.
  flick(id) {
    const it = this.items.get(id)
    it.swinging = true
    it.vr += (Math.random() < 0.5 ? -1 : 1) * (it.pins > 1 ? 0.8 : 5)     // held by two magnets, it can only twitch
  }

  release() {
    const { it } = this.held
    this.held = null
    it.swinging = true
    if (it.sticker) it.on = undefined
    it.vx = it.vz = 0
  }

  grab(hit) {
    const own = this.items.get(hit.id)
    if (own.sticker) own.on = null           // peeled off
    this.raise(hit.id)
    const order = this.order
    super.grab(hit)
    this.order = order
    const { it } = this.held
    it.swinging = false
    // A print will hang a little crooked, never twice the same. Deciding that
    // now, not on release, is what lets the preview be true.
    if (it.sheet) it.lean = (Math.random() - 0.5) * 0.14
  }

  // Exactly where the held thing will come to rest if it is let go now.
  landing() {
    const { it } = this.held, pin = it.magnet ?? { x: 0, z: 0 }
    const at = toWorld(it, pin.x, pin.z), from = toWorld({ x: 0, z: 0, r: it.lean }, pin.x, pin.z)
    const pose = { x: at.x - from.x, z: at.z - from.z, r: it.lean }
    return { ...pose, ...(it.sheet ? { ...FLAT, y: 0.2 } : restOn(it, pose, this.resting)) }
  }

  step(dt) {
    let moving = false
    const here = [...this.items.values()].filter(it => !it.away)
    for (const it of here) {
      if (it === this.held?.it) { this.carry(dt); moving = true }
      else if (it.glide) { glide(it, dt); moving = true }
      else if (it.swinging) { swing(it, dt); moving = true }
    }
    const eyes = this.order.map(id => this.items.get(id)).filter(it => it.sticker)
    for (const eye of eyes) {
      if (eye.on === undefined && !eye.glide && !eye.swinging) this.stick(eye)
      if (!eye.on || eye.swinging) continue
      const { it, x, z, r } = eye.on
      Object.assign(eye, toWorld(it, x, z), { r: it.r + r, lean: it.r + r })
    }
    this.drape()
    for (const it of here) {
      if (it.on && (this.inHand(it) || it.on.it.busy)) continue      // placed below, once its carrier is
      const held = it === this.held?.it
      if (it.sheet) {
        if (!held) follow(it)
        it.busy = it.sheet.settle(dt)
        if (it.busy) moving = true
        continue
      }
      const goal = held ? HAND : it.rest.y + (it.glide ? Math.sin(Math.PI * clamp(it.glide.t, 0, 1)) * 1.6 : 0)
      const k = held ? 16 : SNAP, gap = it.y - goal
      const push = (it.vy + k * gap) * dt, decay = Math.exp(-k * dt)
      it.y = goal + (gap + push) * decay
      it.vy = (it.vy - k * push) * decay
      // One edge lands first and the rest tips down after it.
      const { sx, sz } = held ? FLAT : it.rest, tip = 1 - Math.exp(-dt * (held ? 12 : 22))
      it.sx += (sx - it.sx) * tip
      it.sz += (sz - it.sz) * tip
      it.busy = Math.abs(it.y - goal) > 0.002 || Math.abs(it.sx - sx) + Math.abs(it.sz - sz) > 0.002
      if (it.busy) moving = true
    }
    // While its carrier is moving, a sticker lies on it exactly as it is now.
    for (const eye of eyes) {
      if (!eye.on) continue
      const { it, x, z } = eye.on
      if (!this.inHand(eye) && !it.busy) continue
      const front = it.sheet ? (a, b) => it.sheet.topAt(a, b, it.sheet.y) : (a, b) => frontAt({ relief: it.relief, rest: it }, a, b)
      const c = Math.cos(eye.on.r), s = Math.sin(eye.on.r)
      // Measured from the surface at its middle, since a held thing is far from the door.
      const middle = Math.max(0, front(x, z))
      const lie = settleOn(eye.relief.feet, (a, b) => {
        const h = front(x + a * c + b * s, z - a * s + b * c)
        return h < 0 ? 0 : h - middle + 1
      })
      Object.assign(eye, { y: lie.y + middle - 1, sx: lie.sx, sz: lie.sz, vy: 0, busy: true })
    }
    return moving
  }

  // The held thing hangs from the fingers and swings as the hand moves.
  carry(dt) {
    const h = this.held, { it } = h, { area } = this
    const { sheet } = it
    const level = sheet ? Math.max(0, sheet.topAt(h.gx, h.gz, sheet.y)) : it.y + it.thickness
    const t = (level - h.ray.origin.y) / h.ray.direction.y
    const tall = (sheet ?? it).height / 2
    const grip = toWorld({ x: 0, z: 0, r: it.r }, h.gx, h.gz)
    const x = clamp(h.ray.origin.x + h.ray.direction.x * t - grip.x, -area.x, area.x)
    const z = clamp(h.ray.origin.z + h.ray.direction.z * t - grip.z, area.top + Math.min(tall, 5), area.bottom - Math.min(tall, 5))
    const ease = 1 - Math.exp(-dt * 28)
    const vx = (x - it.x) * ease / dt, vz = (z - it.z) * ease / dt
    const jolt = [(vx - it.vx) * 20, (vz - it.vz) * 20]
    it.vx += (vx - it.vx) * (1 - Math.exp(-dt * 20))
    it.vz += (vz - it.vz) * (1 - Math.exp(-dt * 20))

    // From the fingers to its middle. Held by the top, the bottom trails. Held by
    // the bottom, the top does. Held by the middle, nothing has far to swing.
    const mx = -grip.x, mz = -grip.z, arm = Math.hypot(mx, mz), { width, height } = sheet ?? it
    const reach = Math.max(arm, Math.hypot(width, height) * 0.3)
    const trail = (a, v) => TRAIL.jolt.most * Math.tanh(a / TRAIL.jolt.at) + TRAIL.drag.most * Math.tanh(v / TRAIL.drag.at)
    const push = (mx * trail(jolt[1], it.vz) - mz * trail(jolt[0], it.vx)) / reach
    // It swings as fast as a real one that size would, and always settles upright,
    // even held by the bottom, because nobody wants their photo to flip over.
    const spring = clamp(GRAVITY * arm / ((width ** 2 + height ** 2) / 12 + arm ** 2), 55, 130)
    const upright = sheet ? 0 : it.lean
    it.vr += ((upright + push - it.r) * spring - it.vr * 0.64 * Math.sqrt(spring)) * dt
    const r = it.r + it.vr * dt
    const after = toWorld({ x: 0, z: 0, r }, h.gx, h.gz)     // swing about the fingers
    it.x += vx * dt + grip.x - after.x
    it.z += vz * dt + grip.z - after.z
    it.r = r

    if (!sheet) return
    // Air pushes on the moving sheet, and its free end bends and trails.
    const blow = clamp(Math.hypot(it.vx, it.vz) * 0.0012, 0, 0.06) * sheet.flimsy
    for (let i = 0; i < sheet.count; i++) {
      const d = Math.hypot(sheet.px[i] - h.gx, sheet.pz[i] - h.gz)
      sheet.target[i] = HAND + sheet.rest[i] * 1.2 - Math.min(2.2, 0.009 * sheet.flimsy * d * d) + blow * d
      sheet.pull[i] = 18 / (1 + 0.16 * sheet.flimsy * d)
    }
  }
}

// Paper is flat under every magnet on it, its own or one dropped on top, and
// lifts off the door further from them. It is flat under a tip pressing on it too.
function pinDown(it, above, press) {
  const { sheet, magnet } = it
  const pins = [magnet.relief.feet.map(([x, z]) => [x + magnet.x, z + magnet.z])]
  for (const b of above) {
    const hard = b.sheet ? { ...toWorld(b, b.magnet.x, b.magnet.z), r: b.r, relief: b.magnet.relief, reach: b.magnet.radius } : b
    if (Math.hypot(hard.x - it.x, hard.z - it.z) > hard.reach + sheet.reach) continue
    const feet = hard.relief.feet.map(([x, z]) => { const w = toWorld(hard, x, z); const p = toLocal(it, w.x, w.z); return [p.x, p.z] })
      .filter(([x, z]) => Math.abs(x) < sheet.width / 2 && Math.abs(z) < sheet.height / 2)
    if (feet.length) pins.push(feet)
  }
  it.pins = pins.length
  if (press) pins.push([[press.x, press.z]])
  const key = pins.map(p => `${p.length}:${p[0][0].toFixed(2)},${p[0][1].toFixed(2)},${p.at(-1)[0].toFixed(2)}`).join('|')
  if (key === it.pinKey) return
  it.pinKey = key
  const points = pins.flat()
  for (let i = 0; i < sheet.count; i++) {
    let near = Infinity
    for (const [x, z] of points) near = Math.min(near, (sheet.px[i] - x) ** 2 + (sheet.pz[i] - z) ** 2)
    const free = Math.max(0, Math.sqrt(near) - 0.25)
    sheet.rest[i] = sheet.curl[i] * Math.min(1, free / 5) + 0.011 * sheet.flimsy * free ** 1.75
  }
}

// The paper at the magnet snaps on with it; the far end flaps after.
function follow({ sheet, magnet }) {
  for (let i = 0; i < sheet.count; i++) {
    const d = Math.hypot(sheet.px[i] - magnet.x, sheet.pz[i] - magnet.z)
    sheet.pull[i] = SNAP / (1 + 0.28 * sheet.flimsy * d)
  }
}

function swing(it, dt) {
  const { pull, calm } = STUCK
  const pin = it.magnet ?? { x: 0, z: 0 }
  const before = toWorld(it, pin.x, pin.z)
  it.vr = (it.vr - (it.r - it.lean) * pull * dt) * Math.exp(-calm * dt)
  it.r += it.vr * dt
  const after = toWorld(it, pin.x, pin.z)
  it.x += before.x - after.x
  it.z += before.z - after.z
  if (Math.abs(it.vr) < 0.02 && Math.abs(it.r - it.lean) < 0.003) {
    it.vr = 0
    it.swinging = false
  }
}

function glide(it, dt) {
  const g = it.glide
  g.t += dt / SLIDE
  const t = clamp(g.t, 0, 1), e = t * t * (3 - 2 * t)
  it.x = g.x0 + (g.x1 - g.x0) * e
  it.z = g.z0 + (g.z1 - g.z0) * e
  it.r = g.r0 + (g.r1 - g.r0) * e
  if (g.t >= 1) it.glide = null
}
