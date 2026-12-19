import * as THREE from 'three'
import { wearInk } from './creases.js'
import { PHONE } from './device.js'

// Draws one print flat, as the lab would hand it over: picture, border, and the
// slight fade of a photo that has been out of its envelope for a few years.

// Hashed by the build, so a changed photo is never served from an old cache.
const FILES = import.meta.glob('./photos/*', { eager: true, query: '?url', import: 'default' })
// A phone draws a photo no more than 520 pixels long (see ps2.js), so photos/phone/ has copies
// that size under the same names. A photo without one there is fetched whole.
const SMALL = PHONE ? import.meta.glob('./photos/phone/*', { eager: true, query: '?url', import: 'default' }) : {}

const PX_PER_CM = PHONE ? 48 : 84                         // ps2.js shrinks the result further
const PAPER = { instant: '#efede6', lustre: '#f3f0e8', glossy: '#f3f0e8', postcard: '#f6f2e6', torn: '#f3f0e8' }

function canvasOf(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })]
}

function fade(ctx, x, y, w, h) {
  const img = ctx.getImageData(x, y, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const grey = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114
    d[i]     = 13 + (d[i]     * 0.93 + grey * 0.07) * 0.94
    d[i + 1] = 11 + (d[i + 1] * 0.93 + grey * 0.07) * 0.935
    d[i + 2] = 10 + (d[i + 2] * 0.93 + grey * 0.07) * 0.91
  }
  ctx.putImageData(img, x, y)
}

function texture(canvas, anisotropy, colorSpace = THREE.NoColorSpace) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = colorSpace
  t.anisotropy = anisotropy
  return t
}

function load(file) {
  const image = new Image()
  const url = SMALL[`./photos/phone/${file}`] ?? FILES[`./photos/${file}`]
  if (!url) throw new Error(`No photo at src/fridge/photos/${file}`)
  // Not image.decode(): that waits for as long as the tab is in the background.
  return new Promise((resolve, reject) => {
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Could not load ${url}`))
    image.src = url
  })
}

export async function loadPrint(spec, anisotropy) {
  const [image, glitterImage] = await Promise.all([load(spec.file), spec.glitter && load(spec.glitter)])

  const { border, kind, width } = spec
  const picW = width - 2 * border.side
  const picH = picW * image.naturalHeight / image.naturalWidth
  const height = picH + border.top + border.bottom

  const [card, ctx] = canvasOf(width * PX_PER_CM, height * PX_PER_CM)
  const pic = [border.side, border.top, picW, picH].map(v => Math.round(v * PX_PER_CM))
  if (kind !== 'torn') {
    ctx.fillStyle = PAPER[kind]
    ctx.fillRect(0, 0, card.width, card.height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, ...pic)
  fade(ctx, ...pic)
  if (kind === 'instant') {          // the picture sits in a shallow window in the card
    ctx.strokeStyle = 'rgba(30, 24, 18, 0.45)'
    ctx.lineWidth = 2
    ctx.strokeRect(...pic)
  }

  wearInk(ctx, spec.id, width, height, PX_PER_CM)

  // Where the surface is shiny. Instant film is glossy only over the picture.
  const [shine, sctx] = canvasOf(card.width / 4, card.height / 4)
  sctx.fillStyle = kind === 'instant' ? '#303030' : '#fff'
  sctx.fillRect(0, 0, shine.width, shine.height)
  sctx.fillStyle = '#fff'
  sctx.fillRect(...pic.map(v => v / 4))

  // Where the picture is covered in glitter: white in a picture the photo's size.
  let glitter = null
  if (glitterImage) {
    const [mask, gctx] = canvasOf(card.width / 2, card.height / 2)
    gctx.drawImage(glitterImage, ...pic.map(v => v / 2))
    glitter = texture(mask, anisotropy)
  }

  return {
    width, height,
    map: texture(card, anisotropy, THREE.SRGBColorSpace),
    shine: texture(shine, anisotropy),
    glitter,
    // Is there paper here? Only the torn print has gaps. u, v from the top left.
    solidAt: kind === 'torn'
      ? (u, v) => ctx.getImageData(u * card.width | 0, v * card.height | 0, 1, 1).data[3] > 100
      : () => true,
  }
}
