import * as THREE from 'three'
import { dust, LEAVES, leafUniforms } from './air.js'
import { PHONE } from './device.js'
import { INVERSE_DISTANCE, plane, spot, widen } from './lighting.js'

// A PlayStation 2 game played on a 4K screen. The shapes, light and tricks are the
// console's: few corners, light worked out at each of them, shine looked up in a
// small painted picture, one soft shadow, and a glow made from a tiny blurred copy
// of the picture. Only the sharpness is today's.

const LINES = 2160, FEWEST = 448              // picture height at best, and on a device that can't keep up
const SLOW = 40                               // ms a frame. Browsers saving power draw every 33, which is fine
const QUICK = 20                              // ms a frame with room to spare for a sharper picture
const SHARPEST = PHONE ? 2.5 : 4     // pixels per page pixel. A phone's third one costs more than it shows
const GLOW = 64                               // the glow picture's width
const MIDDLING = 256                          // and the width of the copy it is blurred from
const ROUGH = PHONE ? 4 : 5, FINE = PHONE ? 5 : 7      // shadow lookups across, for the quick look and the careful one

// ─── Painted reflections ────────────────────────────────────────────────────
// Each is what a ball of that stuff would look like: the middle faces you.
function ball(draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  draw(canvas.getContext('2d'))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}
const gloss = ball(ctx => {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 64)
  const g = ctx.createRadialGradient(17, 15, 0, 17, 15, 15)
  g.addColorStop(0, '#fff3dc'); g.addColorStop(0.45, '#a08b6c'); g.addColorStop(1, '#000')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64)
  const low = ctx.createLinearGradient(0, 46, 0, 64)
  low.addColorStop(0, 'rgba(120, 66, 30, 0)'); low.addColorStop(1, 'rgba(120, 66, 30, 0.55)')
  ctx.fillStyle = low; ctx.fillRect(0, 46, 64, 18)
})
const chrome = ball(ctx => {
  const g = ctx.createLinearGradient(8, 0, 0, 64)
  for (const [at, c] of [[0, '#8d8578'], [0.2, '#fffaf0'], [0.34, '#b9ae9d'], [0.44, '#f4ead8'], [0.5, '#93887a'], [0.56, '#4d4339'], [0.66, '#8e7c68'], [0.82, '#d9c4a2'], [1, '#6a5a48']]) g.addColorStop(at, c)
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64)
  for (const [x0, x1] of [[0, 14], [64, 46]]) {      // dark to the sides, so square corners show
    const side = ctx.createLinearGradient(x0, 0, x1, 0)
    side.addColorStop(0, 'rgba(58, 42, 28, 0.85)'); side.addColorStop(1, 'rgba(58, 42, 28, 0)')
    ctx.fillStyle = side; ctx.fillRect(0, 0, 64, 64)
  }
})
chrome.wrapS = chrome.wrapT = THREE.MirroredRepeatWrapping

// ─── Light ──────────────────────────────────────────────────────────────────
export function ps2({ sun, window, stove, themes }) {
  const uniforms = {
    uSun: { value: new THREE.Color() }, uRoom: { value: new THREE.Color() }, uSunAt: { value: new THREE.Vector3(...sun.from) },
    uSpill: { value: new THREE.Color() }, uStoveAt: { value: new THREE.Vector3(...stove) },
    uGloss: { value: gloss }, uChrome: { value: chrome }, uShine: { value: new THREE.Color() },
  }

  // Any material in, the console's version of it out.
  function lit(src) {
    const metal = src.metalness > 0.2, shiny = !metal && src.clearcoat > 0.3, clear = src.blending === THREE.CustomBlending
    // Coated card, like a postcard: a band of glare lies across it and slides as the eye moves.
    const coated = !!src.map && src.clearcoatRoughness < 0.15
    // Where only part of it is coated, as on an instant photo, the glare keeps to that part and is stronger there.
    const partly = coated && src.clearcoatRoughness < 0.07 ? src.clearcoatMap : null
    // Glitter, where the print's mask is white: each flake flashes at its own places as the eye or the print moves.
    const { glitter, flakes } = src.userData
    const m = new THREE.MeshLambertMaterial({
      color: src.color, map: src.map, side: src.side, shadowSide: src.shadowSide, alphaTest: src.alphaTest, opacity: src.opacity, depthWrite: src.depthWrite,
      blending: src.blending, blendSrc: src.blendSrc, blendDst: src.blendDst,
    })
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms, leafUniforms)
      if (glitter) Object.assign(shader.uniforms, { uGlitter: { value: glitter }, uFlakes: { value: flakes } })
      if (partly) shader.uniforms.uCoated = { value: partly }
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'uniform vec3 uSunAt, uStoveAt; varying vec3 vLight; varying vec2 vBall; varying vec2 vEye;\nvoid main() {')
        .replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
          vec3 N = normalize( mat3( modelMatrix ) * objectNormal ), P = ( modelMatrix * vec4( transformed, 1. ) ).xyz;
          vec3 toStove = uStoveAt - P;
          vLight = vec3( max( dot( N, normalize( uSunAt - P ) ), 0. ), .62 + .38 * dot( N, vec3( -.34, .83, -.44 ) ),
            max( dot( N, normalize( toStove ) ) * .8 + .2, 0. ) * 4.5 * pow( 300. / ( 300. + dot( toStove, toStove ) ), 2. ) );
          vBall = reflect( normalize( P - cameraPosition ), N ).xz * .5 + .5;
          vEye = cameraPosition.xz - P.xz + N.xz * 30.;
          ${coated ? 'vBall.x = dot( P.xz, vec2( .42, .5 ) ) - ( cameraPosition.x - P.x ) * .22 + ( cameraPosition.z - P.z ) * .12 + ( N.x + N.z ) * 9.;' : ''}
          ${metal ? 'vBall = ( N.xz * .9 + ( vBall * 2. - 1. ) * .2 ) * .5 + .5; vBall.y += P.z * .035;      // square metal: each side its own tone, sliding along its length' : ''}`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <shadowmap_pars_fragment>', /* glsl */`#include <shadowmap_pars_fragment>
          uniform vec3 uSun, uRoom, uSpill; uniform sampler2D uGloss, uChrome; uniform vec3 uShine;
          ${partly ? 'uniform sampler2D uCoated;' : ''}
          varying vec3 vLight; varying vec2 vBall; varying vec2 vEye;
          ${glitter ? `uniform sampler2D uGlitter; uniform float uFlakes;
          vec3 sparkle( vec2 uv ) {
            vec2 at = uv * uFlakes, flake = floor( at );
            vec3 own = fract( sin( vec3( dot( flake, vec2( 127.1, 311.7 ) ), dot( flake, vec2( 269.5, 183.3 ) ), dot( flake, vec2( 419.2, 371.9 ) ) ) ) * 43758.5453 );
            float flash = pow( .5 + .5 * sin( own.z * 6.2832 + dot( vEye, own.xy - .5 ) * 5. ), 30. );
            // A four-point star somewhere in its square: two thin crossed rays and a bright middle, bigger the brighter it is.
            vec2 q = abs( at - flake - .5 - ( own.xy - .5 ) * .3 ) / ( .35 + .65 * flash );
            float star = exp( -q.x * 22. - q.y * 5. ) + exp( -q.y * 22. - q.x * 5. ) + exp( -dot( q, q ) * 90. );
            return flash * min( star, 1. ) * mix( vec3( 1. ), .5 + .5 * cos( 6.2832 * ( own.x + vec3( 0., .33, .67 ) ) ), .35 );      // mostly white, a little colour
          }` : ''}
          ${INVERSE_DISTANCE}
          ${LEAVES}
          // Every edge is equally soft, however high the thing casting it.
          float silhouette( sampler2D map, vec4 coord, vec4 slope ) {
            vec3 c = coord.xyz / coord.w;
            float here = inverseDistance( c.z ), spread = ${widen({ radius: sun.blur, angle: sun.angle })} * here, lit = 0.;
            vec2 grade = 2. * slope.xy * here / ( slope.z + dot( c.xy * 2. - 1., slope.xy ) );
            #define LIT( o, lean ) step( inverseDistance( texture2D( map, c.xy + o ).r ), here + dot( grade, o ) + .035 * here * here + lean * slope.w * here * length( o ) )
            // Most of the picture is nowhere near a shadow's edge, and a coarse, strict look settles it.
            for ( int i = 0; i < ${ROUGH * ROUGH}; i ++ ) { vec2 o = ( vec2( float( i % ${ROUGH} ), float( i / ${ROUGH} ) ) / ${((ROUGH - 1) / 2).toFixed(1)} - 1. ) * spread * 1.15; lit += LIT( o, 0. ); }
            if ( lit > ${ROUGH * ROUGH - 0.5} ) return 1.;
            lit = 0.;
            vec2 nudge = fract( 52.9829189 * fract( vec2( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ), dot( gl_FragCoord.yx, vec2( .06711056, .00583715 ) ) ) ) ) - .5;
            for ( int i = 0; i < ${FINE * FINE}; i ++ ) { vec2 o = ( vec2( float( i % ${FINE} ), float( i / ${FINE} ) ) - ${(FINE - 1) / 2}. + nudge ) / ${(FINE / 2).toFixed(1)} * spread; lit += LIT( o, .44 ); }
            return lit / ${FINE * FINE}.;
          }`)
        .replace('#include <lights_fragment_begin>', /* glsl */`
          float sunny = 1.; vec3 pane = vec3( 1. );
          #if NUM_SPOT_LIGHT_SHADOWS > 0
            sunny = silhouette( spotShadowMap[ 0 ], vSpotLightCoord[ 0 ], ${plane(sun)} );
            vec2 spot = vSpotLightCoord[ 0 ].xy / vSpotLightCoord[ 0 ].w;
            pane = texture2D( spotLightMap[ 0 ], spot ).rgb * betweenLeaves( spot );
          #endif
          // Shadows also darken the room light a little, so things sit on the door even out of the sun.
          vec3 light = uSun * pane * vLight.x * sunny + uRoom * vLight.y * mix( .56, 1., sunny ) + uSpill * vLight.z;
          vec3 total = diffuseColor.rgb * light;
          ${metal ? 'total = mix( total, diffuseColor.rgb * texture2D( uChrome, vBall ).rgb * ( light * .55 + .5 * uShine ), .8 );' : ''}
          ${shiny ? `vec3 shine = texture2D( uGloss, vBall ).rgb * uShine * mix( .5, 1., sunny );
            total = ${clear ? 'vec3( 1. )' : `total + shine * ${src.map ? '.12' : '.6'}`};` : ''}
          ${coated ? `float glare = pow( .5 + .5 * sin( vBall.x ), 5. ); ${partly ? 'glare = ( glare * 1.35 + .05 ) * texture2D( uCoated, vMapUv ).r;' : ''} total += uShine * vec3( 1., .95, .86 ) * glare * mix( .1, .27, sunny );` : ''}
          ${glitter ? 'total += sparkle( vMapUv ) * texture2D( uGlitter, vMapUv ).r * ( uShine + light ) * .75;' : ''}
          ${shiny && clear ? 'diffuseColor.a = max( diffuseColor.a * .3, shine.r * shine.r * .8 );' : ''}`)
        .replace('#include <lights_fragment_maps>', '')
        .replace('#include <lights_fragment_end>', 'reflectedLight.directDiffuse = total;')
    }
    m.customProgramCacheKey = () => `ps2 ${metal} ${shiny} ${clear} ${!!src.map} ${coated} ${!!partly} ${!!glitter}`
    src.dispose()
    return m
  }

  function addLights(scene) {
    const lamp = spot(sun)
    lamp.map = window
    scene.add(lamp, lamp.target)
    const keepDustAround = dust(scene, { sun: uniforms.uSun, window, beam: lamp.shadow.matrix })
    const setLights = (theme, power = 1) => {
      const t = themes[theme]
      uniforms.uSun.value.set(t.sun).multiplyScalar(t.strength * power)
      uniforms.uRoom.value.set(t.room).multiplyScalar(t.roomStrength)
      uniforms.uSpill.value.set(t.spill)
      uniforms.uShine.value.set(t.shine)
    }
    return { setLights, keepDustAround }
  }
  return { lit, addLights }
}

// A photo as the disc might have stored it: no bigger than needed, and with its
// creases painted in instead of catching the light.
export function smallPhoto(map, bumps, longest = PHONE ? 520 : 840, steps = 72) {
  const { width, height } = map.image, k = longest / Math.max(width, height)
  const w = Math.round(width * k), h = Math.round(height * k)
  const read = image => {
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, w, h)
    return { canvas, ctx, pixels: ctx.getImageData(0, 0, w, h) }
  }
  const photo = read(map.image), { data } = photo.pixels, bump = read(bumps.image).pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const shade = 1 + ((127 - bump[i]) + (bump[i + 1] - 127)) / 127 * 1.1       // lit from the top left
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[i + c] * shade / 255 * steps) / steps * 255
  }
  photo.ctx.putImageData(photo.pixels, 0, 0)
  const small = new THREE.CanvasTexture(photo.canvas)
  small.colorSpace = map.colorSpace
  small.flipY = map.flipY
  return small
}

// ─── Picture ────────────────────────────────────────────────────────────────
const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }'
export function ps2Screen(renderer) {
  const target = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...more })
  const picture = target(4, 4, { depthBuffer: true, samples: devicePixelRatio >= 2 ? 2 : 4 })
  // The glow starts from a middling copy of the picture. Smaller and smaller copies of that one are cheap to make every frame; of the whole picture they are not.
  const middling = target(MIDDLING, MIDDLING, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const tiny = [target(GLOW, GLOW), target(GLOW, GLOW)]
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false })
  const blur = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tFrom; uniform vec2 uStep;
    void main() {
      vec4 sum = vec4( 0. );
      for ( int i = -3; i <= 3; i ++ ) sum += min( texture2D( tFrom, vUv + uStep * float( i ) ), 1. ) * ( 4. - abs( float( i ) ) );
      gl_FragColor = sum / 16.;
    }`, { tFrom: { value: null }, uStep: { value: new THREE.Vector2() } })
  // Each pixel of the copy is the average of the patch of picture it covers, up to 8 pixels a side.
  const shrink = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tFrom; uniform vec2 uStep;
    void main() {
      vec4 sum = vec4( 0. );
      for ( int i = 0; i < 16; i ++ ) sum += texture2D( tFrom, vUv + ( vec2( float( i % 4 ), float( i / 4 ) ) - 1.5 ) * uStep );
      gl_FragColor = sum / 16.;
    }`, { tFrom: { value: picture.texture }, uStep: { value: new THREE.Vector2() } })
  const show = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tPicture, tGlow; uniform float uGlow;
    void main() {
      vec3 c = sRGBTransferOETF( vec4( clamp( texture2D( tPicture, vUv ).rgb, 0., 1. ), 1. ) ).rgb;
      vec3 g = sRGBTransferOETF( vec4( texture2D( tGlow, vUv ).rgb, 1. ) ).rgb;
      g = clamp( ( g - .52 ) * 1.9 + .45, 0., 1. ) * uGlow;
      gl_FragColor = vec4( 1. - ( 1. - c ) * ( 1. - g ), 1. );           // screened over, so it never clips
    }`, { tPicture: { value: picture.texture }, tGlow: { value: tiny[1].texture }, uGlow: { value: 0.3 } })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur), stage = new THREE.Scene(), eye = new THREE.Camera()
  quad.frustumCulled = false
  stage.add(quad)
  const run = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(stage, eye) }

  // ─── Outlines ─────────────────────────────────────────────────────────────
  // A thin white line around whatever the mouse is over, and around a thing
  // that is selected. The things are drawn flat into a small picture of their
  // own, red for the first kind and green for the second, and the line is put
  // wherever that picture goes from empty to full.
  const WIDE = 1.5                              // the line, in page pixels
  const mask = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
  const flat = ['#ff0000', '#00ff00'].map(color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }))
  const edge = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tMask; uniform vec2 uReach; uniform vec2 uStrength;
    void main() {
      vec2 here = texture2D( tMask, vUv ).rg, near = vec2( 0. );
      for ( int i = 0; i < 8; i ++ ) {
        float a = float( i ) * .7853982;
        near = max( near, texture2D( tMask, vUv + vec2( cos( a ), sin( a ) ) * uReach ).rg );
      }
      vec2 line = clamp( near - here, 0., 1. ) * uStrength;
      gl_FragColor = vec4( 1., 1., 1., max( line.r, line.g ) );
    }`, { tMask: { value: mask.texture }, uReach: { value: new THREE.Vector2() }, uStrength: { value: new THREE.Vector2() } })
  edge.transparent = true
  const outlined = [[], []]
  function drawOutlines(scene, camera) {
    const strength = edge.uniforms.uStrength.value
    if (!(outlined[0].length && strength.x > 0.004) && !(outlined[1].length && strength.y > 0.004)) return
    renderer.setRenderTarget(mask)
    renderer.clear()
    renderer.autoClear = false
    outlined.forEach((meshes, kind) => {
      if (!meshes.length) return
      camera.layers.set(kind + 1)
      scene.overrideMaterial = flat[kind]
      renderer.render(scene, camera)
    })
    camera.layers.set(0)
    scene.overrideMaterial = null
    run(edge, null)
    renderer.autoClear = true
  }

  let lines = LINES, late = []
  let before = 0, content = false               // the size it was made sharper from, and whether it has stopped trying to be
  return {
    // Which meshes have a line around them: `kind` 0 for under the mouse, 1 for selected.
    outline(kind, meshes) {
      for (const m of outlined[kind]) m.layers.disable(kind + 1)
      outlined[kind] = meshes
      for (const m of meshes) m.layers.enable(kind + 1)
    },
    // How strongly each kind shows, 0 to 1.
    outlineStrength(kind, to) { edge.uniforms.uStrength.value.setComponent(kind, to) },
    glow(amount) { show.uniforms.uGlow.value = amount },
    // Sized by the shorter side, so a phone held upright is not a smear.
    resize(w, h) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, SHARPEST, lines / Math.min(w, h)))
      renderer.setSize(w, h, false)
      picture.setSize(renderer.domElement.width, renderer.domElement.height)
      mask.setSize(Math.ceil(renderer.domElement.width / 2), Math.ceil(renderer.domElement.height / 2))
      edge.uniforms.uReach.value.set(WIDE / w, WIDE / h)
      const tall = Math.max(8, Math.round(GLOW * h / w))
      tiny.forEach(t => t.setSize(GLOW, tall))
      middling.setSize(MIDDLING, tall * MIDDLING / GLOW)
      shrink.uniforms.uStep.value.set(0.25 / middling.width, 0.25 / middling.height)
    },
    // Told how long each frame took. Returns true when it has settled for a
    // smaller picture, or found it can afford a sharper one, and so needs resizing.
    keepUp(ms) {
      if (ms > 3000) return false                   // a pause, not a slow frame
      late.push(ms)
      const waited = late.reduce((sum, t) => sum + t, 0)
      if (late.length < 24 && (late.length < 5 || waited < 1500)) return false
      const usual = late.sort((a, b) => a - b)[late.length >> 1]
      late = []
      const now = Math.min(renderer.domElement.width, renderer.domElement.height), sharper = before
      before = 0
      if (usual >= SLOW) {
        if (lines === FEWEST) return false
        lines = Math.max(FEWEST, now * Math.max(0.4, Math.min(0.8, Math.sqrt(25 / usual))))      // the cost goes with the area
        content = false
        return true
      }
      // What slowed it may have passed: the first frames are slow anywhere, and so is a page behind another window.
      if (lines === LINES || content) return false
      if (usual < QUICK) {
        before = lines
        lines = Math.min(LINES, lines * 1.25)
        return true
      }
      if (!sharper) return false
      lines = sharper                           // the last step up cost it its smoothness, so that was the limit
      content = true
      return true
    },
    // `stirred`: something has moved, so the shadows need working out again.
    draw(scene, camera, stirred) {
      renderer.shadowMap.needsUpdate = stirred
      renderer.setRenderTarget(picture)
      renderer.render(scene, camera)
      const { tFrom, uStep } = blur.uniforms
      run(shrink, middling)
      tFrom.value = middling.texture; uStep.value.set(1 / tiny[0].width, 0); run(blur, tiny[0])
      tFrom.value = tiny[0].texture; uStep.value.set(0, 1 / tiny[0].height); run(blur, tiny[1])
      run(show, null)
      drawOutlines(scene, camera)
    },
  }
}
