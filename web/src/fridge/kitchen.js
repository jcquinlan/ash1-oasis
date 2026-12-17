import * as THREE from 'three'
import { solid } from './models.js'
import { buildFridge, DOOR } from './refrigerator.js'
import { dice, facing, painted, woodgrain } from './surfaces.js'

// The slivers of kitchen that show around the fridge, made to measure so the
// fridge always just fills the window. The fridge itself is in refrigerator.js.
//
// The doors' faces are the plane y = 0. x runs right, z runs down.

// The same by day and by night. Only the light changes.
const color = { enamel: '#f3ead2', shadowy: '#8f7f62', rubber: '#3d3026', seal: '#b9a888', tile: '#f0dfc0', wall: '#e7c78f', cabinet: '#c98f4f', dish: '#b5563a' }

export function buildKitchen({ width: W, top, bottom, seam, sideHandles }, lit) {
  const kitchen = new THREE.Group(), made = []
  const std = (props, physical) => {
    const m = lit(physical ? new THREE.MeshPhysicalMaterial(props) : new THREE.MeshStandardMaterial(props))
    made.push(m)
    return m
  }
  const put = (geometry, material, x, y, z, to = kitchen) => {
    const mesh = solid(geometry, material)
    mesh.position.set(x, y, z)
    to.add(mesh)
    return mesh
  }
  const box = (w, d, h, steps = 1) => new THREE.BoxGeometry(w, d, h, steps, 1, steps)      // square edges throughout

  const CASE = 46                                  // how deep the fridge is, behind its doors
  const floor = buildFridge({ W, top, bottom, seam, sideHandles, CASE }, color, { std, put, box })

  // ─── The room ─────────────────────────────────────────────────────────────
  const BACK = -DOOR - CASE - 4, SPREAD = W + 90, TALL = floor - top + 70
  const paper = painted(16, 16, 14, ctx => {        // striped wallpaper with a little sprig
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 16, 16)
    for (let x = 0; x < 16; x += 4) { ctx.fillStyle = 'rgba(150, 84, 30, 0.16)'; ctx.fillRect(x, 0, 2, 16); ctx.fillStyle = 'rgba(120, 60, 20, 0.22)'; ctx.fillRect(x, 0, 0.2, 16) }
    for (const [x, y] of [[3, 3], [11, 3], [7, 11], [15, 11]]) {
      ctx.fillStyle = '#7d8a4e'; ctx.fillRect(x - 0.1, y, 0.3, 1.8); ctx.beginPath(); ctx.ellipse(x - 0.7, y + 1, 0.7, 0.3, 0.5, 0, 7); ctx.ellipse(x + 0.8, y + 0.7, 0.7, 0.3, -0.5, 0, 7); ctx.fill()
      ctx.fillStyle = '#b5482f'; ctx.beginPath(); ctx.arc(x, y - 0.3, 0.6, 0, 7); ctx.fill()
    }
  }, { repeat: [SPREAD / 16, TALL / 16] })
  const flat = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2)
  put(flat(SPREAD, TALL), std({ color: color.wall, map: paper, roughness: 0.95 }), 0, BACK, floor - TALL / 2)
  put(box(SPREAD, 1.4, 5), std({ color: '#f3e6cb', roughness: 0.6 }), 0, BACK + 0.9, floor - 2.5)

  const lino = painted(16, 16, 10, ctx => {         // worn checkerboard
    const roll = dice(3)
    for (const [x, y, c] of [[0, 0, '#e9d3a4'], [8, 8, '#e9d3a4'], [8, 0, '#a8532f'], [0, 8, '#a8532f']]) { ctx.fillStyle = c; ctx.fillRect(x, y, 8, 8) }
    for (let i = 0; i < 260; i++) { ctx.fillStyle = roll() < 0.5 ? 'rgba(60, 30, 10, 0.14)' : 'rgba(255, 240, 210, 0.18)'; ctx.fillRect(roll() * 16, roll() * 16, 0.4, 0.4) }
    ctx.strokeStyle = 'rgba(50, 24, 10, 0.5)'; ctx.lineWidth = 0.16; ctx.strokeRect(0, 0, 8, 8); ctx.strokeRect(8, 8, 8, 8)
  }, { repeat: [SPREAD / 16, 6] })
  put(new THREE.PlaneGeometry(SPREAD, 96).rotateX(Math.PI), std({ map: lino, roughness: 0.5 }), 0, BACK + 48, floor)

  // Right: the counter, with tiles and something on it. Left: a tall cupboard.
  const side = W / 2 + 1.1, DEEP = 34, counter = seam + 12
  const grain = std({ color: color.cabinet, map: woodgrain(24, 40, 9, ['#e8c79a', '#a8743c', '#f6dcb4']), roughness: 0.6 })
  const cupboard = (x, z0, z1) => {
    const h = z1 - z0
    put(box(24, DEEP, h), grain, x, -8 - DEEP / 2, (z0 + z1) / 2)
    put(facing(box(19, 1, h - 5), 19, h - 5), grain, x, -7.6, (z0 + z1) / 2)
  }
  cupboard(side + 12, counter + 1.8, floor - 3)
  put(box(25, DEEP + 3, 1.8), std({ color: '#d9c3a0', roughness: 0.35 }), side + 12, -6.5 - DEEP / 2, counter + 0.9)
  const tiles = painted(8, 8, 16, ctx => {
    ctx.fillStyle = '#b99a6e'; ctx.fillRect(0, 0, 8, 8)
    for (const [x, y] of [[0, 0], [4, 0], [0, 4], [4, 4]]) {
      const g = ctx.createLinearGradient(x, y, x + 4, y + 4); g.addColorStop(0, '#fff'); g.addColorStop(1, '#e4d3b4')
      ctx.fillStyle = g; ctx.fillRect(x + 0.14, y + 0.14, 3.72, 3.72)
    }
  }, { repeat: [3, 8] })
  put(flat(24, 64), std({ color: color.tile, map: tiles, roughness: 0.3 }), side + 12, BACK + 0.4, counter - 32)
  const jar = [[0, 0], [2.6, 0], [3, 0.6], [3, 5.6], [2.5, 6.4], [2.6, 6.8], [2.6, 7.6], [0, 7.9]].map(p => new THREE.Vector2(...p))
  put(new THREE.LatheGeometry(jar, 14).rotateX(UPRIGHT), std({ color: color.dish, roughness: 0.4 }), side + 3.6, -17, counter)
  cupboard(-side - 12, top - 30, floor - 3)

  // On top: whatever ended up there.
  const cereal = painted(13, 18, 16, ctx => {
    ctx.fillStyle = '#d9952b'; ctx.fillRect(0, 0, 13, 18)
    ctx.fillStyle = '#fbf0d4'; ctx.beginPath(); ctx.ellipse(6.5, 12.6, 5, 3.2, 0, 0, 7); ctx.fill()
    const roll = dice(4)
    for (let i = 0; i < 26; i++) { ctx.strokeStyle = '#a8642a'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.arc(2.8 + roll() * 7.4, 11 + roll() * 3.2, 0.5, 0, 7); ctx.stroke() }
    ctx.fillStyle = '#8c2d1c'; ctx.fillRect(0, 16.4, 13, 1.6)
  })
  const shelf = top - 0.3
  put(facing(box(13, 5, 18), 13, 18), std({ map: cereal, roughness: 0.75 }), -W * 0.12, -15, shelf - 9)
  put(facing(box(17, 12, 9), 17, 9), std({ map: woodgrain(17, 9, 31, ['#b98a4e', '#7d5526', '#d9b27a']), roughness: 0.9 }), W * 0.2, -18, shelf - 4.5)

  // A trailing plant that has started down the front.
  const vine = std({ color: '#5d7b3a', roughness: 0.7, side: THREE.DoubleSide }), young = std({ color: '#8aa04e', roughness: 0.7, side: THREE.DoubleSide })
  const pot = [[0, 0], [2.7, 0], [3.4, 5], [3.8, 5], [3.8, 6.2], [0, 6.2]].map(p => new THREE.Vector2(...p))
  const px = -W / 2 + 9
  put(new THREE.LatheGeometry(pot, 12).rotateX(UPRIGHT), std({ color: '#b5623a', roughness: 0.9 }), px, -10, shelf)
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(1.3, 0.5, 0.95, 1.7); leafShape.quadraticCurveTo(0.6, 2.6, 0, 3.1); leafShape.quadraticCurveTo(-0.6, 2.6, -0.95, 1.7); leafShape.quadraticCurveTo(-1.3, 0.5, 0, 0)
  const leafGeometry = new THREE.ShapeGeometry(leafShape, 3), roll = dice(77)
  const pos = leafGeometry.attributes.position       // folded along its middle
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.abs(pos.getX(i)) * 0.45 - pos.getY(i) ** 2 * 0.05)
  leafGeometry.computeVertexNormals()
  leafGeometry.rotateX(Math.PI / 2)                   // hanging down the door
  const trails = sideHandles ? [[-5.6, 3], [-2.6, 2], [1.6, 2]] : [[-6, 2], [-1, 1], [3, 2]]      // on a phone, keep off the name
  for (const [x, long] of trails) for (let i = 0; i < long; i++) {
    const leaf = put(leafGeometry, i > long - 3 ? young : vine, px + x + Math.sin(i * 1.4 + x) * 0.8, 0.5 + roll() * 0.9, top - 2 + i * 0.95)
    leaf.rotation.set((roll() - 0.3) * 0.5, (i % 2 ? 1 : -1) * (0.5 + roll() * 0.6), 0)
    leaf.scale.setScalar(0.5 + roll() * 0.3)
  }

  return {
    object: kitchen,
    dispose() {
      kitchen.traverse(o => o.geometry?.dispose())
      made.forEach(m => { m.map?.dispose(); m.normalMap?.dispose(); m.dispose() })
    },
  }
}
const UPRIGHT = -Math.PI / 2                  // turns a lathe's up into the door's up
