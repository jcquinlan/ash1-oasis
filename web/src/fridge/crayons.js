import * as THREE from 'three'
import { solid } from './models.js'
import { dice, facing, painted } from './surfaces.js'

// A box of crayons on the kitchen floor. Click it to take one, then draw over
// the fridge and everything on it. Right-click, Esc or Done puts it down. On a
// phone one finger draws and two scroll. The drawing is kept between visits,
// until everything is put back.

const CRAYONS = [['red', '#c8452f'], ['orange', '#e0812a'], ['yellow', '#e9b82c'], ['green', '#3f7a4c'], ['blue', '#2f6fa8'], ['purple', '#8a5a9e']]
const STORE_KEY = 'fridge-crayon'
const PX = 22                                 // drawing pixels per cm
const THICK = 0.42                            // of a line, cm
const LIFT = 0.4                              // how far in front of the door the drawing floats, cm
const MOST = 40000                            // numbers kept. Older lines go first

// ─── The box ────────────────────────────────────────────────────────────────
function crayonBox(lit) {
  const box = new THREE.Group(), W = 6.6, D = 2.2, H = 6.2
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
  box.add(carton, solid(new THREE.BoxGeometry(W - 0.5, D - 0.5, 0.1).translate(0, 0, -H - 0.03), mat({ color: '#3a2a1c' })))
  CRAYONS.forEach(([, color], n) => {
    const x = (n - 2.5) * 0.98, tall = 1.3 + (n % 3) * 0.35, wax = mat({ color })
    box.add(
      solid(new THREE.CylinderGeometry(0.36, 0.36, tall, 7).rotateX(Math.PI / 2).translate(x, 0.1, -H - tall / 2), wax),
      solid(new THREE.ConeGeometry(0.36, 0.8, 7).rotateX(-Math.PI / 2).translate(x, 0.1, -H - tall - 0.4), wax))
  })
  box.rotation.set(-0.1, 0, 0.09)                 // set down in a hurry
  return box
}

// ─── The drawing ────────────────────────────────────────────────────────────
// Wax skips over the tooth of whatever it is dragged across.
function grain() {
  const c = document.createElement('canvas'), roll = dice(3)
  c.width = c.height = 48
  const ctx = c.getContext('2d')
  for (let i = 0; i < 520; i++) { ctx.fillStyle = `rgba(0, 0, 0, ${0.25 + roll() * 0.6})`; ctx.fillRect(roll() * 48, roll() * 48, 1 + roll() * 1.6, 1 + roll() * 1.6) }
  return c
}

// A sheet the size of the kitchen, floating just in front of it. top and bottom
// are how far up and down the fridge it reaches, in cm from the gap between doors.
function sheet(lit, { across, top, bottom }) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(across * PX)
  canvas.height = Math.round((bottom - top) * PX)
  const ctx = canvas.getContext('2d'), skips = ctx.createPattern(grain(), 'repeat')
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  // Blended by hand, so it is drawn in its turn: over the door, under whatever is held.
  const material = lit(new THREE.MeshStandardMaterial({
    map, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }))
  material.depthTest = false
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(across, bottom - top).rotateX(-Math.PI / 2), material)
  mesh.position.set(0, LIFT, (top + bottom) / 2)
  mesh.renderOrder = 0.95
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  const at = (x, z) => [(x + across / 2) * PX, (z - top) * PX]
  return {
    mesh,
    // Draws a line through points given as x, z, x, z…
    line(color, points) {
      ctx.lineWidth = THICK * PX; ctx.lineCap = ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(...at(points[0], points[1]))
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(...at(points[i], points[i + 1]))
      if (points.length === 2) ctx.lineTo(...at(points[0] + 0.01, points[1]))
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = color; ctx.globalAlpha = 0.92; ctx.stroke()
      ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = skips; ctx.globalAlpha = 1; ctx.stroke()
      map.needsUpdate = true
    },
    wipe() { ctx.clearRect(0, 0, canvas.width, canvas.height); map.needsUpdate = true },
    brighten(by) { material.color.setScalar(by) },
    dispose() { mesh.geometry.dispose(); material.dispose(); map.dispose() },
  }
}

const cursor = color => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><g transform="rotate(45 16 16)"><rect x="12.5" y="-3" width="7" height="22" rx="1" fill="${color}" stroke="#2b1d12"/><rect x="12.5" y="3" width="7" height="9" fill="#f6ecd0" opacity=".85"/><path d="M12.5 19h7l-3.5 9z" fill="${color}" stroke="#2b1d12" stroke-linejoin="round"/></g></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 4 28, crosshair`
}

// stage: what takes the pointer. rayAt(event): the ray under it. wake(): draw a
// frame. onChange(): something was drawn or wiped.
export function crayons({ stage, scene, lit, rayAt, wake, onChange }) {
  const box = crayonBox(lit), caster = new THREE.Raycaster()
  scene.add(box)
  let kept = {}
  try { kept = JSON.parse(localStorage.getItem(STORE_KEY)) || {} } catch { /* unreadable or blocked: nothing drawn yet */ }
  const keep = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(kept)) } catch { /* private window: it won't be kept */ } }

  let paper = null, which = 'wide'               // the sheet, and which layout it belongs to
  let bright = 1
  let held = null                                // which crayon is in the hand, by number
  let line = null                                // the line being drawn: { finger, points }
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
  const tip = Object.assign(document.createElement('span'), { textContent: matchMedia('(pointer: coarse)').matches ? 'Two fingers to scroll' : 'Right-click to put it down' })
  const done = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Done', className: 'done' })
  done.addEventListener('click', putDown)
  bar.append(...swatches, tip, done)
  stage.append(bar)

  function take(n) {
    held = n
    stage.classList.add('crayon')
    stage.style.setProperty('--crayon', cursor(CRAYONS[n][1]))
    swatches.forEach((b, i) => b.setAttribute('aria-pressed', i === n))
    bar.hidden = false
  }
  function putDown() {
    held = line = null
    fingers.clear()
    stage.classList.remove('crayon')
    bar.hidden = true
  }
  const onBox = e => {
    const ray = rayAt(e)
    caster.set(ray.origin, ray.direction)
    return caster.intersectObject(box, true).length > 0
  }
  const spot = e => {
    const ray = rayAt(e), t = (LIFT - ray.origin.y) / ray.direction.y
    return [+(ray.origin.x + ray.direction.x * t).toFixed(2), +(ray.origin.z + ray.direction.z * t).toFixed(2)]
  }
  function repaint() {
    paper.wipe()
    for (const { c, p } of kept[which] ?? []) if (CRAYONS[c]) paper.line(CRAYONS[c][1], p)
  }
  function finish() {
    if (!line) return
    const lines = (kept[which] ??= [])
    lines.push({ c: held, p: line.points })
    while (lines.length > 1 && lines.reduce((sum, l) => sum + l.p.length, 0) > MOST) lines.shift()
    line = null
    keep()
    onChange()
  }

  // These run before the fridge's own, and keep the pointer from it while a
  // crayon is out. Links and buttons still work.
  const mine = e => !e.target.closest('a, button')
  stage.addEventListener('pointerdown', e => {
    if (e.button || !mine(e)) return
    if (held === null) {
      if (!onBox(e)) return
      take(0)
    } else if (onBox(e)) take((held + 1) % CRAYONS.length)       // another color
    else {
      fingers.set(e.pointerId, e.clientY)
      if (fingers.size === 1) {
        line = { finger: e.pointerId, points: spot(e) }
        paper.line(CRAYONS[held][1], line.points)
        stage.setPointerCapture(e.pointerId)
      } else if (line?.points.length > 6) finish()                 // a second finger: they want to scroll
      else if (line) {                                             // and the first only left a dot on its way down
        line = null
        repaint()
      }
    }
    e.preventDefault()
    e.stopPropagation()
    wake(false)
  }, true)
  stage.addEventListener('pointermove', e => {
    if (held === null) return
    if (fingers.size > 1 && fingers.has(e.pointerId)) {
      scrollBy(0, (fingers.get(e.pointerId) - e.clientY) / fingers.size)
      fingers.set(e.pointerId, e.clientY)
    } else if (line?.finger === e.pointerId) {
      for (const step of e.getCoalescedEvents?.() ?? [e]) {
        const [x, z] = spot(step), n = line.points.length
        if (Math.hypot(x - line.points[n - 2], z - line.points[n - 1]) < 0.08) continue
        paper.line(CRAYONS[held][1], [line.points[n - 2], line.points[n - 1], x, z])
        line.points.push(x, z)
      }
      wake(false)
    }
  }, true)
  for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, e => {
    if (held === null) return
    fingers.delete(e.pointerId)
    if (line?.finger === e.pointerId) finish()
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
  addEventListener('keydown', e => { if (e.key === 'Escape' && held !== null) putDown() })

  return {
    // Lays out a sheet for one layout of the fridge and redraws what was on it.
    spread(layout, extent) {
      putDown()
      if (paper) { scene.remove(paper.mesh); paper.dispose() }
      which = layout
      paper = sheet(lit, extent)
      scene.add(paper.mesh)
      paper.brighten(bright)
      repaint()
    },
    // Stands the box on the floor.
    stand(x, y, floor) { box.position.set(x, y, floor) },
    drawn: () => (kept[which]?.length ?? 0) > 0,
    wipe() {
      delete kept[which]
      line = null
      paper.wipe()
      keep()
    },
    // Wax catches what light there is, so by night it is helped along to stay readable.
    brighten(by) { bright = by; paper?.brighten(by) },
    putDown,
  }
}
