import * as THREE from 'three'

// How hard things lie on top of each other. Each thing has a relief: how far it
// stands out at every point of a fine grid, or 0 where it has a gap. A letter c
// can then drop over a magnet, and a tile can lean on a letter's edge.

const CELL = 0.16                            // cm

// Measures a thing from its meshes, before it is placed anywhere: its back on
// y = 0, around the origin.
export function reliefOf(object) {
  object.updateMatrixWorld(true)
  const box = new THREE.Box3(), parts = []
  object.traverse(part => {
    if (!part.isMesh) return
    const g = part.geometry.clone().applyMatrix4(part.matrixWorld)
    g.computeBoundingBox()
    box.union(g.boundingBox)
    parts.push(g)
  })
  const x0 = box.min.x, z0 = box.min.z
  const nx = Math.ceil((box.max.x - x0) / CELL) + 1, nz = Math.ceil((box.max.z - z0) / CELL) + 1
  const top = new Float32Array(nx * nz)
  for (const g of parts) {
    const p = g.attributes.position, index = g.index
    const count = index ? index.count : p.count
    for (let t = 0; t < count; t += 3) {
      const v = [0, 1, 2].map(n => {
        const i = index ? index.getX(t + n) : t + n
        return [(p.getX(i) - x0) / CELL, p.getY(i), (p.getZ(i) - z0) / CELL]
      })
      const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = v
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
      if (Math.abs(area) < 1e-9) continue
      for (let k = Math.ceil(Math.min(az, bz, cz)); k <= Math.max(az, bz, cz); k++)
        for (let i = Math.ceil(Math.min(ax, bx, cx)); i <= Math.max(ax, bx, cx); i++) {
          const u = ((i - ax) * (cz - az) - (cx - ax) * (k - az)) / area
          const w = ((bx - ax) * (k - az) - (i - ax) * (bz - az)) / area
          if (u < 0 || w < 0 || u + w > 1) continue
          const y = ay + u * (by - ay) + w * (cy - ay)
          if (y > top[k * nx + i]) top[k * nx + i] = y
        }
    }
    g.dispose()
  }
  // The points of its back that can touch something: every other cell, and every
  // cell on its outline, since things lean on their edges.
  const feet = []
  for (let k = 0, n = 0; k < nz; k++) for (let i = 0; i < nx; i++, n++) {
    if (!top[n]) continue
    const rim = !i || !k || i === nx - 1 || k === nz - 1 || !top[n - 1] || !top[n + 1] || !top[n - nx] || !top[n + nx]
    if (rim ? (i + k) % 2 === 0 : i % 4 === 0 && k % 4 === 0) feet.push([x0 + i * CELL, z0 + k * CELL])
  }
  const every = Math.ceil(feet.length / 90)
  return { x0, z0, nx, nz, top, feet: feet.filter((_, n) => n % every === 0) }
}

// Height of the front of a thing at a point on it, or -1 where there is nothing.
// `rest` is how it lies: its height in the middle and its slope each way.
export function frontAt({ relief, rest }, x, z) {
  const i = Math.round((x - relief.x0) / CELL), k = Math.round((z - relief.z0) / CELL)
  if (i < 0 || k < 0 || i >= relief.nx || k >= relief.nz) return -1
  const top = relief.top[k * relief.nx + i]
  return top ? rest.y + rest.sx * x + rest.sz * z + top : -1
}

const STEEP = 1.1
const GOLD = 0.6180339887
function search(cost) {                      // lowest point of a bowl-shaped function
  let lo = -STEEP, hi = STEEP
  let a = hi - (hi - lo) * GOLD, b = lo + (hi - lo) * GOLD, ca = cost(a), cb = cost(b)
  for (let n = 0; n < 14; n++) {
    if (ca < cb) { hi = b; b = a; cb = ca; a = hi - (hi - lo) * GOLD; ca = cost(a) }
    else { lo = a; a = b; ca = cb; b = lo + (hi - lo) * GOLD; cb = cost(b) }
  }
  return (lo + hi) / 2
}

// How a flat-backed thing settles over bumps. heightAt(x, z) is what lies under
// a point of its back. The magnet pulls its middle as close to the door as the
// bumps allow, so it tips until it rests on them, often with one edge down.
export function settleOn(feet, heightAt) {
  const bumps = []
  let highest = 0
  for (const [x, z] of feet) {
    const h = Math.max(0, heightAt(x, z))
    highest = Math.max(highest, h)
    bumps.push([x, z, h])
  }
  if (highest < 0.004) return { y: 0, sx: 0, sz: 0 }
  const lift = (sx, sz) => {
    let y = -Infinity
    for (const [x, z, h] of bumps) y = Math.max(y, h - sx * x - sz * z)
    return y
  }
  const bestZ = sx => search(sz => lift(sx, sz))
  const sx = search(s => lift(s, bestZ(s))), sz = bestZ(sx)
  return { y: lift(sx, sz), sx, sz }
}
