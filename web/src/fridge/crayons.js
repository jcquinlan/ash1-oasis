import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { solid } from './models.js'
import { dice, facing, painted } from './surfaces.js'

// A box of crayons on the kitchen floor. Click it to take one. It floats at the
// cursor and touches down to draw, on the door or on whatever is on the door.
// A line belongs to the thing it was drawn on, and moves with it. Right-click,
// Esc or Done puts the crayon down. On a phone one finger draws and two scroll.
// The drawing is kept between visits, until everything is put back.

const CRAYONS = [['red', '#c8452f'], ['orange', '#e0812a'], ['yellow', '#e9b82c'], ['green', '#3f7a4c'], ['blue', '#2f6fa8'], ['purple', '#8a5a9e']]
const STORE_KEY = 'fridge-crayon'
const THICK = 0.42                            // of a line, cm
const MOST = 40000                            // numbers kept. Older lines go first
const HOVER = 1.5                             // how far off the surface the tip waits, cm
const DRAG = 15                               // how quickly the tip catches up with the hand while drawing. Lower drags more
const LONG = 6.2                              // the crayon, cm
const GRIP = new THREE.Vector3(0.6, 0.58, -0.55).normalize()      // how it is held: up, right and toward you

// ─── The box ────────────────────────────────────────────────────────────────
// A crayon, tip at the origin and pointing along +y, as [wax, paper wrapper].
function crayonShape() {
  return [
    mergeGeometries([
      new THREE.ConeGeometry(0.36, 0.9, 8).rotateX(Math.PI).translate(0, 0.45, 0),
      new THREE.CylinderGeometry(0.36, 0.36, LONG - 0.9, 8).translate(0, 0.9 + (LONG - 0.9) / 2, 0),
    ]),
    new THREE.CylinderGeometry(0.39, 0.39, LONG * 0.5, 8).translate(0, LONG * 0.52, 0),
  ]
}
const SPILLED = [[1, 11.2, 1.3, -1.2], [4, 6.6, 4.8, -2]]      // which crayons fell out: number, x, y and turn on the floor

// Knocked over, its mouth to the right, with a couple rolled out across the floor.
// Its origin is on the floor under its middle.
function crayonBox(lit) {
  const box = new THREE.Group(), lying = new THREE.Group(), W = 6.6, D = 2.2, H = 6.2
  const mat = props => lit(new THREE.MeshStandardMaterial(props))
  const label = painted(W, H, 20, ctx => {
    ctx.fillStyle = '#e9b82c'; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#3f7a4c'; ctx.fillRect(0, H * 0.3, W, H * 0.44)
    ctx.fillStyle = '#f6ecd0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = '700 1.25px Inter, sans-serif'; ctx.fillText('CRAYONS', W / 2, H * 0.47, W - 0.8)
    ctx.font = '600 0.6px Inter, sans-serif'; ctx.fillText('6 colors', W / 2, H * 0.64)
    ctx.fillStyle = '#c8452f'
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(i * 0.8, H * 0.3); ctx.lineTo(i * 0.8 + 0.4, H * 0.19); ctx.lineTo(i * 0.8 + 0.8, H * 0.3); ctx.fill() }
  })
  const carton = solid(facing(new THREE.BoxGeometry(W, D, H), W, H), mat({ map: label }))
  carton.position.set(0, 0, -H / 2)
  lying.add(carton, solid(new THREE.BoxGeometry(W - 0.5, D - 0.5, 0.1).translate(0, 0, -H - 0.03), mat({ color: '#3a2a1c' })))
  CRAYONS.forEach(([, color], n) => {
    if (SPILLED.some(([fell]) => fell === n)) return
    const x = (n - 2.5) * 0.98, tall = 1.3 + (n % 3) * 0.35, wax = mat({ color })
    lying.add(
      solid(new THREE.CylinderGeometry(0.36, 0.36, tall, 7).rotateX(Math.PI / 2).translate(x, 0.1, -H - tall / 2), wax),
      solid(new THREE.ConeGeometry(0.36, 0.8, 7).rotateX(-Math.PI / 2).translate(x, 0.1, -H - tall - 0.4), wax))
  })
  lying.rotation.y = -Math.PI / 2 - 0.05        // on its side, not quite square to the floor
  lying.position.set(-H / 2, 0, -W / 2 - 0.1)
  box.add(lying)
  for (const [n, x, y, turn] of SPILLED) {
    const [body, wrap] = crayonShape(), fallen = new THREE.Group()
    fallen.add(solid(body, mat({ color: CRAYONS[n][1] })), solid(wrap, mat({ color: '#f3ead2' })))
    fallen.position.set(x - H / 2, y, -0.4)
    fallen.rotation.z = turn
    box.add(fallen)
  }
  return box
}

// The one in the hand. Its tip is at its origin and it points along +y.
function crayonInHand(lit) {
  const wax = lit(new THREE.MeshStandardMaterial({ color: '#fff' }))
  const [body, wrap] = crayonShape()
  const crayon = new THREE.Group()
  crayon.add(solid(body, wax), solid(wrap, lit(new THREE.MeshStandardMaterial({ color: '#f3ead2' }))))
  for (const part of crayon.children) {
    part.receiveShadow = false
    part.renderOrder = 7                           // in front of everything, the held thing included
    part.material.depthTest = false                // which it is, so nothing can hide it
  }
  crayon.children[1].renderOrder = 7.1
  crayon.visible = false
  return { crayon, wax }
}

// ─── What gets drawn on ─────────────────────────────────────────────────────
// Wax skips over the tooth of whatever it is dragged across.
function grain() {
  const c = document.createElement('canvas'), roll = dice(3)
  c.width = c.height = 48
  const ctx = c.getContext('2d')
  for (let i = 0; i < 520; i++) { ctx.fillStyle = `rgba(0, 0, 0, ${0.25 + roll() * 0.6})`; ctx.fillRect(roll() * 48, roll() * 48, 1 + roll() * 1.6, 1 + roll() * 1.6) }
  return c
}
const GRAIN = grain()

// A see-through sheet of wax, w by h cm. Lines are given in cm from its middle,
// as x, z, x, z…
function ink(w, h, px) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(2, Math.round(w * px))
  canvas.height = Math.max(2, Math.round(h * px))
  const ctx = canvas.getContext('2d'), skips = ctx.createPattern(GRAIN, 'repeat')
  skips.setTransform(new DOMMatrix().scale(px / 22))
  const at = (x, z) => [(x + w / 2) * px, (z + h / 2) * px]
  return {
    canvas,
    line(color, points) {
      ctx.lineWidth = THICK * px; ctx.lineCap = ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(...at(points[0], points[1]))
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(...at(points[i], points[i + 1]))
      if (points.length === 2) ctx.lineTo(...at(points[0] + 0.01, points[1]))
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = color; ctx.globalAlpha = 0.92; ctx.stroke()
      ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = skips; ctx.globalAlpha = 1; ctx.stroke()
    },
    wipe() { ctx.clearRect(0, 0, canvas.width, canvas.height) },
  }
}

// The wax as something in the scene: a flat sheet, blended by hand so that it
// is drawn in its turn and things in front of it hide it.
function film(lit, wax, w, h) {
  const map = new THREE.CanvasTexture(wax.canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const material = lit(new THREE.MeshStandardMaterial({
    map, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }))
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), material)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.raycast = () => {}                        // nothing is behind wax as far as a pointer can tell
  return { mesh, map, material, dispose() { mesh.geometry.dispose(); material.dispose(); map.dispose() } }
}

// stage: what takes the pointer. rayAt(event): the ray under it. rayThrough(x, z):
// the ray from the eye to a place on the door. pick(ray): what on the door it
// hits, as { id, x, z, top }. surface(id): what that is, as { map, width, height }
// for a print, or { object, width, height, thickness, order() } for anything
// else. press(id, x, z): the tip is pushing on that thing there, or on nothing
// with no id. wake(): draw a frame. onChange(): something was drawn.
export function crayons({ stage, scene, lit, rayAt, rayThrough, pick, surface, press, wake, onChange }) {
  const box = crayonBox(lit), caster = new THREE.Raycaster(), { crayon, wax } = crayonInHand(lit)
  scene.add(box, crayon)
  let kept = {}
  try { kept = JSON.parse(localStorage.getItem(STORE_KEY)) || {} } catch { /* unreadable or blocked: nothing drawn yet */ }
  const keep = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(kept)) } catch { /* private window: it won't be kept */ } }

  let which = 'wide'                             // which layout of the fridge is up
  let door = null                                // the wax on the door itself
  const onThings = new Map()                     // and on each thing that has any, by id
  const pictures = new Map()                     // every print as it was before anyone drew on it
  let bright = 1

  // Where lines on a thing go. A print is drawn on itself, since it bends. Anything
  // else carries a film on its front.
  function waxOn(id) {
    if (id === undefined) return door
    if (onThings.has(id)) return onThings.get(id)
    const s = surface(id)
    if (!s) return null
    let made
    if (s.map) {
      const picture = s.map.image, px = picture.width / s.width
      if (!pictures.has(id)) {
        const before = document.createElement('canvas')
        before.width = picture.width; before.height = picture.height
        before.getContext('2d').drawImage(picture, 0, 0)
        pictures.set(id, before)
      }
      const layer = ink(s.width, s.height, px), ctx = picture.getContext('2d')
      const show = () => { ctx.drawImage(pictures.get(id), 0, 0); ctx.drawImage(layer.canvas, 0, 0); s.map.needsUpdate = true }
      made = { line(color, points) { layer.line(color, points); show() }, wipe() { layer.wipe(); show() } }
    } else {
      const w = s.width + 0.5, h = s.height + 0.5, layer = ink(w, h, 40), f = film(lit, layer, w, h), grown = s.object.scale.x
      f.mesh.scale.setScalar(1 / grown)                           // a letter is a scaled model, and the film is in real cm
      f.mesh.position.y = (s.thickness + 0.02) / grown
      f.material.color.setScalar(bright)
      Object.defineProperty(f.mesh, 'renderOrder', { get: () => s.order() + 0.4 })      // with its thing, in the hand or on the door
      s.object.add(f.mesh)
      made = { film: f, line(color, points) { layer.line(color, points); f.map.needsUpdate = true }, wipe() { s.object.remove(f.mesh); f.dispose() } }
    }
    onThings.set(id, made)
    return made
  }
  function repaint() {
    door.wipe()
    for (const w of onThings.values()) w.wipe()
    onThings.clear()
    for (const { c, on, p } of kept[which] ?? []) if (CRAYONS[c]) waxOn(on)?.line(CRAYONS[c][1], p)
  }

  let held = null                                // which crayon is in the hand, by number
  let down = null                                // the finger or button drawing, if one is
  let line = null                                // the line being drawn: { on, points }
  let lifted = false                             // the tip has just come off, and what it pressed has yet to spring back
  const hand = { x: 0, z: 0 }, tip = { x: 0, y: HOVER, z: 0 }        // where the hand is over the door, and the tip
  const fingers = new Map()                      // every finger down, and where it was last

  // ─── What says a crayon is in the hand ────────────────────────────────────
  const bar = document.createElement('div')
  bar.id = 'crayon-bar'
  bar.hidden = true
  const swatches = CRAYONS.map(([name, color], n) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', title: name })
    b.setAttribute('aria-label', `${name} crayon`)
    b.style.background = color
    b.addEventListener('click', () => take(n))
    return b
  })
  const tipText = Object.assign(document.createElement('span'), { textContent: matchMedia('(pointer: coarse)').matches ? 'Two fingers to scroll' : 'Right-click to put it down' })
  const done = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Done', className: 'done' })
  done.addEventListener('click', putDown)
  bar.append(...swatches, tipText, done)
  stage.append(bar)

  function take(n) {
    held = n
    wax.color.set(CRAYONS[n][1])
    stage.classList.add('crayon')
    swatches.forEach((b, i) => b.setAttribute('aria-pressed', i === n))
    bar.hidden = false
    wake()
  }
  function putDown() {
    down = null
    finish()
    held = null
    fingers.clear()
    crayon.visible = false
    stage.classList.remove('crayon')
    bar.hidden = true
    wake()
  }
  const onBox = e => {
    const ray = rayAt(e)
    caster.set(ray.origin, ray.direction)
    return caster.intersectObject(box, true).length > 0
  }
  function reach(e) {                            // the hand moves to where the pointer is
    const ray = rayAt(e), t = -ray.origin.y / ray.direction.y
    hand.x = ray.origin.x + ray.direction.x * t
    hand.z = ray.origin.z + ray.direction.z * t
  }
  function finish() {
    if (down === null) { press(); lifted = true }
    if (!line) return
    const lines = (kept[which] ??= [])
    lines.push({ c: held, on: line.on, p: line.points })
    while (lines.length > 1 && lines.reduce((sum, l) => sum + l.p.length, 0) > MOST) lines.shift()
    line = null
    keep()
    onChange()
  }
  // Puts wax down where the tip is now, on whatever is under it.
  function mark() {
    const hit = pick(rayThrough(tip.x, tip.z))
    const on = hit?.id, x = +(hit ? hit.x : tip.x).toFixed(2), z = +(hit ? hit.z : tip.z).toFixed(2)
    press(on, x, z)
    if (line && line.on !== on) finish()                          // it has run off one thing and onto another
    const sheet = waxOn(on)
    if (!sheet) return
    if (!line) {
      line = { on, points: [x, z] }
      sheet.line(CRAYONS[held][1], line.points)
      return
    }
    const n = line.points.length
    if (Math.hypot(x - line.points[n - 2], z - line.points[n - 1]) < 0.08) return
    sheet.line(CRAYONS[held][1], [line.points[n - 2], line.points[n - 1], x, z])
    line.points.push(x, z)
  }

  // These run before the fridge's own, and keep the pointer from it while a
  // crayon is out. Links and buttons still work.
  const mine = e => !e.target.closest('a, button')
  stage.addEventListener('pointerdown', e => {
    if (e.button || !mine(e)) return
    if (held === null) {
      if (!onBox(e)) return
      take(0)
      reach(e)
      Object.assign(tip, hand)
    } else if (onBox(e)) take((held + 1) % CRAYONS.length)       // another color
    else {
      fingers.set(e.pointerId, e.clientY)
      if (fingers.size === 1) {
        down = e.pointerId
        reach(e)
        if (e.pointerType !== 'mouse') Object.assign(tip, hand)   // a finger arrives from nowhere
        crayon.visible = true
        stage.setPointerCapture(e.pointerId)
      } else {                                                     // a second finger: they want to scroll
        const dot = line && line.points.length <= 6
        if (dot) line = null                                       // and the first only left a dot on its way down
        down = null
        finish()
        crayon.visible = false
        if (dot) repaint()
      }
    }
    e.preventDefault()
    e.stopPropagation()
    wake()
  }, true)
  stage.addEventListener('pointermove', e => {
    if (held === null) return
    if (fingers.size > 1 && fingers.has(e.pointerId)) {
      scrollBy(0, (fingers.get(e.pointerId) - e.clientY) / fingers.size)
      fingers.set(e.pointerId, e.clientY)
    } else if (e.pointerType === 'mouse' || down === e.pointerId) {
      reach(e)
      crayon.visible = true
      wake()
    }
  }, true)
  for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, e => {
    if (held === null) return
    fingers.delete(e.pointerId)
    if (down !== e.pointerId) return
    down = null
    tip.x = hand.x; tip.z = hand.z                 // the tip was still catching up. A quick tap or flick leaves its mark too
    mark()
    finish()
    if (e.pointerType !== 'mouse') crayon.visible = false
    wake()
  }, true)
  stage.addEventListener('contextmenu', e => {
    if (held === null) return
    e.preventDefault()
    e.stopPropagation()
    putDown()
  }, true)
  stage.addEventListener('pointermove', e => {
    if (held === null && e.pointerType === 'mouse') stage.classList.toggle('by-crayons', onBox(e))
  })
  document.documentElement.addEventListener('mouseleave', () => { crayon.visible = false; wake() })
  addEventListener('keydown', e => { if (e.key === 'Escape' && held !== null) putDown() })

  const lean = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
  return {
    // Lays out the wax for one layout of the fridge and redraws what was on it.
    // top and bottom are how far up and down the fridge it reaches, in cm from
    // the gap between the doors.
    spread(layout, { across, top, bottom }) {
      putDown()
      if (door) { scene.remove(door.film.mesh); door.film.dispose() }
      which = layout
      const tall = bottom - top, middle = (top + bottom) / 2, layer = ink(across, tall, 22), f = film(lit, layer, across, tall)
      f.mesh.position.set(0, 0.02, middle)
      f.mesh.renderOrder = 0.5                    // after the door and what is on it, which then hide it where they should
      f.material.color.setScalar(bright)
      scene.add(f.mesh)
      door = {
        film: f,
        line(color, points) { layer.line(color, points.map((v, i) => (i % 2 ? v - middle : v))); f.map.needsUpdate = true },
        wipe() { layer.wipe(); f.map.needsUpdate = true },
      }
      repaint()
    },
    // Moves the crayon in the hand on by a moment. Returns whether it is still moving.
    step(dt) {
      const sprung = lifted
      lifted = false
      if (held === null || !crayon.visible) return sprung
      // While drawing, the tip drags: it trails the hand and catches up when the hand stops.
      const follow = 1 - Math.exp(-dt * (down === null ? 38 : DRAG))
      tip.x += (hand.x - tip.x) * follow
      tip.z += (hand.z - tip.z) * follow
      const under = pick(rayThrough(tip.x, tip.z))?.top ?? 0, rest = under + (down === null ? HOVER : 0.04)
      tip.y += (rest - tip.y) * (1 - Math.exp(-dt * (down === null ? 30 : 60)))
      if (down !== null && tip.y - rest < 0.5) mark()
      // The hand leads and the tip follows, so the crayon leans into the stroke.
      lean.set(hand.x - tip.x, 0, hand.z - tip.z).multiplyScalar(0.5).add(GRIP).normalize()
      crayon.position.set(tip.x, tip.y, tip.z)
      crayon.quaternion.setFromUnitVectors(UP, lean)
      return sprung || down !== null || Math.hypot(hand.x - tip.x, hand.z - tip.z) > 0.004 || Math.abs(rest - tip.y) > 0.004
    },
    // Puts the box on the floor.
    stand(x, y, floor) { box.position.set(x, y, floor) },
    drawn: () => (kept[which]?.length ?? 0) > 0,
    wipe() {
      delete kept[which]
      line = null
      repaint()
      keep()
    },
    // Wax catches what light there is, so by night it is helped along to stay readable.
    brighten(by) {
      bright = by
      door?.film.material.color.setScalar(by)
      for (const w of onThings.values()) w.film?.material.color.setScalar(by)
    },
    putDown,
  }
}
