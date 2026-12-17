import * as THREE from 'three'
import { PHONE } from './device.js'
import { dice } from './surfaces.js'

// What is in the air: a tree outside the window, whose leaves dapple the light
// and stir when there is a breeze, and dust, which shows where the light is.

// The tree is well back from the window, so its shadow has no hard edges. This is
// how far they spread, in texture pixels. At 2 the leaves melt into haze.
const SOFT = 1

const air = {
  uLeaves: { value: leafTexture() },
  uTime: { value: 0 },                        // seconds of wind so far
  uGust: { value: 0 },                        // how hard it is blowing, 0 to 1
  uDrift: { value: 0 },                       // how far the dust has been carried
}
export const leafUniforms = { uLeaves: air.uLeaves, uTime: air.uTime, uGust: air.uGust }

// How much light gets between the leaves at a point in the beam, 0 to 1.
// `look` reads the texture, since a vertex has to ask differently from a pixel.
const leavesGlsl = look => /* glsl */`
  uniform sampler2D uLeaves; uniform float uTime, uGust;
  float betweenLeaves( vec2 p ) {
    // Each branch swings as one, and the leaves on it flutter out of step.
    vec2 flutter = vec2( sin( p.y * 41. + uTime * 2.3 ) + sin( p.x * 67. - uTime * 3.1 ), sin( p.x * 47. + uTime * 2.7 ) ) * .0055;
    vec2 near = p * 3.1 + ( flutter + vec2( sin( uTime * .9 ) + .5 * sin( uTime * 1.7 ), .6 * sin( uTime * 1.15 ) ) * .022 ) * ( .5 + uGust );
    vec2 far = p.yx * 2.3 + .37 + ( flutter.yx + vec2( sin( uTime * .7 + 2. ), sin( uTime * .83 ) ) * .014 ) * ( .4 + uGust );
    float light = ${look('near')} * mix( .42, 1., ${look('far')} );
    // The tree stands to one side, so the sun comes in clearer past its edge.
    return mix( light, 1., .06 + .42 * smoothstep( .45, .2, p.x + .12 * sin( p.y * 9. ) ) );
  }`
export const LEAVES = leavesGlsl(at => `texture2D( uLeaves, ${at} ).r`)

// Sprays of leaves, white where the light gets through. It repeats in both directions.
function leafTexture() {
  const N = 512, canvas = document.createElement('canvas'), roll = dice(41)
  canvas.width = canvas.height = N
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, N, N)
  const everywhere = draw => { for (const x of [-N, 0, N]) for (const y of [-N, 0, N]) { ctx.save(); ctx.translate(x, y); draw(); ctx.restore() } }
  for (let twig = 0; twig < 15; twig++) {
    const x = roll() * N, y = roll() * N, turn = roll() * 6.28, bend = (roll() - 0.5) * 0.16
    const leaves = Array.from({ length: 11 }, (_, n) => ({ side: n % 2 ? 1 : -1, out: 0.6 + roll() * 0.5, size: 17 + roll() * 15, dark: 0.55 + roll() * 0.4 }))
    everywhere(() => {
      ctx.translate(x, y)
      ctx.rotate(turn)
      for (const { side, out, size, dark } of leaves) {
        ctx.fillStyle = `rgba(0, 0, 0, ${dark})`
        ctx.fillRect(0, -1, 13, 2)
        ctx.save()
        ctx.rotate(side * out)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(size * 0.5, -size * 0.42, size * 1.25, 0)
        ctx.quadraticCurveTo(size * 0.5, size * 0.42, 0, 0)
        ctx.fill()
        ctx.restore()
        ctx.translate(12, 0)
        ctx.rotate(bend)
      }
    })
  }
  const map = new THREE.CanvasTexture(outOfFocus(canvas))
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

// Blurs the leaves. It wraps around, so the repeat does not show.
function outOfFocus(canvas) {
  const N = 256, small = document.createElement('canvas')
  small.width = small.height = N
  const ctx = small.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, N, N)
  const img = ctx.getImageData(0, 0, N, N)
  let from = Float32Array.from({ length: N * N }, (_, i) => img.data[i * 4])
  for (let pass = 0; pass < 6; pass++) {
    const to = new Float32Array(N * N)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      for (let d = -SOFT; d <= SOFT; d++) to[y * N + x] += pass % 2 ? from[y * N + (x + d + N) % N] : from[((y + d + N) % N) * N + x]
      to[y * N + x] /= SOFT * 2 + 1
    }
    from = to
  }
  // Blurring greys everything, so stretch it back to full dark and full light.
  const [dark, bright] = from.reduce(([lo, hi], v) => [Math.min(lo, v), Math.max(hi, v)], [255, 0])
  from.forEach((v, i) => { img.data.fill((v - dark) / (bright - dark) * 255, i * 4, i * 4 + 3) })
  ctx.putImageData(img, 0, 0)
  return small
}

// Moves the wind on. The leaves always sway a little, and every so often a
// breeze comes through. `gentle` is for people who have asked for less motion.
let clock = 20
export function blow(dt, gentle) {
  const speed = gentle ? 0.5 : 1
  clock += dt * speed
  const breeze = Math.max(0, Math.sin(clock * 0.37) + 0.6 * Math.sin(clock * 0.23 + 1) - 0.1) / 1.5
  air.uGust.value = Math.min(1, breeze) * speed
  air.uTime.value += dt * speed * (0.7 + 0.6 * breeze)
  air.uDrift.value += dt * speed * (1 + 1.5 * breeze)
}

// ─── Dust ───────────────────────────────────────────────────────────────────
const MOTES = PHONE ? 36 : 110
const NEAREST = 26                            // how far from the door it floats, cm

// `sun` and `window` are the light's color and the shape it comes through, and
// `beam` the matrix that says where in the light a point is.
export function dust(scene, { sun, window, beam }) {
  const roll = dice(9), seeds = Float32Array.from({ length: MOTES * 4 }, roll)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3))
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4))
  const room = { uBox: { value: new THREE.Vector3() }, uDot: { value: 1 } }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    uniforms: { ...air, ...room, uSun: sun, uWindow: { value: window }, uBeam: { value: beam } },
    vertexShader: /* glsl */`
      ${leavesGlsl(at => `textureLod( uLeaves, ${at}, 0. ).r`)}
      attribute vec4 seed;
      uniform mat4 uBeam; uniform sampler2D uWindow; uniform vec3 uBox;                     // width, middle and height of the view
      uniform float uDrift, uDot;
      varying float vBright;
      void main() {
        // It wanders through a box around the view, and comes back in where it left.
        vec2 at = fract( seed.xy + uDrift * vec2( .0035, .0022 ) * ( seed.zw * 2. - .7 ) - vec2( 0., uBox.y / uBox.z ) );
        vec3 p = vec3( ( at.x - .5 ) * uBox.x, 2. + seed.z * ${NEAREST - 2}., uBox.y + ( at.y - .5 ) * uBox.z );
        p += vec3( sin( uDrift * .31 + seed.w * 40. ), sin( uDrift * .23 + seed.x * 40. ), cos( uDrift * .27 + seed.y * 40. ) ) * .7;
        vec4 q = uBeam * vec4( p, 1. );
        vec2 spot = q.xy / q.w;
        float lit = textureLod( uWindow, spot, 0. ).r * betweenLeaves( spot );
        float turning = .65 + .35 * sin( uDrift * ( .6 + seed.y ) + seed.x * 50. );
        vec2 edge = smoothstep( 0., .06, at ) * smoothstep( 1., .94, at );
        vBright = ( .12 + 1.5 * lit * lit ) * turning * edge.x * edge.y * ( .4 + .6 * seed.w );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
        gl_PointSize = max( 2., ( .1 + .15 * seed.w * seed.w ) * uDot / gl_Position.w );
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; varying float vBright;
      void main() {
        float far = length( gl_PointCoord - .5 ) * 2.;
        gl_FragColor = vec4( uSun * vBright * smoothstep( 1., .15, far ), 1. );
      }`,
  })
  const motes = new THREE.Points(geometry, material)
  motes.frustumCulled = false
  motes.renderOrder = 6
  scene.add(motes)
  // Keeps it around what is on screen. z is the middle of the view, in cm down
  // the fridge, and `dot` is how many picture pixels 1 cm covers 1 cm away.
  return ({ width, height, z, dot }) => {
    room.uBox.value.set(width, z, height)
    room.uDot.value = dot
  }
}
