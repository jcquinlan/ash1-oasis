import * as THREE from 'three'

// A sheet of paper as a grid of points. Its x and z never change within the
// sheet; only the heights move, which is what lets it bend over the prints
// below it, curl at the corners and droop from the hand.

const CELL = 0.3      // grid spacing, cm

function gridLines(length, radius) {
  const n = Math.max(6, Math.round((length - 2 * radius) / CELL))
  const inner = Array.from({ length: n + 1 }, (_, i) => -length / 2 + radius + (length - 2 * radius) * i / n)
  if (!radius) return inner
  const corner = [1, 0.75, 0.4].map(q => length / 2 - radius + radius * q)
  return [...corner.map(v => -v), ...inner, ...corner.reverse()]
}

export class Sheet {
  // flimsy: how easily it bends, 1 for ordinary photo paper.
  // curl: { warp, corner, at } bend of the whole sheet, lift of one corner, which corner
  constructor({ width, height, thickness, curl, flimsy = 1, rounded = 0, edges = true }) {
    Object.assign(this, { width, height, thickness, flimsy })
    this.reach = Math.hypot(width, height) / 2
    this.xs = gridLines(width, rounded)
    this.zs = gridLines(height, rounded)
    const nx = this.nx = this.xs.length
    const nz = this.nz = this.zs.length
    const count = this.count = nx * nz

    this.px = new Float32Array(count)        // where each point is within the sheet
    this.pz = new Float32Array(count)
    this.rest = new Float32Array(count)      // its natural curl, lying on nothing
    this.target = new Float32Array(count)    // the height it is heading for
    this.y = new Float32Array(count)         // the height it has now
    this.vy = new Float32Array(count)
    this.pull = new Float32Array(count)      // how tightly each point follows its target

    const hx = width / 2, hz = height / 2
    let low = Infinity
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      let x = this.xs[k], z = this.zs[j]
      const qx = rounded ? (Math.abs(x) - hx + rounded) / rounded : 0
      const qz = rounded ? (Math.abs(z) - hz + rounded) / rounded : 0
      if (qx > 0 && qz > 0) {                // bend the square corner into a round one
        const s = Math.max(qx, qz) / Math.hypot(qx, qz)
        x = Math.sign(x) * (hx - rounded + rounded * qx * s)
        z = Math.sign(z) * (hz - rounded + rounded * qz * s)
      }
      this.px[i] = x
      this.pz[i] = z
      const u = x / hx, v = z / hz
      const [cu, cv] = curl.at
      const toCorner = Math.max(0, (u * cu + v * cv) / 2 - 0.25) / 0.75
      this.rest[i] = curl.warp * (u * u * 0.35 + v * v) + curl.corner * toCorner ** 2.2
      low = Math.min(low, this.rest[i])
    }
    for (let i = 0; i < count; i++) this.rest[i] -= low

    this.buildGeometry(edges)
  }

  buildGeometry(edges) {
    const { nx, nz, count, width, height } = this
    // The rim is walked once; each rim point gets a top and a bottom copy so
    // the side of the paper has its own flat shading.
    const rim = []
    if (edges) {
      for (let k = 0; k < nx - 1; k++) rim.push(k)
      for (let j = 0; j < nz - 1; j++) rim.push(j * nx + nx - 1)
      for (let k = nx - 1; k > 0; k--) rim.push((nz - 1) * nx + k)
      for (let j = nz - 1; j > 0; j--) rim.push(j * nx)
    }
    this.rim = rim
    const total = count + rim.length * 2
    const position = this.position = new Float32Array(total * 3)
    const normal = this.normal = new Float32Array(total * 3)
    const uv = new Float32Array(total * 2)
    const index = []
    for (let i = 0; i < count; i++) {
      position[i * 3] = this.px[i]
      position[i * 3 + 2] = this.pz[i]
      uv[i * 2] = this.px[i] / width + 0.5
      uv[i * 2 + 1] = 0.5 - this.pz[i] / height
    }
    for (let j = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++) {
      const a = j * nx + k, b = a + 1, c = a + nx, d = c + 1
      index.push(a, c, b, b, c, d)
    }
    const faceCount = index.length
    rim.forEach((i, n) => {
      const top = count + n * 2, next = count + ((n + 1) % rim.length) * 2
      const prev = rim[(n + rim.length - 1) % rim.length], after = rim[(n + 1) % rim.length]
      const tx = this.px[after] - this.px[prev], tz = this.pz[after] - this.pz[prev]
      const len = Math.hypot(tx, tz) || 1
      for (const v of [top, top + 1]) {
        position[v * 3] = this.px[i]
        position[v * 3 + 2] = this.pz[i]
        normal[v * 3] = tz / len
        normal[v * 3 + 2] = -tx / len
      }
      index.push(top, next, top + 1, next, next + 1, top + 1)
    })
    const g = this.geometry = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setIndex(index)
    g.addGroup(0, faceCount, 0)
    if (rim.length) g.addGroup(faceCount, index.length - faceCount, 1)
  }

  // Put permanent folds in the paper. shape(x, z) gives { rise, dx, dy }.
  fold(shape) {
    const { px, pz, rest, count, position, rim } = this
    let low = Infinity
    for (let i = 0; i < count; i++) {
      const { rise, dx, dy } = shape(px[i], pz[i])
      rest[i] += rise
      low = Math.min(low, rest[i])
      position[i * 3] = px[i] += dx
      position[i * 3 + 2] = pz[i] += dy
    }
    for (let i = 0; i < count; i++) rest[i] -= low
    rim.forEach((i, n) => {
      for (const v of [count + n * 2, count + n * 2 + 1]) {
        position[v * 3] = px[i]
        position[v * 3 + 2] = pz[i]
      }
    })
  }

  // Height of the paper's top face at a point within the sheet, or -1 off it.
  topAt(x, z, heights) {
    const { width, height, xs, zs, nx, nz } = this
    if (Math.abs(x) > width / 2 || Math.abs(z) > height / 2) return -1
    const k = cellOf(xs, x), j = cellOf(zs, z)
    const fx = (x - xs[k]) / (xs[k + 1] - xs[k]), fz = (z - zs[j]) / (zs[j + 1] - zs[j])
    const a = j * nx + k
    return this.thickness
      + (heights[a] * (1 - fx) + heights[a + 1] * fx) * (1 - fz)
      + (heights[a + nx] * (1 - fx) + heights[a + nx + 1] * fx) * fz
  }

  // Move every point toward its target like a damped spring that never
  // overshoots. Returns whether anything is still moving.
  settle(dt) {
    const { y, vy, target, pull, count } = this
    let moving = false
    for (let i = 0; i < count; i++) {
      const stiffness = pull[i], decay = Math.exp(-stiffness * dt)
      const gap = y[i] - target[i]
      const push = (vy[i] + stiffness * gap) * dt
      y[i] = target[i] + (gap + push) * decay
      vy[i] = (vy[i] - stiffness * push) * decay
      if (Math.abs(y[i] - target[i]) > 0.0015 || Math.abs(vy[i]) > 0.01) moving = true
    }
    return moving
  }

  snap() {
    this.y.set(this.target)
    this.vy.fill(0)
  }

  upload() {
    const { nx, nz, xs, zs, y, position, normal, count, thickness, rim } = this
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      const l = k ? k - 1 : k, r = k < nx - 1 ? k + 1 : k
      const t = j ? j - 1 : j, b = j < nz - 1 ? j + 1 : j
      const sx = (y[j * nx + r] - y[j * nx + l]) / (xs[r] - xs[l])
      const sz = (y[b * nx + k] - y[t * nx + k]) / (zs[b] - zs[t])
      const len = Math.hypot(sx, 1, sz)
      position[i * 3 + 1] = y[i] + thickness
      normal[i * 3] = -sx / len
      normal[i * 3 + 1] = 1 / len
      normal[i * 3 + 2] = -sz / len
    }
    for (let n = 0; n < rim.length; n++) {
      const v = (count + n * 2) * 3
      position[v + 1] = y[rim[n]] + thickness
      position[v + 4] = y[rim[n]]
    }
    this.geometry.attributes.position.needsUpdate = true
    this.geometry.attributes.normal.needsUpdate = true
  }
}

function cellOf(lines, v) {
  let lo = 0, hi = lines.length - 2
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (lines[mid] <= v) lo = mid
    else hi = mid - 1
  }
  return lo
}
