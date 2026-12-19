import { frontAt, settleOn } from './stacking.js'

// The pile: where every sheet lies, what rests on what, and what happens when
// one is picked up. Pure motion, no drawing.

const HAND_HEIGHT = 5.2        // how far a picked-up print is raised, cm
// How paper comes down. It rocks, slides toward whichever edge is lower, drops
// faster while tipped than while flat, and rides a cushion of air at the end.
const FALL = {
  kick: 3.1,                   // how hard letting go tips the sheet, slope per second
  rock: 9.5,                   // speed of the rocking, radians per second
  calm: 0.9,                   // how fast the rocking dies out in the air
  sink: 3.8, tipped: 14,       // falling speed when flat, and what tipping adds, cm/s
  glide: 260, drag: 2.2,       // sideways pull of a tipped sheet, and what slows it
  cushion: 1.5,                // height where trapped air starts to hold it up, cm
}
const SMOOTHING = 18           // passes; more makes the paper stiffer over edges

export class Pile {
  // items: [{ id, sheet, solidAt }]
  constructor(items) {
    this.items = new Map(items.map(it => [it.id, { ...it, x: 0, z: 0, r: 0, vx: 0, vz: 0, vr: 0 }]))
    this.order = items.map(it => it.id)      // bottom first
    this.held = null
    this.bounds = { x: 20, z: 13 }           // half the patch of desk that prints must stay on
  }

  arrange(places) {
    this.order = Object.keys(places)
    for (const id of this.order) {
      const it = this.items.get(id)
      Object.assign(it, { vx: 0, vz: 0, vr: 0, glide: null, fall: null, x: places[id].x, z: places[id].z, r: places[id].r * Math.PI / 180 })
    }
    this.drape()
    for (const it of this.items.values()) it.sheet.snap()
  }

  // Slide everything to new places, lifting each print a little on the way.
  glideTo(places) {
    this.order = Object.keys(places)
    let behind = 0                               // only what has somewhere to go waits its turn, so the first sets off at once
    for (const id of this.order) {
      const it = this.items.get(id), p = places[id]
      const going = Math.hypot(p.x - it.x, p.z - it.z) > 0.05 || Math.abs(p.r * Math.PI / 180 - it.r) > 0.01
      it.fall = null
      it.glide = { t: going ? -behind++ * RIPPLE : 0, x0: it.x, z0: it.z, r0: it.r, x1: p.x, z1: p.z, r1: p.r * Math.PI / 180 }
    }
  }

  places() {
    return Object.fromEntries(this.order.map(id => {
      const { x, z, r } = this.items.get(id)
      return [id, { x: +x.toFixed(3), z: +z.toFixed(3), r: +(r * 180 / Math.PI).toFixed(2) }]
    }))
  }

  // The topmost print under a ray, and the point on it that was hit.
  pick(ray) {
    for (const id of [...this.order].reverse()) {
      const it = this.items.get(id), { sheet } = it
      let level = sheet.y[sheet.count >> 1] + sheet.thickness
      for (let pass = 0; pass < 2; pass++) {   // second pass uses the height actually hit
        const t = (level - ray.origin.y) / ray.direction.y
        const p = toLocal(it, ray.origin.x + ray.direction.x * t, ray.origin.z + ray.direction.z * t)
        const top = sheet.topAt(p.x, p.z, sheet.y)
        if (top < 0) break
        if (pass && it.solidAt(p.x / sheet.width + 0.5, p.z / sheet.height + 0.5)) return { id, ...p }
        level = top
      }
    }
    return null
  }

  grab({ id, x, z }) {
    const it = this.items.get(id)
    it.glide = it.fall = null
    it.vx = it.vz = it.vr = 0
    it.key = null                              // its shape is the hand's now, so work it out afresh later
    this.order = [...this.order.filter(o => o !== id), id]
    this.held = { it, gx: x, gz: z, ray: null, leanX: 0, leanZ: 0 }
  }

  point(ray) {
    this.held.ray = ray
  }

  release() {
    const { it } = this.held
    const speed = Math.hypot(it.vx, it.vz)
    const keep = speed > 1 ? Math.min(1, 45 / speed) * 0.5 : 0
    it.vx *= keep; it.vz *= keep; it.vr = Math.max(-3, Math.min(3, it.vr * keep))
    it.fall = startFall(it)
    this.held = null
  }

  // Advance time. Returns whether anything is still moving.
  step(dt) {
    let moving = false
    for (const it of this.items.values()) {
      if (it === this.held?.it) this.follow(dt)
      else if (it.glide) glide(it, dt)
      else if (it.fall) fall(it, dt, this.bounds)
      else if (it.vx || it.vz || it.vr) slide(it, dt, this.bounds)
      else continue
      moving = true
    }
    this.drape()
    for (const it of this.items.values()) {
      if (it.fall) holdUp(it)
      if (it !== this.held?.it) it.sheet.pull.fill(it.fall ? 34 : 17)
      if (it.sheet.settle(dt)) moving = true
    }
    return moving
  }

  follow(dt) {
    const h = this.held, { it } = h
    const { sheet } = it
    if (h.ray) {
      // Keep the pinched point under the cursor at whatever height it has now.
      const level = Math.max(0, sheet.topAt(h.gx, h.gz, sheet.y))
      const t = (level - h.ray.origin.y) / h.ray.direction.y
      const c0 = Math.cos(it.r), s0 = Math.sin(it.r)
      const tx = clamp(h.ray.origin.x + h.ray.direction.x * t - h.gx * c0 - h.gz * s0, this.bounds.x) + h.gx * c0 + h.gz * s0
      const tz = clamp(h.ray.origin.z + h.ray.direction.z * t + h.gx * s0 - h.gz * c0, this.bounds.z - sheet.height / 2) - h.gx * s0 + h.gz * c0
      const c = Math.cos(it.r), s = Math.sin(it.r)
      const ox = h.gx * c + h.gz * s, oz = -h.gx * s + h.gz * c
      const ease = 1 - Math.exp(-dt * 26)
      const mx = (tx - it.x - ox) * ease, mz = (tz - it.z - oz) * ease
      // Pulling a sheet by its edge swings the rest of it around behind.
      const reach = (sheet.width ** 2 + sheet.height ** 2) / 9
      const turn = (oz * mx - ox * mz) / (ox * ox + oz * oz + reach)
      it.r += turn
      const c2 = Math.cos(it.r), s2 = Math.sin(it.r)
      const nx = it.x + ox + mx - (h.gx * c2 + h.gz * s2)
      const nz = it.z + oz + mz - (-h.gx * s2 + h.gz * c2)
      const blend = 1 - Math.exp(-dt * 18)
      it.vx += ((nx - it.x) / dt - it.vx) * blend
      it.vz += ((nz - it.z) / dt - it.vz) * blend
      it.vr += (turn / dt - it.vr) * blend
      it.x = nx
      it.z = nz
    }
    // Air drag: the sheet trails behind the hand, its leading side up.
    const c = Math.cos(it.r), s = Math.sin(it.r)
    const clampLean = v => Math.max(-0.22, Math.min(0.22, v * 0.0028))
    const lx = clampLean(it.vx * c - it.vz * s), lz = clampLean(it.vx * s + it.vz * c)
    for (let i = 0; i < sheet.count; i++) {
      const dx = sheet.px[i] - h.gx, dz = sheet.pz[i] - h.gz
      const away = Math.hypot(dx, dz)
      // It hangs from the fingers, and the far side follows late, which is
      // what sends a wave through the sheet when the hand moves.
      const droop = Math.min(0.023 * sheet.flimsy * away * away, 2.6 + 0.12 * away)
      sheet.pull[i] = 19 / (1 + 0.13 * sheet.flimsy * away)
      sheet.target[i] = Math.max(0.5, HAND_HEIGHT + sheet.rest[i] * 0.8 - droop + lx * dx + lz * dz)
    }
  }

  inHand(it) {
    return it === this.held?.it
  }

  // Rest every sheet on the ones below it, bending over their edges.
  drape() {
    const below = []
    for (const id of this.order) {
      const it = this.items.get(id), { sheet } = it
      if (this.inHand(it)) continue
      if (!sheet) {                            // something hard: it just sits on what is under it
        if (changed(it, below.filter(b => Math.hypot(b.x - it.x, b.z - it.z) < (b.sheet ?? b).reach + it.reach))) it.rest = restOn(it, it, below)
        below.push(it)
        continue
      }
      const { count, nx, nz, target } = sheet
      const floor = sheet.floor ??= new Float32Array(count)
      const wide = sheet.wide ??= new Float32Array(count)
      const c = Math.cos(it.r), s = Math.sin(it.r)
      const near = below.filter(b => Math.hypot(b.x - it.x, b.z - it.z) < (b.sheet ?? b).reach + sheet.reach)
      const over = this.over(it)
      if (!it.glide && !it.fall && !changed(it, near, over.map(poseOf).join(), it.pinKey)) {
        below.push(it)
        if (it.magnet) below.push(it.magnetRest)
        continue
      }
      const rest = this.pressed(it, over)
      for (let i = 0; i < count; i++) {
        const x = it.x + sheet.px[i] * c + sheet.pz[i] * s
        const z = it.z - sheet.px[i] * s + sheet.pz[i] * c
        let top = 0
        for (const b of near) {
          top = Math.max(top, topOf(b, x, z))
        }
        floor[i] = top
      }
      // Widen each support by one cell, so an edge below that falls between two
      // points of this sheet can never poke through it.
      for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
        let m = 0
        for (let b = Math.max(0, j - 1); b <= Math.min(nz - 1, j + 1); b++)
          for (let a = Math.max(0, k - 1); a <= Math.min(nx - 1, k + 1); a++) m = Math.max(m, floor[b * nx + a])
        wide[i] = m + 0.02
      }
      for (let i = 0; i < count; i++) target[i] = wide[i] + rest[i]
      for (let pass = 0; pass < SMOOTHING; pass++) {
        for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
          const l = k ? i - 1 : i + 1, r = k < nx - 1 ? i + 1 : i - 1
          const t = j ? i - nx : i + nx, b = j < nz - 1 ? i + nx : i - nx
          const mean = (target[l] - rest[l] + target[r] - rest[r] + target[t] - rest[t] + target[b] - rest[b]) / 4
          target[i] = Math.max(wide[i], rest[i] + mean)
        }
      }
      if (it.glide && it.glide.t > 0) {
        const arc = Math.sin(Math.PI * Math.min(1, it.glide.t)) * 1.6
        for (let i = 0; i < count; i++) target[i] += arc
      }
      below.push(it)
      if (it.magnet) below.push(it.magnetRest = { ...magnetOf(it), id: `${it.id}-magnet`, rev: it.rev })
    }
    this.resting = below
  }

  // The prints lying on top of this one.
  over(it) {
    return this.order.slice(this.order.indexOf(it.id) + 1).map(id => this.items.get(id)).filter(o =>
      o.sheet && !this.inHand(o) && !(o.fall?.h > 1.5) && Math.hypot(o.x - it.x, o.z - it.z) < o.sheet.reach + it.sheet.reach)
  }

  // A sheet's own curl, flattened wherever another print lies on top of it.
  pressed(it, over) {
    const { sheet } = it, { count, nx, nz, rest } = sheet
    const shape = sheet.shape ??= new Float32Array(count)
    if (!over.length) return rest
    const c = Math.cos(it.r), s = Math.sin(it.r)
    for (let i = 0; i < count; i++) {
      const x = it.x + sheet.px[i] * c + sheet.pz[i] * s
      const z = it.z - sheet.px[i] * s + sheet.pz[i] * c
      const covered = over.some(o => {
        const p = toLocal(o, x, z)
        return Math.abs(p.x) < o.sheet.width / 2 + 0.3 && Math.abs(p.z) < o.sheet.height / 2 + 0.3
      })
      shape[i] = covered ? rest[i] * 0.12 : rest[i]
    }
    for (let pass = 0; pass < 10; pass++) for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      const l = k ? i - 1 : i, r = k < nx - 1 ? i + 1 : i, t = j ? i - nx : i, b = j < nz - 1 ? i + nx : i
      shape[i] = (shape[l] + shape[r] + shape[t] + shape[b]) / 4
    }
    return shape
  }
}

const poseOf = it => `${it.id}${it.x.toFixed(3)},${it.z.toFixed(3)},${it.r.toFixed(4)}`

// Working out how things lie is slow, so only do it when something it depends
// on has moved. `rev` goes up each time a thing's own resting shape changes.
function changed(it, under, ...also) {
  const key = [poseOf(it), ...under.map(b => `${b.id}:${b.rev}`), ...also].join('|')
  if (key === it.key) return false
  it.key = key
  it.rev = (it.rev ?? 0) + 1
  return true
}

// Height of the top of a resting thing at a point on the surface, or -1 off it.
export function topOf(b, x, z) {
  const p = toLocal(b, x, z)
  if (b.sheet) return b.sheet.topAt(p.x, p.z, b.sheet.target)
  return frontAt(b, p.x, p.z)
}

// How a hard thing would lie at a pose { x, z, r } on top of what is there.
export function restOn(it, pose, below) {
  const near = below.filter(b => b !== it && Math.hypot(b.x - pose.x, b.z - pose.z) < (b.sheet ?? b).reach + it.reach)
  return settleOn(near.length ? it.relief.feet : [], (x, z) => {
    const p = toWorld(pose, x, z)
    let top = 0
    for (const b of near) top = Math.max(top, topOf(b, p.x, p.z))
    return top
  })
}

// The magnet pinning a print, as a hard thing lying on the paper, tipped the
// way the paper under it is.
export function magnetOf(it, heights = it.sheet.target) {
  const { x, z, radius, relief } = it.magnet
  const rest = settleOn(relief.feet, (dx, dz) => it.sheet.topAt(x + dx, z + dz, heights))
  return { ...toWorld(it, x, z), r: it.r, reach: radius, relief, rest }
}

export function toWorld(it, x, z) {
  const c = Math.cos(it.r), s = Math.sin(it.r)
  return { x: it.x + x * c + z * s, z: it.z - x * s + z * c }
}

export function toLocal(it, x, z) {
  const c = Math.cos(it.r), s = Math.sin(it.r), dx = x - it.x, dz = z - it.z
  return { x: dx * c - dz * s, z: dx * s + dz * c }
}

const clamp = (v, m) => Math.max(-m, Math.min(m, v))

// Begin from the pose the hand left it in: its height, and its slope each way.
function startFall(it) {
  const { count, px, pz, y, width, height } = it.sheet
  let h = 0, sx = 0, sz = 0, xx = 0, zz = 0
  for (let i = 0; i < count; i++) {
    h += y[i] / count
    sx += px[i] * y[i]; xx += px[i] * px[i]
    sz += pz[i] * y[i]; zz += pz[i] * pz[i]
  }
  // It mostly rocks end over end, the long way, with a little twist to it.
  const way = () => (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.4) * FALL.kick
  const long = height > width ? 1 : 0.4, short = height > width ? 0.4 : 1
  it.vr += (Math.random() - 0.5) * 0.9
  return { h, vh: 0, sx: sx / xx, sz: sz / zz, vsx: way() * short, vsz: way() * long, landed: 0 }
}

function fall(it, dt, bounds) {
  const f = it.fall, { width, height } = it.sheet
  const tip = Math.hypot(f.sx, f.sz)
  // How much of the sheet is already down: 0 in the air, 1 once the low edge
  // has touched and the middle is nearly there.
  const reach = Math.abs(f.sx) * width / 2 + Math.abs(f.sz) * height / 2
  f.landed = Math.max(f.landed, clamp01(1 - (f.h - reach * 0.4) / 0.7))

  const calm = Math.exp(-(FALL.calm + f.landed * 9) * dt)
  const pull = FALL.rock ** 2 * dt
  f.vsx = (f.vsx - f.sx * pull) * calm
  f.vsz = (f.vsz - f.sz * pull) * calm
  f.sx += f.vsx * dt
  f.sz += f.vsz * dt

  const air = 0.3 + 0.7 * clamp01(f.h / FALL.cushion)
  const speed = (FALL.sink + FALL.tipped * tip) * air
  f.vh += (-speed - f.vh) * (1 - Math.exp(-9 * dt))
  f.h += f.vh * dt

  const c = Math.cos(it.r), s = Math.sin(it.r), push = FALL.glide * (1 - f.landed) * dt
  const slow = Math.exp(-(FALL.drag + f.landed * 14) * dt)
  it.vx = (it.vx - (f.sx * c + f.sz * s) * push) * slow
  it.vz = (it.vz - (-f.sx * s + f.sz * c) * push) * slow
  it.vr *= slow
  it.x = clamp(it.x + it.vx * dt, bounds.x)
  it.z = clamp(it.z + it.vz * dt, bounds.z - height / 2)
  it.r += it.vr * dt

  if (f.h < 0.02) {
    it.fall = null
    it.vx = it.vz = it.vr = 0
  }
}

// Raise the resting shape to where the falling sheet is now. Any part that has
// reached the pile stays on it while the rest is still coming down.
function holdUp(it) {
  const f = it.fall, { count, px, pz, rest, target, flimsy } = it.sheet
  let base = 0
  for (let i = 0; i < count; i++) base += (target[i] - rest[i]) / count
  const bow = 0.0016 * flimsy * -f.vh          // air pushing the edges up
  const lag = 0.0075 * flimsy                  // edges trailing behind as the sheet rocks
  for (let i = 0; i < count; i++) {
    const inAir = base + rest[i] + f.h + f.sx * px[i] + f.sz * pz[i] + bow * (px[i] ** 2 + pz[i] ** 2)
      - lag * (f.vsx * px[i] * Math.abs(px[i]) + f.vsz * pz[i] * Math.abs(pz[i]))
    target[i] = Math.max(target[i], inAir)
  }
}

const clamp01 = v => Math.max(0, Math.min(1, v))

function slide(it, dt, bounds) {
  it.x = clamp(it.x + it.vx * dt, bounds.x)
  it.z = clamp(it.z + it.vz * dt, bounds.z - it.sheet.height / 2)
  it.r += it.vr * dt
  const speed = Math.hypot(it.vx, it.vz)
  const left = Math.max(0, speed - (40 + speed * 5) * dt) / (speed || 1)
  it.vx *= left; it.vz *= left; it.vr *= left
}

// How long a thing takes to slide to a new place, in seconds, and how far behind
// the one before each sets off, as a share of that. Quick: it is a reset.
export const SLIDE = 0.42, RIPPLE = 0.016
function glide(it, dt) {
  const g = it.glide
  g.t += dt / SLIDE
  const t = Math.max(0, Math.min(1, g.t))
  const e = t * t * (3 - 2 * t)
  it.x = g.x0 + (g.x1 - g.x0) * e
  it.z = g.z0 + (g.z1 - g.z0) * e
  it.r = g.r0 + (g.r1 - g.r0) * e
  if (g.t >= 1) it.glide = null
}
