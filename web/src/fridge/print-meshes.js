import * as THREE from 'three'
import { PRINTS } from './prints.js'
import { loadPrint } from './print-textures.js'
import { foldAt, surfaceMap } from './creases.js'
import { Sheet } from './sheet.js'

// Turns each photo into a bendable sheet with the right paper finish.

const FINISH = {
  glossy:  { flimsy: 1, roughness: 0.5,  clearcoat: 1,    clearcoatRoughness: 0.25, bumps: 0.05, thickness: 0.045 },
  lustre:  { flimsy: 1.1, roughness: 0.68, clearcoat: 0.18, clearcoatRoughness: 0.34, bumps: 0.22, thickness: 0.045 },
  postcard: { flimsy: 0.7, roughness: 0.4, clearcoat: 1,    clearcoatRoughness: 0.08, bumps: 0.03, thickness: 0.06 },      // coated card
  instant: { flimsy: 0.6, roughness: 0.55, clearcoat: 1,    clearcoatRoughness: 0.05, bumps: 0.06, thickness: 0.1, rounded: 0.14 },      // only its picture is glossy: see the shine map
}
// How each print has bent with age: whole-sheet warp, one raised corner (cm).
const CURL = {
  ferris:  { warp: 0.14, corner: 0.57, at: [-1, 1] },
  wedding: { warp: 0.24, corner: 0.08, at: [1, -1] },
  beanie:  { warp: 0.22, corner: 0.41, at: [-1, -1] },
  laugh:   { warp: 0.22, corner: 0.46, at: [1, -1] },
  summer:  { warp: 0.18, corner: 0.36, at: [1, 1] },
}

export function buildPrints({ scene, lit, anisotropy }) {
  return Promise.all(PRINTS.map(async spec => {
    const art = await loadPrint(spec, anisotropy)
    const f = FINISH[spec.kind]
    const torn = spec.kind === 'torn'
    const sheet = new Sheet({ ...art, thickness: f.thickness, rounded: f.rounded, flimsy: f.flimsy, curl: CURL[spec.id], edges: !torn })
    sheet.fold((x, z) => foldAt(spec.id, x + art.width / 2, z + art.height / 2, art.width, art.height))
    const normalMap = surfaceMap(spec.id, art.width, art.height, f.bumps, anisotropy)
    const face = lit(new THREE.MeshPhysicalMaterial({
      map: art.map, color: torn ? '#fff1e0' : '#ffffff', roughness: f.roughness, normalMap,
      clearcoatNormalMap: normalMap,
      clearcoat: f.clearcoat, clearcoatRoughness: f.clearcoatRoughness, clearcoatMap: art.shine,
      alphaTest: torn ? 0.5 : 0, alphaToCoverage: torn, shadowSide: THREE.DoubleSide,
      userData: { glitter: art.glitter, flakes: art.width / 0.34 },      // sparkles across the print
    }))
    const edge = lit(new THREE.MeshStandardMaterial({ color: '#e6e1d6', roughness: 0.9, shadowSide: THREE.DoubleSide }))
    const mesh = new THREE.Mesh(sheet.geometry, torn ? [face] : [face, edge])
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    scene.add(mesh)
    return { id: spec.id, sheet, mesh, solidAt: art.solidAt }
  }))
}
