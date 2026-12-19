import * as THREE from 'three'
import { letterGeometry } from './letters.js'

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
