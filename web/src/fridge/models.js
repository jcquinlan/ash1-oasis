import * as THREE from 'three'
import { letterGeometry } from './letters.js'
import { facing, painted } from './surfaces.js'

// Magnets and letters. The door's face is the
// plane y = 0 and everything stands out from it along y.

const ROUND = 14                               // sides on a round thing

export const plastic = (lit, color) => lit(new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.22 }))
export const steel = lit => lit(new THREE.MeshStandardMaterial({ color: '#c9c6c1', metalness: 1, roughness: 0.27 }))

export function solid(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

// A sticky note with something written on it, `size` cm square, facing +y with
// its middle at the origin. `lines` are written one under another.
export function stickyNote(lit, lines, size = 3.4) {
  const paper = painted(size, size, 44, ctx => {
    ctx.fillStyle = '#f4dc5b'; ctx.fillRect(0, 0, size, size)
    const shade = ctx.createLinearGradient(0, 0, 0, size)                  // it lifts a little at the bottom
    shade.addColorStop(0, 'rgba(120, 90, 0, 0.16)'); shade.addColorStop(0.14, 'rgba(120, 90, 0, 0)'); shade.addColorStop(0.8, 'rgba(255, 255, 255, 0)'); shade.addColorStop(1, 'rgba(255, 255, 255, 0.22)')
    ctx.fillStyle = shade; ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = '#27336e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const tall = Math.min(size * 0.2, size * 0.78 / lines.length)
    ctx.font = `italic 700 ${tall}px Georgia, serif`
    lines.forEach((line, n) => {
      ctx.save()
      ctx.translate(size / 2, size / 2 + (n - (lines.length - 1) / 2) * tall * 1.12)
      ctx.rotate((n % 2 ? 1 : -1) * 0.025)                                  // written by hand, in a hurry
      ctx.fillText(line, 0, 0, size * 0.88)
      ctx.restore()
    })
  })
  return solid(facing(new THREE.BoxGeometry(size, 0.03, size), size, size), lit(new THREE.MeshStandardMaterial({ map: paper })))
}

export function buildMagnet({ kind, color }, lit) {
  if (kind === 'steel') {
    const r = 0.62, h = 0.55, e = 0.07
    const profile = [[0, 0], [r, 0], [r, h - e], [r - e * 0.3, h - e * 0.3], [r - e, h], [0, h]].map(p => new THREE.Vector2(...p))
    const geometry = new THREE.LatheGeometry(profile, ROUND)
    return { mesh: solid(geometry, steel(lit)), radius: r, thickness: h }
  }
  const r = 1.0, h = 0.62                        // a domed plastic button
  const profile = [new THREE.Vector2(r * 0.94, 0), new THREE.Vector2(r, 0.1), new THREE.Vector2(r, 0.24)]
  for (let i = 1; i <= 4; i++) {
    const a = i / 4 * Math.PI / 2
    profile.push(new THREE.Vector2(r * Math.cos(a) ** 0.7, 0.24 + (h - 0.24) * Math.sin(a)))
  }
  return { mesh: solid(new THREE.LatheGeometry(profile, ROUND), plastic(lit, color)), radius: r, thickness: h }
}

export function buildLetter({ char, color, size = 1 }, lit) {
  const { card, print, width, height, thickness, middle } = letterGeometry(char)
  const mesh = solid(card, plastic(lit, '#f6f2e6'))
  const face = solid(print, plastic(lit, color))
  face.castShadow = false                        // the card under it casts the same shadow
  mesh.add(face)
  mesh.scale.setScalar(size)
  return { mesh, width: width * size, height: height * size, thickness: thickness * size, middle: middle * size }
}
