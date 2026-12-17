import * as THREE from 'three'

// The one light that casts shadows, and the arithmetic for looking them up.

const NEAR = 20, FAR = 190

export function spot({ from, at, angle, map }) {
  const light = new THREE.SpotLight(0xffffff, 1, 0, angle, 0.5, 2)
  light.position.set(...from)
  light.target.position.set(...at)
  light.castShadow = true
  light.shadow.mapSize.set(map, map)
  light.shadow.camera.near = NEAR
  light.shadow.camera.far = FAR
  light.shadow.camera.up.set(0, 0, -1)     // so a pattern in the light stands upright on the surface
  light.shadow.normalBias = 0
  light.shadow.bias = 0
  return light
}

// Shadows are compared in 1 / distance from the light, where a flat door is a
// straight slope, so the slope can be followed exactly and never shadows itself.
// This is that slope for the plane y = 0.
export function plane({ from, at, angle }) {
  const cam = new THREE.PerspectiveCamera()
  cam.up.set(0, 0, -1)                     // must match spot()
  cam.position.set(...from)
  cam.lookAt(...at)
  const right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3()
  cam.updateMatrixWorld()
  cam.matrixWorld.extractBasis(right, up, back)
  const t = Math.tan(angle)
  return `vec4(${[right.y * t, up.y * t, -back.y, t].map(v => v.toFixed(7)).join(', ')})`
}
export const widen = ({ radius, angle }) => (radius / (2 * Math.tan(angle))).toFixed(5)

export const INVERSE_DISTANCE = /* glsl */`
  float inverseDistance( float depth ) {
    return ( ${(FAR / (FAR - NEAR)).toFixed(7)} - depth ) * ${((FAR - NEAR) / (FAR * NEAR)).toFixed(9)};
  }`
