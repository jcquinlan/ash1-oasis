import * as THREE from 'three'
import { solid } from './models.js'
import { facing, painted } from './surfaces.js'

// What is on top of the fridge, up where you have to scroll to see it: a chunky
// radio built like an oscilloscope, and a cup of coffee someone has just put
// down. radio-sound.js is what the radio plays.
//
// The doors' faces are the plane y = 0. x runs right, z runs down, so up is -z.

const UPRIGHT = -Math.PI / 2                  // turns a lathe's up into the fridge's up
const W = 10, D = 7, H = 7.4                  // the radio's case, cm
const BIG = 1.4                               // how much bigger than that the radio and the mug are built
const TUBE = 2.35                             // the round screen's radius
const SCREEN = 96                             // its picture, pixels across

function radio(lit) {
  const group = new THREE.Group()
  const mat = props => lit(new THREE.MeshStandardMaterial(props))
  const put = (geometry, material, x, y, z) => {
    const mesh = solid(geometry, material)
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }
  const cream = mat({ color: '#d8cba8' }), dark = mat({ color: '#2f2a25' }), chrome = mat({ color: '#f1e6d2', metalness: 1 }), knob = mat({ color: '#b5482f' })

  // The case, with the front panel painted on: the tube's bezel, a grille, and what the knobs are for.
  const tx = -W / 2 + 3.2, tz = -H / 2 - 0.35                  // the middle of the tube, on the front
  const panel = painted(W, H, 24, ctx => {
    ctx.fillStyle = '#d8cba8'; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#39332d'; ctx.fillRect(0.45, 0.45, W - 0.9, H - 0.9)
    ctx.fillStyle = '#1c1815'; ctx.beginPath(); ctx.arc(tx + W / 2, tz + H, TUBE + 0.42, 0, 7); ctx.fill()
    ctx.fillStyle = '#8f856f'; ctx.beginPath(); ctx.arc(tx + W / 2, tz + H, TUBE + 0.2, 0, 7); ctx.fill()
    for (let i = 0; i < 6; i++) { ctx.fillStyle = '#17130f'; ctx.fillRect(6.5, 1.05 + i * 0.5, 2.7, 0.24) }      // where the sound comes out
    ctx.fillStyle = '#d8cba8'; ctx.font = '700 0.42px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('VOL', 6.95, 6.55); ctx.fillText('TUNE', 8.75, 6.55)
    ctx.fillText('ON', 1.15, 6.55)
    ctx.strokeStyle = '#d8cba8'; ctx.lineWidth = 0.05
    for (const x of [6.95, 8.75]) for (let a = -2.2; a <= -0.9; a += 0.26) {      // ticks around each knob
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 0.82, 5.05 + Math.sin(a) * 0.82); ctx.lineTo(x + Math.cos(a) * 1, 5.05 + Math.sin(a) * 1); ctx.stroke()
    }
  })
  put(facing(new THREE.BoxGeometry(W, D, H), W, H), mat({ map: panel }), 0, -D / 2, -H / 2)
  put(new THREE.BoxGeometry(W + 0.5, D + 0.3, 0.5), cream, 0, -D / 2, -H - 0.2)                     // a lid with a lip
  for (const x of [-1, 1]) for (const y of [-1, 1]) put(new THREE.BoxGeometry(1, 1, 0.4), dark, x * (W / 2 - 1), -D / 2 + y * (D / 2 - 1), -0.2).position.z = 0.02

  // The tube: its picture is lit from inside, so the room's light does not reach
  // it. The glass bows out toward you, as old tubes do, and it is not very bright.
  const canvas = document.createElement('canvas'), glass = document.createElement('canvas')
  canvas.width = canvas.height = glass.width = glass.height = SCREEN
  const picture = new THREE.CanvasTexture(glass)
  picture.colorSpace = THREE.SRGBColorSpace
  const BOW = 0.5, ball = (TUBE * TUBE + BOW * BOW) / (2 * BOW), cap = Math.asin(TUBE / ball)
  const bowed = new THREE.SphereGeometry(ball, 20, 5, 0, Math.PI * 2, 0, cap).translate(0, -ball * Math.cos(cap), 0)
  const spot = bowed.attributes.position
  for (let i = 0; i < spot.count; i++) bowed.attributes.uv.setXY(i, spot.getX(i) / (TUBE * 2) + 0.5, 0.5 - spot.getZ(i) / (TUBE * 2))
  const tube = new THREE.Mesh(bowed, new THREE.MeshBasicMaterial({ map: picture }))
  tube.position.set(tx, 0.03, tz)
  group.add(tube)
  // What is on the glass itself: darker toward the rim, and a flat grey sheen from the room.
  const onGlass = glass.getContext('2d')
  function glaze() {
    onGlass.globalAlpha = 1
    onGlass.drawImage(canvas, 0, 0)
    const rim = onGlass.createRadialGradient(SCREEN / 2, SCREEN / 2, SCREEN * 0.2, SCREEN / 2, SCREEN / 2, SCREEN * 0.52)
    rim.addColorStop(0, 'rgba(10, 16, 12, 0)'); rim.addColorStop(1, 'rgba(10, 16, 12, 0.7)')
    onGlass.fillStyle = rim; onGlass.fillRect(0, 0, SCREEN, SCREEN)
    const sheen = onGlass.createRadialGradient(SCREEN * 0.34, SCREEN * 0.3, 0, SCREEN * 0.34, SCREEN * 0.3, SCREEN * 0.42)
    sheen.addColorStop(0, 'rgba(196, 204, 190, 0.2)'); sheen.addColorStop(1, 'rgba(196, 204, 190, 0)')
    onGlass.fillStyle = sheen; onGlass.fillRect(0, 0, SCREEN, SCREEN)
    picture.needsUpdate = true
  }
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3a1410' }))
  lamp.position.set(-W / 2 + 1.15, 0.03, -1.55)
  group.add(lamp)

  // Two knobs to turn, a handle to carry it by, and an aerial.
  // Each knob: a dark skirt against the panel, a fluted grip that narrows toward
  // you, a bright cap, and a line from the cap to the edge to read it by.
  const skirt = new THREE.CylinderGeometry(0.8, 0.84, 0.16, 16).translate(0, 0.08, 0)
  const grip = new THREE.CylinderGeometry(0.56, 0.68, 0.62, 12).translate(0, 0.47, 0)
  const top = new THREE.CylinderGeometry(0.4, 0.4, 0.06, 12).translate(0, 0.8, 0)
  const mark = new THREE.BoxGeometry(0.11, 0.05, 0.42).translate(0, 0.8, -0.44), tick = new THREE.BoxGeometry(0.11, 0.3, 0.07).translate(0, 0.3, -0.69)
  const knobs = [6.95, 8.75].map(x => {
    const k = new THREE.Group()
    k.add(solid(skirt, dark), solid(grip, knob), solid(top, chrome), solid(mark, cream), solid(tick, cream))
    k.position.set(x - W / 2, 0, -H + 5.05)
    group.add(k)
    return k
  })
  knobs[1].rotation.y = 0.4
  for (const x of [-1, 1]) put(new THREE.BoxGeometry(0.4, 0.6, 1.3), chrome, x * 2.6, -D / 2, -H - 0.95)
  put(new THREE.BoxGeometry(5.6, 0.7, 0.4), chrome, 0, -D / 2, -H - 1.6)
  // The power switch: a fat toggle on the lid, thrown to the right for on.
  const THROW = 0.48                            // how far it leans either way, radians
  const lever = new THREE.Group()
  lever.add(
    solid(new THREE.CylinderGeometry(0.2, 0.26, 1.25, 8).rotateX(Math.PI / 2).translate(0, 0, -0.62), chrome),
    solid(new THREE.SphereGeometry(0.38, 8, 6).translate(0, 0, -1.3), knob))
  lever.position.set(-W / 2 + 1.35, -D / 2 + 1.6, -H - 0.5)
  lever.rotation.y = THROW
  group.add(lever)
  put(new THREE.CylinderGeometry(0.62, 0.7, 0.3, 10).rotateX(Math.PI / 2), dark, -W / 2 + 1.35, -D / 2 + 1.6, -H - 0.55)
  put(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10).rotateX(Math.PI / 2), chrome, -W / 2 + 1.35, -D / 2 + 1.6, -H - 0.72)
  let lean = THROW, swing = 0                   // where the lever is, and how fast it is going
  const aerial = put(new THREE.CylinderGeometry(0.07, 0.07, 8.5, 5).rotateX(Math.PI / 2).translate(0, 0, -4.25), chrome, W / 2 - 0.8, -D + 0.8, -H - 0.3)
  aerial.rotation.y = -0.42
  put(new THREE.SphereGeometry(0.2, 6, 4), chrome, W / 2 - 0.8 + Math.sin(0.42) * 8.5, -D + 0.8, -H - 0.3 - Math.cos(0.42) * 8.5)

  // What the tube shows. Off, it idles: a slow figure of eight that keeps
  // turning over, dim, with a bright spot running round it. On, it draws the
  // sound, steadied the way a scope's trigger steadies it and smoothed so that
  // it rolls, each sweep fading as the next goes over it.
  const ctx = canvas.getContext('2d'), wave = new Uint8Array(256)
  const POINTS = 40, trace = new Float32Array(POINTS)
  let sweep = 0, swell = 0
  const grid = () => {
    ctx.strokeStyle = 'rgba(96, 150, 110, 0.2)'; ctx.lineWidth = 1
    ctx.beginPath()
    for (let i = 1; i < 4; i++) { ctx.moveTo(i * SCREEN / 4, 0); ctx.lineTo(i * SCREEN / 4, SCREEN); ctx.moveTo(0, i * SCREEN / 4); ctx.lineTo(SCREEN, i * SCREEN / 4) }
    ctx.stroke()
  }
  function show(on, listen, dt) {
    lamp.material.color.set(on ? '#ff5a36' : '#3a1410')
    // The lever is sprung: it snaps over, overshoots a touch and stops.
    const goal = on ? -THROW : THROW
    swing += ((goal - lean) * 900 - swing * 34) * Math.min(dt, 0.03)
    lean += swing * Math.min(dt, 0.03)
    lever.rotation.y = lean
    sweep += dt
    const heard = on && listen?.(wave)
    ctx.fillStyle = `rgba(22, 34, 26, ${heard ? 0.2 : 0.14})`; ctx.fillRect(0, 0, SCREEN, SCREEN)
    grid()
    ctx.lineJoin = ctx.lineCap = 'round'
    if (!heard) {
      const at = t => [SCREEN / 2 + Math.sin(t * 2 + sweep * 0.31) * SCREEN * 0.3, SCREEN / 2 + Math.sin(t * 3) * SCREEN * 0.26]
      ctx.strokeStyle = 'rgba(140, 214, 160, 0.2)'; ctx.lineWidth = 1.6
      ctx.beginPath()
      for (let i = 0; i <= 96; i++) ctx.lineTo(...at(i / 96 * Math.PI * 2))
      ctx.stroke()
      const [x, y] = at(sweep * 0.9)
      ctx.fillStyle = on ? '#cdeed6' : 'rgba(180, 232, 196, 0.8)'
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill()
      glaze()
      return
    }
    // Start each sweep where the sound crosses the middle going up, so it does not jump about.
    let from = 0
    for (let i = 1; i < 96; i++) if (wave[i - 1] < 128 && wave[i] >= 128) { from = i; break }
    let loud = 0
    for (let i = 0; i < POINTS; i++) {
      let sum = 0
      for (let k = 0; k < 4; k++) sum += wave[from + i * 4 + k] - 128
      const v = sum / 4 / 128
      loud += v * v
      trace[i] += (v - trace[i]) * Math.min(1, dt * 9)           // it rolls toward the sound instead of snapping to it
    }
    swell += (Math.sqrt(loud / POINTS) - swell) * Math.min(1, dt * 4)
    const gain = 0.3 / Math.max(0.12, swell)                      // quiet and loud passages fill about as much of the glass
    ctx.strokeStyle = '#9fe3b0'; ctx.lineWidth = 2.2
    ctx.beginPath()
    for (let i = 0; i < POINTS; i++) ctx.lineTo(i * SCREEN / (POINTS - 1), SCREEN / 2 + Math.max(-1, Math.min(1, trace[i] * gain)) * SCREEN * 0.34)
    ctx.stroke()
    glaze()
  }
  ctx.fillStyle = '#16221a'; ctx.fillRect(0, 0, SCREEN, SCREEN)
  show(false, null, 0)
  return { group, show, volume: knobs[0], tune: knobs[1] }
}

// An enamel mug, the camping kind, full.
function mug(lit) {
  const group = new THREE.Group(), R = 1.95, TALL = 4.3
  const enamel = lit(new THREE.MeshPhysicalMaterial({ color: '#e9e2cf', clearcoat: 0.7, clearcoatRoughness: 0.22 }))
  const rim = lit(new THREE.MeshStandardMaterial({ color: '#2f4f7a' })), coffee = lit(new THREE.MeshStandardMaterial({ color: '#2a170d' }))
  const side = [[0, 0], [R * 0.9, 0], [R, 0.3], [R, TALL]].map(p => new THREE.Vector2(...p))
  group.add(solid(new THREE.LatheGeometry(side, 14).rotateX(UPRIGHT), enamel))
  const lip = solid(new THREE.TorusGeometry(R, 0.16, 5, 14), rim)
  lip.position.z = -TALL
  const full = solid(new THREE.CircleGeometry(R - 0.08, 14), coffee)
  full.position.z = -TALL + 0.35
  full.rotation.x = Math.PI                                    // facing up
  const handle = solid(new THREE.TorusGeometry(1.07, 0.26, 5, 9, Math.PI).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2), enamel)
  handle.position.set(R - 0.1, 0, -TALL / 2)
  group.add(lip, full, handle)
  // A teaspoon standing in it, leaning on the rim. It turns about the middle of the mug.
  const steel = lit(new THREE.MeshStandardMaterial({ color: '#f1e6d2', metalness: 1 }))
  const spoon = new THREE.Group(), LEAN = 0.34, LONG = TALL + 2.2
  const stem = solid(new THREE.BoxGeometry(0.26, 0.09, LONG).translate(0, 0, -LONG / 2), steel)
  const end = solid(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 8).translate(0, 0, -LONG), steel)
  const leaning = new THREE.Group()
  leaning.add(stem, end)
  leaning.rotation.y = LEAN                      // out toward the rim
  leaning.position.set(-R * 0.3, 0, -0.5)        // its bowl is down in the coffee, off to one side
  spoon.add(leaning)
  group.add(spoon)
  return { group, top: TALL, R, TALL, spoon }
}

// Steam: one soft plume that leans and curls as it climbs, spreading and
// thinning until there is nothing left of it. Lit from behind by the window,
// its edges are brighter than its middle.
function steam() {
  const uniforms = { uTime: { value: 0 }, uTint: { value: new THREE.Color('#fff6e6') }, uThick: { value: 0.5 } }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uThick; uniform vec3 uTint; varying vec2 vUv;
      // Smooth lumps that never line up: a few waves at odd angles and speeds.
      float lumps( vec2 p ) {
        return .5 + .25 * ( sin( p.x * 1.7 + sin( p.y * 1.3 ) ) + sin( p.y * 2.3 - p.x * .9 ) + sin( ( p.x + p.y ) * 1.1 + 2. ) * .7 + sin( p.x * 3.1 - p.y * 2.7 ) * .4 ) / 1.55;
      }
      void main() {
        float up = vUv.y, t = uTime;
        // The whole plume drifts to one side and back, more the higher it gets.
        float lean = ( sin( up * 2.6 - t * .55 ) * .13 + sin( up * 5.3 - t * .9 + 1.7 ) * .06 ) * up * up + sin( t * .23 ) * .05 * up;
        float x = vUv.x - .5 - lean;
        float wide = mix( .085, .3, up * up );
        float body = exp( -x * x / ( wide * wide ) );
        // What is inside it rises, and curls as it goes.
        vec2 p = vec2( x / wide * 1.4, up * 4.2 - t * .85 );
        p.x += sin( p.y * 1.5 + t * .4 ) * .7 * up;
        float curls = smoothstep( .3, .75, lumps( p ) ) * .75 + smoothstep( .35, .8, lumps( p * 2.1 + 3.7 ) ) * .45;
        // Thick over the cup, where it has not yet broken up. Gone by the top.
        float a = body * mix( .9, curls, smoothstep( .02, .4, up ) );
        a *= smoothstep( 0., .05, up ) * pow( 1. - up, 1.5 );
        gl_FragColor = vec4( uTint, clamp( a, 0., 1. ) * uThick );
      }`,
  })
  const wisps = new THREE.Mesh(new THREE.PlaneGeometry(7, 10).rotateX(-Math.PI / 2), material)
  wisps.renderOrder = 5
  return { wisps, uniforms }
}

// At night it is sleepytime tea: the bag's string over the rim, and its tag.
function teaTag(lit, { R, TALL }) {
  const tag = new THREE.Group(), W = 1.6, H = 1.9
  const label = painted(W, H, 48, ctx => {
    ctx.fillStyle = '#f1e8cf'; ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = '#2f3f6b'; ctx.lineWidth = 0.06; ctx.strokeRect(0.1, 0.1, W - 0.2, H - 0.2)
    ctx.fillStyle = '#2f3f6b'                           // a crescent moon
    ctx.beginPath(); ctx.arc(0.66, 0.68, 0.4, 0, 7); ctx.fill()
    ctx.fillStyle = '#f1e8cf'
    ctx.beginPath(); ctx.arc(0.82, 0.57, 0.34, 0, 7); ctx.fill()
    ctx.fillStyle = '#2f3f6b'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
    ctx.font = 'italic 700 0.5px Georgia, serif'; ctx.fillText('Z', 0.32, 1.68)
    ctx.font = 'italic 700 0.4px Georgia, serif'; ctx.fillText('z', 0.7, 1.55)
    ctx.font = 'italic 700 0.3px Georgia, serif'; ctx.fillText('z', 0.98, 1.42)
  })
  const paper = solid(facing(new THREE.BoxGeometry(W, 0.04, H), W, H), lit(new THREE.MeshStandardMaterial({ map: label })))
  const string = lit(new THREE.MeshStandardMaterial({ color: '#efe6d2' }))
  const over = solid(new THREE.BoxGeometry(0.06, 0.5, 0.06), string), down = solid(new THREE.BoxGeometry(0.06, 0.06, 1.2), string)
  over.position.set(0, R - 0.18, -TALL - 0.1)
  down.position.set(0, R + 0.07, -TALL + 0.47)
  paper.position.set(0.05, R + 0.09, -TALL + 1.05 + H / 2)
  paper.rotation.y = 0.14
  tag.add(over, down, paper)
  return tag
}

const SWEEP = 4.4                             // how far the volume knob turns from quietest to loudest, radians
const NOTCH = 0.7                             // how far the tuning knob turns from one station to the next
const TURN = 0.022                            // radians a knob turns for each pixel a finger drags it

// stage: what takes the pointer. rayAt(event): the ray under it. wake(): draw a
// frame. onSwitch(on): the radio was switched, by a click on it. onVolume(v):
// its volume knob was turned, to 0 for quietest up to 1. onTune(by): its tuning
// knob was turned on by that many stations. `volume` and `station` are where the knobs start.
export function onTop({ stage, scene, lit, rayAt, wake, onSwitch, onVolume, onTune, volume = 0.5, station: tuned = 0 }) {
  const set = radio(lit), cup = mug(lit), { wisps, uniforms } = steam()
  const caster = new THREE.Raycaster()
  // It stands behind the middle of the mug, from the rim up, so the near lip is always in front of it.
  wisps.position.set(0, -cup.R * 0.45, -cup.top - 5 + 0.06)
  const steaming = new THREE.Group()               // the steam rises from the mug, but does not turn with it
  const tag = teaTag(lit, cup)
  tag.position.x = -0.55
  steaming.add(wisps, tag)
  scene.add(set.group, cup.group, steaming)
  for (const g of [set.group, cup.group, steaming]) g.scale.setScalar(BIG)
  let on = false, listen = null

  // The spoon: a click sets it going round the mug, slowly, a turn and a half or
  // two. Then it wants leaving alone for a bit.
  const ROUND = 2.6, REST = 10                   // seconds a turn takes, and before it will go again
  const spoonParts = []
  cup.spoon.traverse(o => o.isMesh && spoonParts.push(o))
  let stirring = null, rested = 0                // { t, turns } while it goes round, and when it may next
  function stir(dt) {
    if (!stirring) return
    stirring.t += dt / (ROUND * stirring.turns)
    const t = Math.min(1, stirring.t), eased = t * t * (3 - 2 * t)
    cup.spoon.rotation.z = stirring.from + eased * stirring.turns * Math.PI * 2
    wake(false)
    if (t === 1) { stirring = null; rested = performance.now() + REST * 1000 }
  }
  const canStir = () => !stirring && performance.now() >= rested

  // Which part of the radio is under the pointer: a knob, its case, or nothing.
  const partAt = e => {
    const ray = rayAt(e)
    caster.set(ray.origin, ray.direction)
    if (caster.intersectObjects(spoonParts, false).length) return 'spoon'
    const hit = caster.intersectObject(set.group, true)[0]?.object
    return !hit ? null : hit.parent === set.volume ? 'volume' : hit.parent === set.tune ? 'tune' : 'case'
  }
  // Clockwise is up. A knob turns the other way round from the way three.js counts.
  let loud = volume, station = tuned
  const turnTo = () => { set.volume.rotation.y = -(loud - 0.5) * SWEEP; set.tune.rotation.y = 0.4 - station * NOTCH }
  turnTo()
  function setVolume(to) {
    loud = Math.max(0, Math.min(1, to))
    turnTo()
    onVolume(loud)
    wake(false)
  }
  function tuneBy(by) {
    station += by
    turnTo()
    onTune(by)
    wake(false)
  }

  // A click or tap on the case switches it. A knob is turned by dragging it
  // sideways, or up and down with a mouse, and a click alone gives it one notch.
  let down = null
  stage.addEventListener('pointerdown', e => {
    const part = !e.button && !e.target.closest('a, button, input') ? partAt(e) : null
    down = part && { part, id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, was: loud, notches: 0 }
    if (!part || part === 'case' || part === 'spoon') return
    stage.setPointerCapture(e.pointerId)
    e.preventDefault()
    e.stopPropagation()                         // the fridge is not being touched
  }, true)
  stage.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !down) { const part = partAt(e); stage.classList.toggle('by-radio', !!part && (part !== 'spoon' || canStir())) }
    if (down?.id !== e.pointerId || down.part === 'case' || down.part === 'spoon') return
    const turned = ((e.clientX - down.x) - (e.pointerType === 'mouse' ? e.clientY - down.y : 0)) * TURN
    down.far = Math.max(down.far, Math.abs(turned))
    if (down.part === 'volume') setVolume(down.was + turned / SWEEP)
    else {
      const notches = Math.trunc(turned / NOTCH)
      if (notches !== down.notches) tuneBy(notches - down.notches)
      down.notches = notches
    }
  }, true)
  for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, e => {
    if (down?.id !== e.pointerId) return
    const { part, far, x, y } = down
    down = null
    if (end === 'pointercancel') return
    if (part === 'spoon') {
      if (Math.hypot(e.clientX - x, e.clientY - y) < 10 && canStir()) { stirring = { t: 0, from: cup.spoon.rotation.z, turns: Math.random() < 0.5 ? 1.5 : 2 }; wake(false) }
    } else if (part === 'case') { if (Math.hypot(e.clientX - x, e.clientY - y) < 10 && partAt(e) === 'case') onSwitch(!on) }
    else if (far < 0.1) part === 'volume' ? setVolume(loud >= 1 ? 0.25 : loud + 0.25) : tuneBy(1)
  }, true)

  return {
    // Where on the fridge they go: x across, and `shelf`, the top of the fridge.
    // Neither was put down square.
    place({ radio: at, mug: by, shelf }) {
      set.group.position.set(at, -3.4, shelf)
      set.group.rotation.z = 0.1
      cup.group.position.set(by, -3.1, shelf + 0.3)       // on the door's top edge, which stands a little proud of the case behind
      cup.group.rotation.z = -0.5
      steaming.position.copy(cup.group.position)
    },
    // The radio is on or off. `hear(into)` fills an array with the sound being
    // played and says whether there is any.
    switch(to, hear = null) {
      on = to
      listen = hear
      set.show(on, listen, 0)
      wake(false)
    },
    get on() { return on },
    // The meshes of whichever part of the radio is under that pointer: a knob, or the rest of it. Null if none is.
    under(e) {
      const part = partAt(e), knobs = [...set.volume.children, ...set.tune.children]
      if (!part) return null
      if (part === 'spoon') return canStir() ? spoonParts : null      // while it rests there is nothing to click
      if (part !== 'case') return set[part].children
      const rest = []
      set.group.traverse(o => o.isMesh && !knobs.includes(o) && rest.push(o))
      return rest
    },
    // Moves the steam, the spoon and the tube on. `dim` is for the night.
    step(dt, { gentle, dim }) {
      uniforms.uTime.value += dt * (gentle ? 0.5 : 1)
      stir(dt)
      uniforms.uThick.value = dim ? 0.26 : 0.5
      tag.visible = dim
      set.show(on, listen, dt * (gentle ? 0.5 : 1))
    },
  }
}
