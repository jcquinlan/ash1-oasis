import * as THREE from 'three'

// The outline that shows where the thing in your hand will end up.

const SIZE = 1024, MARGIN = 0.9                // mask pixels, and room around the thing in cm

export function landingMark(renderer) {
  const mask = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false })
  const material = new THREE.ShaderMaterial({
    // Not `transparent`: those are drawn after everything solid, which would put
    // it over the thing in the hand. Blended by hand, it is drawn in its turn.
    blending: THREE.CustomBlending, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tMask: { value: mask.texture }, uSpan: { value: 1 }, uShow: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform sampler2D tMask;
      uniform float uSpan, uShow;
      // How much of a ring around this point is on the thing: 0 outside, 1 inside.
      vec2 near( float radius ) {
        vec2 sum = vec2( 0. );
        for ( int i = 0; i < 24; i ++ ) {
          float a = float( i ) * .2617994;
          sum = max( sum, texture2D( tMask, vUv + vec2( cos( a ), sin( a ) ) * radius / uSpan ).rg );
        }
        return sum;
      }
      void main() {
        vec2 here = texture2D( tMask, vUv ).rg;
        vec2 close = near( .13 ), far = near( .27 );
        float line = max( close.r - here.r, 0. );
        float halo = max( far.r - max( close.r, here.r ), 0. );
        float pin = max( close.g - here.g, 0. );
        float light = max( line, pin );
        float alpha = max( light * .95, halo * .4 ) * uShow;
        gl_FragColor = vec4( mix( vec3( .015, .01, .007 ), vec3( 1., .93, .79 ), light ), alpha );
      }`,
  })
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material)
  mark.renderOrder = 0.9                        // over what is on the door, under what is held. See markHeld in main.js
  mark.frustumCulled = false
  mark.visible = false

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 60)
  camera.up.set(0, 0, -1)
  camera.position.set(0, 30, 0)
  camera.lookAt(0, 0, 0)

  return {
    mark,
    // Takes the thing's silhouette. shapes: [{ geometry, matrix, pin, map }], in the thing's own space.
    trace(shapes, reach) {
      const scene = new THREE.Scene(), made = []
      shapes.forEach(({ geometry, matrix, pin, map }, n) => {
        const m = new THREE.MeshBasicMaterial({ color: pin ? 0xffff00 : 0xff0000, side: THREE.DoubleSide, depthTest: false, toneMapped: false })
        if (map) {                              // only its transparent parts matter, not its colors
          m.alphaTest = 0.5
          m.map = map
          m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = diffuse;\n#include <opaque_fragment>') }
        }
        const mesh = new THREE.Mesh(geometry, m)
        mesh.matrixAutoUpdate = false
        mesh.matrix.copy(matrix)
        mesh.frustumCulled = false
        mesh.renderOrder = n
        scene.add(mesh)
        made.push(m)
      })
      const half = reach + MARGIN
      Object.assign(camera, { left: -half, right: half, top: half, bottom: -half })
      camera.updateProjectionMatrix()
      const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha()
      renderer.setClearColor(0x000000, 1)
      renderer.setRenderTarget(mask)
      renderer.clear()
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.setClearColor(clear, alpha)
      made.forEach(m => m.dispose())
      mark.scale.set(half * 2, 1, half * 2)
      material.uniforms.uSpan.value = half * 2
      material.uniforms.uShow.value = 0
    },
    // Moves it to a landing spot, fading in or out. Returns whether it is still fading.
    show(landing, dt) {
      const show = material.uniforms.uShow, goal = landing ? 1 : 0
      show.value += (goal - show.value) * (1 - Math.exp(-dt * (landing ? 12 : 22)))
      if (Math.abs(show.value - goal) < 0.01) show.value = goal
      mark.visible = show.value > 0
      if (landing) lay(mark, landing)
      return show.value !== goal
    },
  }
}

// Puts an object on the door at { x, z, r }, lying as { y, sx, sz } says.
const UP = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3(), tip = new THREE.Quaternion()
export function lay(object, { x, z, r, y, sx, sz }) {
  object.position.set(x, y, z)
  object.quaternion.setFromAxisAngle(UP, r).multiply(tip.setFromUnitVectors(UP, normal.set(-sx, 1, -sz).normalize()))
}
