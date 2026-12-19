import * as THREE from 'three'
import { buildPrints } from './print-meshes.js'
import { blow } from './air.js'
import { addLights, lit, THEMES } from './light.js'
import { ps2Screen, smallPhoto } from './ps2.js'
import { LAYOUTS, THINGS, MAGNETS } from './layout.js'
import { buildLetter, buildMagnet } from './models.js'
import { buildKitchen } from './kitchen.js'
import { buildKnickknack } from './knickknacks.js'
import { crayons } from './crayons.js'
import { onTop } from './ontop.js'
import * as sound from './radio-sound.js'
import { Door } from './door.js'
import { landingMark, lay } from './landing.js'
import { PHONE } from './device.js'
import { perfReadout } from './perf.js'
import { PRINTS } from './prints.js'
import { magnetOf, toWorld } from './pile.js'
import { reliefOf } from './stacking.js'
import { track, trackOnce } from '../scripts/analytics'

const STORE_KEY = 'fridge-v4'                       // the doors are shorter than in v3, so its places would be off them
const canvas = document.getElementById('desk')
const stage = document.getElementById('stage')
const intro = document.getElementById('intro')
const corner = document.getElementById('corner')
const putBack = document.getElementById('put-back')
const spacer = document.getElementById('spacer')
const phone = matchMedia('(max-width: 700px)')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const shape = () => (phone.matches ? 'phone' : 'wide')
const layout = () => LAYOUTS[shape()]
const theme = () => document.documentElement.dataset.theme

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.BasicShadowMap      // ps2.js does its own softening
renderer.shadowMap.autoUpdate = false
const screen = ps2Screen(renderer)
const perf = new URLSearchParams(location.search).has('perf') && perfReadout(canvas)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, 1, 10, 600)
camera.up.set(0, 0, -1)
const { setLights, keepDustAround } = addLights(scene)

// ─── Everything on the door ─────────────────────────────────────────────────
const photoPaper = material => {
  if (material.map) material.map = smallPhoto(material.map, material.normalMap)
  return lit(material)
}
const photos = await buildPrints({ scene, lit: photoPaper, anisotropy: 1 })
for (const p of photos) {
  const spec = MAGNETS[p.id], built = buildMagnet(spec, lit)
  p.magnet = { x: spec.x, z: -p.sheet.height / 2 + spec.down, radius: built.radius, relief: reliefOf(built.mesh) }
  p.magnetMesh = built.mesh
  p.parts = [p.mesh, built.mesh]
  scene.add(built.mesh)
}
// The timer and the plates are lettered in the page's font.
await Promise.all(['400', '500', '600', '700'].map(w => document.fonts.load(`${w} 16px Inter`))).catch(() => {})
// Too slow: the visitor has been given the plain page by now, so leave it alone.
if (document.documentElement.dataset.fridge !== 'loading') throw new Error('The fridge took too long to load')

// The letter magnets are sized by the layout, so a phone and a desktop each
// get their own.
function buildThings() {
  const { letters } = layout()
  return THINGS.map(spec => {
    const built = spec.kind === 'letter'
      ? buildLetter({ ...spec, size: letters }, lit)
      : buildKnickknack(spec, lit)
    const object = built.object ?? built.mesh
    const parts = []
    object.traverse(o => o.isMesh && parts.push(o))
    // The timer is heard, and counted.
    if (spec.kind === 'timer') built.listen({
      tick: sound.tock, crank: sound.ratchet, ring: sound.ring, wake,
      started: minutes => track('pomodoro_started', { minutes }),
      finished: phase => track('pomodoro_finished', { phase }),
    })
    return { id: spec.id, spec, ...built, object, parts, relief: reliefOf(object) }
  })
}
let things = [], door = null

// Whatever is in the hand is drawn last over a cleared depth buffer, so it
// never appears to cut through the things it is passing in front of.
const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }))
curtain.frustumCulled = false
curtain.renderOrder = 1
curtain.visible = false
curtain.onBeforeRender = r => r.clearDepth()
scene.add(curtain)
const landing = landingMark(renderer)
scene.add(landing.mark)
function traceLanding(id) {
  const photo = photos.find(p => p.id === id)
  if (photo) {
    const { magnet, sheet, mesh, magnetMesh } = photo
    landing.trace([
      { geometry: sheet.geometry, matrix: new THREE.Matrix4(), map: id === 'torn' ? mesh.material[0].map : null },
      { geometry: magnetMesh.geometry, matrix: new THREE.Matrix4().makeTranslation(magnet.x, 0, magnet.z), pin: true },
    ], sheet.reach)
    return
  }
  const { object, parts } = thing(id), toThing = new THREE.Matrix4().makeScale(...object.scale).multiply(object.matrixWorld.clone().invert())
  landing.trace(parts.map(p => ({ geometry: p.geometry, matrix: toThing.clone().multiply(p.matrixWorld) })), door.items.get(id).reach)
}
function markHeld(id) {
  const stuck = id ? door.stickers(door.items.get(id)).map(e => e.id) : []
  curtain.visible = id !== null
  for (const t of [...photos, ...things]) for (const part of t.parts)
    part.renderOrder = (t.id === id ? 2 : stuck.includes(t.id) ? 3 : 0) + (part.userData.late ? 0.5 : 0)
}

// ─── Arrangement ────────────────────────────────────────────────────────────
// A place on the freezer keeps its place on a freezer of another height.
const fitted = z => (z < 0 ? freezerZ((z - layout().measured / 2) / freezerSpread(layout().measured)) : z)
// The crayon the fridge starts with: `drawn` in layout.js, as fridgeLayout() gave it.
// Lines on the door itself are fitted to the freezer like everything else. Lines on a thing go where it goes.
function startingDrawing() {
  return (layout().drawn ?? []).map(line => (line.on ? line : { ...line, p: line.p.map((v, i) => (i % 2 ? +fitted(v).toFixed(2) : v)) }))
}
function startingPlaces() {
  const { start } = layout()
  // The words take up more of a narrow door. Whatever was below them is squeezed
  // into the room that is left, so that nothing ends up underneath.
  const { text, textEnd } = layout(), was = fitted(textEnd), now = freezerZ(text) + intro.offsetHeight / view.scale, floor = -1.2
  // It is a thing's top edge that the words would cover, so that is what is moved clear.
  const half = id => (photos.find(p => p.id === id)?.sheet.height ?? thing(id).height) / 2
  const head = freezerZ(text)                    // where the words begin. What is above that is above them, and stays
  const clear = (z, id) => {
    const top = Math.max(was, z - half(id))
    if (now <= was || z >= 0 || z <= head || z + half(id) < was) return z
    return Math.min(floor, z + now + 0.5 + (top - was) * (floor - now - 0.5) / (floor - was) - top)
  }
  // And what hangs beside them is moved out sideways, as far as the door allows.
  const wide = id => (photos.find(p => p.id === id)?.sheet.width ?? thing(id).width) / 2
  const reach = intro.offsetWidth / view.scale / 2 + 0.3
  const aside = (x, z, id) => {
    if (z <= head || z - half(id) > now || Math.abs(x) < wide(id) || Math.abs(x) - wide(id) >= reach) return x
    const edge = view.width / 2 - (view.sideHandles && x > 0 ? 6.5 : 1) - wide(id)
    return Math.sign(x) * Math.max(Math.abs(x), Math.min(edge, reach + wide(id)))
  }
  return Object.fromEntries(Object.entries(start)
    .filter(([id]) => thing(id) || PRINTS.some(p => p.id === id))
    .map(([id, p]) => { const z = fitted(p.z); return [id, { ...p, x: aside(p.x, z, id), z: clear(z, id) }] }))
}
let saved = {}
try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {} } catch { /* unreadable or blocked: start from the default */ }
function store() { try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)) } catch { /* private window: it just won't be kept */ } }
function remember(places) {
  if (places) saved[shape()] = places
  else delete saved[shape()]
  putBack.hidden = !places && !marks.drawn()
  store()
}
function arrange() {
  seen.clear()
  Object.assign(over, { meshes: null, key: null, shown: 0 })      // what the line was around is about to be rebuilt
  screen.outline(0, [])
  for (const t of things) { scene.remove(t.object); t.dispose?.() }
  things = buildThings()
  for (const t of things) scene.add(t.object)
  door = new Door(photos, things)
  const start = startingPlaces(), mine = saved[shape()]
  // Only what this layout has: an older visit may remember things since removed.
  // And anything added since goes where it starts, on top.
  const kept = mine && { ...Object.fromEntries(Object.entries(mine).filter(([id]) => id in start)), ...Object.fromEntries(Object.entries(start).filter(([id]) => !mine[id])) }
  door.arrange(kept || start)
  for (const t of [...photos, ...things]) for (const part of t.parts) part.visible = !door.items.get(t.id).away
  markHeld(null)
  marks.spread(shape(), { across: layout().across, top: phone.matches ? -37 : -41, bottom: layout().fridge + 10 }, startingDrawing())
  putBack.hidden = !mine && !marks.drawn()
  if (import.meta.env.DEV) window.photoDesk = { pile: door, camera, scene, renderer, wake }      // for poking at it
}

// ─── View ───────────────────────────────────────────────────────────────────
// The fridge is as wide as the window, less a strip of room either side, and
// the freezer door is as tall as the window, with a peek of the door below. The
// page scrolls down the rest. The canvas only ever covers the window: scrolling
// moves the camera down the fridge.
const view = {}
function measure() {
  const w = stage.clientWidth, h = stage.clientHeight
  const { across, margin, above, attic, fridge, sideHandles, tallFreezer } = layout()
  const half = Math.tan(camera.fov * Math.PI / 360), scale = w / across          // pixels per centimetre at the door
  const tall = tallFreezer ?? Math.max(26, Math.min(36, h / scale - above - 2.6))
  const below = 8.6                                // kick plate, and enough floor for the crayons
  Object.assign(view, {
    w, h, scale, far: h / scale / 2 / half, width: across - margin * 2,
    top: -tall, seam: 0, bottom: fridge, sideHandles, start: -tall - above - attic, attic,
  })
  spacer.style.height = `${(fridge + below - view.start) * scale}px`
  // The words keep to the gap between what hangs either side of them, and wrap sooner on a narrow window.
  intro.style.maxWidth = layout().textWide ? `${layout().textWide * scale}px` : ''
}
// Where a place given from the middle of the freezer door is. Things sit a
// little closer together on a short door.
const freezerSpread = top => Math.max(0.86, Math.min(1.2, -top / 30))
const freezerZ = z => view.top / 2 + z * freezerSpread(view.top)

// The camera leans a little toward the mouse, as a head would. Centimetres.
// It only ever answers the hand, so Reduce Motion makes it smaller and keeps it.
// On a phone it leans toward something being carried, and a finger pulling
// sideways on bare door swings the view until it lets go.
const LEAN = 2.6
const lean = { x: 0, goal: 0 }
function leanTo(across) {                           // -1 is the left of the window, 1 the right
  lean.goal = Math.max(-1, Math.min(1, across)) * LEAN * (calm.matches ? 0.7 : 1)
  wake(false)
}
function leaning(dt) {                              // returns whether it is still getting there
  lean.x += (lean.goal - lean.x) * (1 - Math.exp(-dt * 5))
  if (Math.abs(lean.goal - lean.x) < 0.004) lean.x = lean.goal
  return lean.x !== lean.goal
}
let pulling = null                                  // a finger on bare door
addEventListener('pointermove', e => {
  pointer = { clientX: e.clientX, clientY: e.clientY }
  if (e.pointerType === 'mouse' || press?.at.pointerId === e.pointerId) leanTo(e.clientX / view.w * 2 - 1)
  else if (pulling?.id === e.pointerId) leanTo((pulling.x - e.clientX) / view.w * 2.5)
})
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, e => {
  if (e.pointerType === 'mouse') return
  pulling = pointer = null
  leanTo(0)
})
document.documentElement.addEventListener('mouseleave', () => { pointer = null; leanTo(0) })

// The words, links and signup hang this far in front of the door, in cm, so
// they slide a little against it as the view moves.
const FLOAT = 7

// The page opens on the freezer door. Above that is the top of the fridge, a
// scroll away. This is how far down the page the freezer is, in pixels.
// `rise` in layout.js is how many centimetres higher than the freezer's own top
// edge of the window it opens, and fridgeCamera() in the console tries another.
let tryRise = null
const rise = () => tryRise ?? layout().rise ?? 0
const home = () => Math.max(0, view.attic - rise()) * view.scale

// On arriving, the view starts at the top of the fridge and settles down onto
// the freezer door as the picture fades in. Centimetres still to go.
const SETTLE = 3.2                                  // seconds
const arrival = { left: 0, from: 0, since: 0 }
function arrive() {
  arrival.from = view.attic * (calm.matches ? 0.3 : 1)
  arrival.left = arrival.from
  arrival.since = 0
  wake(false)
}
function settling(dt) {                             // returns whether it is still on its way
  if (!arrival.left) return false
  arrival.since += dt
  const t = Math.min(1, arrival.since / SETTLE)
  arrival.left = arrival.from * (1 - t) ** 3          // quick away, then a long slow stop
  return t < 1
}

function lookDown() {
  const { far, start, scale, h } = view
  const z = Math.max(start + h / 2 / scale, start + (Math.max(0, scrollY) + h / 2) / scale - arrival.left)
  sound.near(1 - Math.min(1, Math.max(0, (z - view.top) / (view.bottom - view.top))))
  camera.position.set(lean.x, far, z - far * 0.03)      // eyes a touch above the middle
  camera.lookAt(lean.x * 0.25, 0, z)
  camera.updateMatrixWorld()
  keepDustAround({ width: view.w / scale * 1.1, height: h / scale * 1.15, z, dot: canvas.height / 2 / Math.tan(camera.fov * Math.PI / 360) })
}

let kitchen = null, builtFor = ''
function furnish() {
  const key = [view.width.toFixed(1), view.top.toFixed(1), view.bottom.toFixed(1)].join()
  if (key === builtFor) return
  builtFor = key
  if (kitchen) {
    scene.remove(kitchen.object)
    kitchen.dispose()
  }
  kitchen = buildKitchen(view, lit)
  scene.add(kitchen.object)
  marks.stand(-view.width / 2 + (view.sideHandles ? 8.5 : 5.2), 5.5, view.bottom + 4.3)      // on the floor, in front of the kick plate
  upTop.place({ radio: view.sideHandles ? -3.6 : -3.9, mug: view.sideHandles ? 8.2 : 6.8, shelf: view.top - 0.3 })      // together, in the middle
}
// The fridge changed size. Things nobody has touched go back to their places on
// the new one; an arrangement someone made is only nudged to stay on the door.
function refit() {
  if (!saved[shape()]) {
    door.arrange(startingPlaces())
    return
  }
  const { x: side, top, bottom } = door.area, within = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  door.arrange(Object.fromEntries(Object.entries(door.places()).map(([id, p]) => [id, { ...p, x: within(p.x, -side, side), z: within(p.z, top + 2, bottom - 2) }])))
}
function frame() {
  if (!stage.isConnected) return                   // on another page. Coming back changes the stage's size, which calls this
  const was = view.scale && scrollY / view.scale       // how far down the fridge, which a new size should not change
  measure()
  if (was !== undefined && Math.abs(scrollY - was * view.scale) > 1) scrollTo(0, was * view.scale)
  const { w, h } = view
  screen.resize(w, h)
  canvas.style.cssText += `; top: 0; width: ${w}px; height: ${h}px`
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  lookDown()
  furnish()
  const resized = door.area.width !== undefined && Math.abs(door.area.width - view.width) + Math.abs(door.area.top + 0.5 - view.top - 1) > 0.05
  door.area = {
    width: view.width, x: view.width / 2 - (view.sideHandles ? 6.5 : 1), top: view.top + 0.5, bottom: view.bottom - 0.5 }
  if (resized && !door.held) refit()
  wake()
}
function onScreen(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera)
  return { x: (v.x + 1) / 2 * stage.clientWidth, y: (1 - v.y) / 2 * stage.clientHeight }
}

// ─── The signup form ────────────────────────────────────────────────────────
const field = document.getElementById('signup-email')
field.addEventListener('focus', reveal)
// Tabbing to the field, or a phone's keyboard opening over it, has to bring it
// into view, since it rides on the scene and not on the page.
function reveal() {
  if (document.activeElement !== field) return
  const { offsetTop: top, height } = visualViewport, y = field.getBoundingClientRect().top
  if (y < top + 60 || y > top + height - 120) scrollBy({ top: y - top - height * 0.45, behavior: calm.matches ? 'auto' : 'smooth' })
}
visualViewport.addEventListener('resize', reveal)
addEventListener('scroll', () => wake(false), { passive: true })

function dress(power = 1) {
  setLights(theme(), power)
  screen.glow(THEMES[theme()].glow)
  marks.brighten(theme() === 'dark' ? 2.4 : 1)
}

// ─── What the mouse is over ─────────────────────────────────────────────────
// Anything that answers a click gets a thin white line around it while the
// mouse is on it. The line comes and goes quickly, and it is faint.
const SHOWN = 0.75                                  // how strong the line gets, 0 to 1
const over = { meshes: null, key: null, shown: 0 }
function whatIsUnder(e) {
  if (door.held || press || e.target.closest?.('a, button, input, #crayon-bar')) return null
  const crayon = marks.under(e)
  if (crayon) return { key: crayon[0], meshes: crayon }
  if (marks.out) return null                          // with a crayon in the hand, everything else is something to draw on
  const radio = upTop.under(e)
  if (radio) return { key: radio[0], meshes: radio }
  const id = door.pick(rayAt(e))?.id, it = id && (photos.find(p => p.id === id) ?? thing(id))
  return it ? { key: id, meshes: it.parts } : null
}
function pointAt(e) {
  const now = e && whatIsUnder(e)
  if ((now?.key ?? null) === over.key) return
  over.key = now?.key ?? null
  if (now) {                                          // a new thing starts from nothing. The old one fades where it is
    over.meshes = now.meshes
    over.shown = 0
    screen.outline(0, now.meshes)
  }
  wake(false)
}
function fading(dt) {                                // returns whether the line is still coming or going
  const goal = over.key === null ? 0 : SHOWN
  if (over.shown === goal) return false
  over.shown += (goal - over.shown) * (1 - Math.exp(-dt * 16))
  if (Math.abs(goal - over.shown) < 0.01) over.shown = goal
  screen.outlineStrength(0, over.shown)
  if (!over.shown) { over.meshes = null; screen.outline(0, []) }
  return true
}
stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pointAt(e) })
stage.addEventListener('pointerdown', () => pointAt(null))
document.documentElement.addEventListener('mouseleave', () => pointAt(null))

// ─── Googly eyes ────────────────────────────────────────────────────────────
// An eye watches the mouse, or a finger moving something, while it is close by.
const NOTICE = 6.5                                   // cm
let pointer = null                                  // where it is in the window
const seen = new Map()                              // what each eye was last watching
function watch() {                                  // returns whether an eye has something new to look at
  const ray = pointer && rayAt(pointer), t = ray && -ray.origin.y / ray.direction.y
  const at = ray && { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t }
  let news = false
  for (const eye of things) {
    if (!eye.look) continue
    const it = door.items.get(eye.id), was = seen.get(eye.id) ?? null
    const near = at && !it.away && !door.inHand(it) && Math.hypot(at.x - it.x, at.z - it.z) < NOTICE
    const now = near ? at : null
    if (!now && !was) continue
    if (now && was && Math.hypot(now.x - was.x, now.z - was.z) < 0.02) continue
    eye.look(now)
    seen.set(eye.id, now)
    news = true
  }
  return news
}

// ─── Drawing ────────────────────────────────────────────────────────────────
// Every frame while something moves. While only the light and the dust do, about
// 30 a second, without shadows or physics. After a while alone, not at all.
const STILL = 30                                    // ms between those
const ALONE = PHONE ? 45_000 : 180_000              // ms
let woken = 0, nudged = false
let stirred = true                                  // anything but the page scrolling has happened
let unsaved = false, running = false, last = 0, warm = calm.matches ? 1 : 0
function wake(stir = true) {
  stirred ||= stir
  nudged = true
  woken = performance.now()
  if (running) return
  running = true
  last = performance.now()
  requestAnimationFrame(tick)
}
function tick(now) {
  if (!stage.isConnected) return void (running = false)      // on another page: nothing to draw, though the radio may play on
  const quiet = !stirred && !nudged && lean.x === lean.goal
  if (quiet && now - last < STILL) return requestAnimationFrame(tick)
  // A longer gap at rest is the browser holding back a page nobody can see, not a slow device.
  const gap = now - last, telling = !quiet || (gap > STILL * 2 && gap < 250)
  if (telling && screen.keepUp(gap)) screen.resize(view.w, view.h)
  nudged = false
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000))
  last = now
  const swaying = leaning(dt) | settling(dt) | fading(dt)
  if (door.held && press) {
    // Carrying something to the edge of the window scrolls along with it.
    const { clientX, clientY } = press.at, edge = press.touch ? 56 : 80
    const pull = Math.max(0, clientY - innerHeight + edge) - Math.max(0, edge - clientY)
    if (press.far && pull) scrollBy(0, pull * (press.touch ? 9 : 14) * dt)
    lookDown()
    door.point(rayAt({ clientX, clientY: clientY - press.lift }))
  }
  if (watch()) stirred = true
  if (marks.step(dt)) stirred = true
  const moving = stirred && stir(dt)
  blow(dt, calm.matches)
  upTop.step(dt, { gentle: calm.matches, dim: theme() === 'dark' })
  lookDown()
  // Held off the door on the line from the eye, as it is when the page opens, to
  // their place on the door: so they open where they were put, and drift from there.
  const place = freezerZ(layout().text), eye = view.start + (home() + view.h / 2) / view.scale - view.far * 0.03
  const words = onScreen(0, FLOAT, place + (eye - place) * FLOAT / view.far)
  intro.style.top = `${words.y}px`
  intro.style.left = `${words.x}px`
  if (phone.matches) corner.style.translate = `0 ${-Math.max(0, scrollY - home())}px`      // it would cover things further down
  screen.draw(scene, camera, stirred)
  if (perf) perf()
  stirred = moving || !!door.held || !!playing
  if (!stirred && !swaying && unsaved) {
    remember(door.places())
    unsaved = false
  }
  running = stirred || swaying || upTop.on || now - woken < ALONE         // a radio left on keeps its tube lit
  if (running) requestAnimationFrame(tick)
}
// Moves everything on by a moment. Returns whether anything is still moving.
function stir(dt) {
  let moving = door.step(dt)
  for (const t of things) {
    const it = door.items.get(t.id)
    if (!it.away && t.step?.(dt, it)) moving = true
  }
  if (warm < 1) {
    warm = Math.min(1, warm + dt / 0.9)
    dress(warm * warm * (3 - 2 * warm))
    moving = true
  }
  for (const { id, mesh, sheet, magnetMesh } of photos) {
    const it = door.items.get(id)
    sheet.upload()
    mesh.position.set(it.x, 0, it.z)
    mesh.rotation.y = it.r
    if (!it.away) {
      const m = magnetOf(it, sheet.y)
      lay(magnetMesh, { ...m, ...m.rest })
    }
  }
  for (const { id, object } of things) {
    const it = door.items.get(id)
    lay(object, it)
  }
  // A click is not a move, so the outline waits until the hand has gone somewhere.
  if (landing.show(door.held && press?.far ? door.landing() : null, dt)) moving = true
  return moving
}

// ─── Hands ──────────────────────────────────────────────────────────────────
const caster = new THREE.Raycaster()
function rayAt(e) {
  const c = canvas.getBoundingClientRect()
  caster.setFromCamera(new THREE.Vector2((e.clientX - c.left) / c.width * 2 - 1, 1 - (e.clientY - c.top) / c.height * 2), camera)
  return caster.ray.clone()
}
const thing = id => things.find(t => t.id === id)
// What a thing on the door is called in analytics: photo, letter, word, timer or googlyEye.
const kindOf = id => thing(id)?.spec.kind ?? 'photo'
let playing = null                                  // a thing using the finger itself: a pen, a dial
let press = null                                    // where and when the finger went down
stage.addEventListener('pointerdown', e => {
  if (e.button || press || waiting || e.target.closest('a, #signup, #corner, #crayon-bar')) return
  const hit = door.pick(rayAt(e))
  if (!hit && e.pointerType !== 'mouse') pulling = { id: e.pointerId, x: e.clientX }
  if (!hit) return
  if (e.pointerType === 'mouse') {
    e.preventDefault()
    pickUp(hit, e)
  } else waiting = { hit, at: e, x: e.clientX, y: e.clientY, timer: setTimeout(() => pickUp(hit, waiting.at), HOLD) }
})
// A finger could be about to scroll, tap or pick something up, and the door is
// covered in things. So a swipe up or down scrolls, whatever it started on.
// Holding still, or pulling sideways, picks the thing up.
const HOLD = 190                                    // ms
let waiting = null                                  // a finger that has not made up its mind
const otherFinger = e => { const mine = (press ?? waiting)?.at; return !!mine && mine.pointerId !== e.pointerId }
function forget() {
  clearTimeout(waiting?.timer)
  waiting = null
}
function pickUp(hit, e) {
  forget()
  const touch = e.pointerType !== 'mouse', it = door.items.get(hit.id)
  document.activeElement?.blur()
  stage.setPointerCapture(e.pointerId)
  // Something smaller than a fingertip is held above the finger, to be seen.
  const lift = touch && (it.sheet ?? it).height * view.scale < 90 ? 44 : 0
  press = { hit, at: e, x: e.clientX, y: e.clientY, t: performance.now(), far: false, lift, touch }
  const t = thing(hit.id)
  if (t?.hold?.(hit)) playing = t
  else {
    door.grab(hit)
    door.point(rayAt(e))
    markHeld(hit.id)
    traceLanding(hit.id)
  }
  if (touch) {
    navigator.vibrate?.(8)
    hint.done()
  }
  stage.classList.add('holding')
  wake()
}
stage.addEventListener('pointermove', e => {
  if (otherFinger(e)) return
  if (waiting) {
    const dx = Math.abs(e.clientX - waiting.x), dy = Math.abs(e.clientY - waiting.y)
    waiting.at = e
    if (dx > 9 && dx > dy * 1.3) pickUp(waiting.hit, e)
    else if (dy > 9) forget()                      // the browser is scrolling
    return
  }
  const ray = rayAt(e)
  if (press) press.at = e
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) press.far = true
  if (playing) {
    for (const step of e.getCoalescedEvents?.() ?? [e]) playing.drag(door.pointOn(playing.id, rayAt(step)))
    wake()
  } else if (door.held) wake()
  else if (e.pointerType === 'mouse') {
    const hit = door.pick(ray)
    stage.style.cursor = hit ? 'grab' : ''
  }
})
function tap(hit) {
  const toy = thing(hit.id)
  if (toy?.tap) toy.tap(hit)
  else {
    door.flick(hit.id)
    unsaved ||= !!saved[shape()]                     // where it comes to rest is part of an arrangement someone made
  }
  trackOnce(`fridge_${kindOf(hit.id)}_tapped`)
}
function letGo() {
  if (!press) return
  const { hit, far, t } = press, tapped = !far && performance.now() - t < 350
  if (playing) {
    playing.letGo()
    if (far) trackOnce(`fridge_${kindOf(hit.id)}_turned`)
  } else {
    door.release()
    if (far) trackOnce(`fridge_${kindOf(hit.id)}_moved`)
    remember(door.places())
    unsaved = true
  }
  playing = press = null
  if (tapped) {
    tap(hit)
  }
  stage.classList.remove('holding')
  wake()
}
stage.addEventListener('pointerup', e => {
  if (otherFinger(e)) return
  if (!waiting) return letGo()
  const { hit } = waiting
  forget()
  tap(hit)
  wake()
})
stage.addEventListener('pointercancel', e => {
  if (otherFinger(e)) return
  forget()
  letGo()
})
// Once something is in the hand the page must not scroll under it.
stage.addEventListener('touchmove', e => { if (press && e.cancelable) e.preventDefault() }, { passive: false })
stage.addEventListener('contextmenu', e => { if (press || waiting) e.preventDefault() })

// Nothing on a phone says the things can be picked up, so say it once.
const hint = (() => {
  const KEY = 'fridge-hint', seen = () => { try { return localStorage.getItem(KEY) } catch { return true } }
  if (!matchMedia('(pointer: coarse)').matches || seen()) return { done() {} }
  const note = Object.assign(document.createElement('p'), { id: 'fridge-hint', textContent: 'Press and hold anything to move it' })
  stage.append(note)
  return { done() { note.remove(); try { localStorage.setItem(KEY, '1') } catch { /* it will say it again */ } } }
})()

putBack.addEventListener('click', () => {
  trackOnce('fridge_put_back')
  unsaved = false
  markHeld(null)
  if (calm.matches) door.arrange(startingPlaces())
  else door.glideTo(startingPlaces())
  marks.wipe()
  remember(null)
  wake()
})
// The toggle itself is in pages/index.astro.
new MutationObserver(() => { dress(); wake() }).observe(document.documentElement, { attributeFilter: ['data-theme'] })
let reshaped = false                                // the layout changed while on another page
function reshape() {
  reshaped = !stage.isConnected
  if (reshaped) return
  // Whatever was in the hand goes back where it was last saved. Letting go of it
  // properly would save this layout's places under the other one's name.
  forget()
  playing?.letGo()
  playing = press = null
  unsaved = false
  stage.classList.remove('holding')
  marks.putDown()
  measure()
  arrange()
  frame()
}
phone.addEventListener('change', reshape)
// A phone can take the graphics away from a page in the background.
canvas.addEventListener('webglcontextrestored', () => { builtFor = ''; frame() })

// ─── On top of the fridge ───────────────────────────────────────────────────
const radioSwitch = document.getElementById('radio-switch')
function switchRadio(on) {
  sound.clunk(on)
  sound.play(on)                                    // showSound, below, hears of it and moves the switch
  trackOnce(on ? 'fridge_radio_on' : 'fridge_radio_off')
}
// Where the knobs were left is kept between visits.
const knobs = sound.knobs()
const keepKnobs = () => { try { localStorage.setItem('fridge-radio', JSON.stringify(knobs)) } catch { /* private window: it won't be kept */ } }
const upTop = onTop({
  stage, scene, lit, rayAt, wake, onSwitch: switchRadio, ...knobs,
  onVolume: v => { sound.volume(v); sound.click(0.25); knobs.volume = +v.toFixed(3); keepKnobs(); trackOnce('fridge_radio_volume') },
  onTune: by => { sound.tune(by); sound.click(0.5); knobs.station += by; knobs.tuned = true; keepKnobs(); trackOnce('fridge_radio_tuned') },
})
radioSwitch.addEventListener('click', () => switchRadio(!upTop.on))

// One switch for every sound the page makes, kept between visits.
const soundToggle = document.getElementById('sound-toggle')
soundToggle.addEventListener('click', () => {
  const on = sound.silenced()
  sound.mute(!on)
  trackOnce(on ? 'fridge_sound_on' : 'fridge_sound_off')
})
// The radio can also be switched, and the sound silenced, from the header of
// another page (components/Header.astro). Either way, this shows how things are.
function showSound() {
  const on = !sound.silenced()
  soundToggle.setAttribute('aria-pressed', on)
  soundToggle.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'
  if (upTop.on !== sound.playing()) {
    upTop.switch(sound.playing(), sound.hear)
    radioSwitch.setAttribute('aria-pressed', sound.playing())
    wake()
  }
}
addEventListener('radio', showSound)
showSound()

const COATED = ['glossy', 'postcard', 'instant']      // prints a crayon slides on. The rest are bare paper
const rayThrough = (x, z) => new THREE.Ray(camera.position.clone(), new THREE.Vector3(x, 0, z).sub(camera.position).normalize())
const SHY = 0.22                                    // how close to a magnet's edge a crayon gets, cm
const waxRay = new THREE.Raycaster()
const marks = crayons({
  stage, scene, lit, rayAt, wake,
  onChange: () => { putBack.hidden = false; trackOnce('fridge_crayon_drawn') },
  onTake: meshes => { screen.outline(1, meshes); screen.outlineStrength(1, 0.75); wake(false) },
  onDoor: (x, z) => Math.abs(x) <= view.width / 2 && z >= view.top && z <= view.bottom,
  // A magnet stands off the door, so a crayon cannot mark right up to its edge.
  // Looked for along the line of sight, since that is how the edge is seen.
  byMagnet(x, z, on) {
    for (const p of photos) {
      const it = door.items.get(p.id), at = toWorld(it, p.magnet.x, p.magnet.z)
      if (!it.away && Math.hypot(x - at.x, z - at.z) < p.magnet.radius + SHY) return true
    }
    for (const t of things) {
      const it = door.items.get(t.id)
      if (t.id === on || it.away || Math.hypot(x - it.x, z - it.z) > it.reach + SHY) continue
      for (const [dx, dz] of [[SHY, 0], [-SHY, 0], [0, SHY], [0, -SHY]]) {
        const ray = rayThrough(x + dx, z + dz)
        waxRay.set(ray.origin, ray.direction)
        if (waxRay.intersectObject(t.object, true).length) return true
      }
    }
    return false
  },
  press: (id, x, z) => door.press(door.items.get(id)?.sheet ? id : undefined, x, z),
  rayThrough,
  // What a ray hits on the door, and how far its front is from the door there.
  pick(ray) {
    // A letter is not the box around it. Wax beside one belongs to what is behind it.
    waxRay.set(ray.origin, ray.direction)
    const hit = door.pick(ray, id => waxRay.intersectObject(thing(id).object, true).length === 0), it = hit && door.items.get(hit.id)
    return hit && { ...hit, top: it.sheet ? Math.max(0, it.sheet.topAt(hit.x, hit.z, it.sheet.y)) : it.y + it.thickness }
  },
  surface(id) {
    const photo = photos.find(p => p.id === id), t = thing(id), it = door.items.get(id)
    if (photo) return { map: photo.mesh.material[0].map, width: photo.sheet.width, height: photo.sheet.height, feel: COATED.includes(PRINTS.find(p => p.id === id).kind) ? 'gloss' : 'paper' }
    return t && { feel: 'plastic', object: t.object, width: it.width, height: it.height, thickness: it.thickness, order: () => t.parts[0].renderOrder }
  },
})

// For James, from the browser's console: where everything on the fridge is now,
// as text to paste back when saying how it should start out. `copy(fridgeLayout())`
// puts it on the clipboard. `crayon` is whatever has been drawn, to go in the layout's `drawn`. Places are cm from the middle of the fridge's
// width (x) and down from the gap between the doors (z), and r is degrees of tilt.
// Also for James: what the timer sounds like when it goes off.
window.fridgeAlarm = () => sound.ring()
// And where the view comes to rest when the page opens: fridgeCamera(1.5) tries it
// 1.5 cm higher than the freezer's top edge, fridgeCamera(-1) a centimetre lower,
// and fridgeCamera() says where it is. The number is what to send back.
window.fridgeCamera = to => {
  if (typeof to === 'number') {
    tryRise = to
    scrollTo(0, home())
    wake()
  }
  const text = `{ "layout": "${shape()}", "window": "${innerWidth}x${innerHeight}", "rise": ${rise()} }`
  console.log(text)
  return text
}
window.fridgeLayout = () => {
  const round = v => Math.round(v * 100) / 100
  const places = Object.entries(door.places()).map(([id, p]) => `    "${id}": { "x": ${round(p.x)}, "z": ${round(p.z)}, "r": ${round(p.r)} }`)
  const crayon = marks.lines().map(line => `    ${JSON.stringify(line)}`)
  const text = `{\n  "layout": "${shape()}",\n  "window": "${innerWidth}x${innerHeight}",\n  "freezerTop": ${round(view.top)},\n  "fridgeBottom": ${round(view.bottom)},\n  "doorWidth": ${round(view.width)},\n  "places": {\n${places.join(',\n')}\n  },\n  "crayon": [\n${crayon.join(',\n')}\n  ]\n}`
  console.log(text)
  return text
}

measure()
arrange()
dress(warm)
new ResizeObserver(() => (reshaped ? reshape() : frame())).observe(stage)
frame()
history.scrollRestoration = 'manual'               // it always opens on the freezer door
scrollTo(0, home())
arrive()
document.documentElement.dataset.fridge = 'on'
trackOnce('fridge_shown', { layout: shape() })
