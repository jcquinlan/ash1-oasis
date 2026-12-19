// A small box of fluid, worked out on a coarse grid: enough for steam off a mug
// or the ink in a fortune ball. It is the usual recipe: carry everything along
// the flow, then take out whatever would squash the fluid, so that it swirls
// instead. At these sizes a step costs less than drawing one magnet.
//
// The grid is W by H cells. x runs right and y runs up, both in cells, and
// speeds are in cells a second. `ink` is how much is in each cell, 0 for none.

export function fluid(W, H) {
  const N = W * H, at = (x, y) => x + y * W
  let u = new Float32Array(N), v = new Float32Array(N), ink = new Float32Array(N)
  let u0 = new Float32Array(N), v0 = new Float32Array(N), ink0 = new Float32Array(N)
  const squeeze = new Float32Array(N), push = new Float32Array(N), push0 = new Float32Array(N)

  // Each cell takes what the flow has brought to it from upstream.
  function carry(to, from, du, dv, dt) {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = at(x, y)
      const sx = Math.max(0.5, Math.min(W - 1.5, x - du[i] * dt)), sy = Math.max(0.5, Math.min(H - 1.5, y - dv[i] * dt))
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, j = at(x0, y0)
      to[i] = (from[j] * (1 - fx) + from[j + 1] * fx) * (1 - fy) + (from[j + W] * (1 - fx) + from[j + W + 1] * fx) * fy
    }
  }
  // Fluid does not pile up: find the pressure that would stop it, and let it push back.
  function unsqueeze(rounds) {
    push.fill(0)
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = at(x, y)
      squeeze[i] = -0.5 * (u[i + 1] - u[i - 1] + v[i + W] - v[i - W])
    }
    let a = push, b = push0
    for (let n = 0; n < rounds; n++) {
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = at(x, y)
        b[i] = (squeeze[i] + a[i - 1] + a[i + 1] + a[i - W] + a[i + W]) / 4
      }
      ;[a, b] = [b, a]
    }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = at(x, y)
      u[i] -= 0.5 * (a[i + 1] - a[i - 1])
      v[i] -= 0.5 * (a[i + W] - a[i - W])
    }
  }

  return {
    W, H,
    get ink() { return ink },
    // A shove at a place, spread over `wide` cells around it.
    shove(x, y, du, dv, wide = 2) {
      for (let cy = Math.max(1, Math.floor(y - wide * 2)); cy <= Math.min(H - 2, y + wide * 2); cy++)
        for (let cx = Math.max(1, Math.floor(x - wide * 2)); cx <= Math.min(W - 2, x + wide * 2); cx++) {
          const near = Math.exp(-((cx - x) ** 2 + (cy - y) ** 2) / (wide * wide)), i = at(cx, cy)
          u[i] += du * near
          v[i] += dv * near
        }
    },
    // The same shove everywhere: the whole box was moved.
    jolt(du, dv) {
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { u[at(x, y)] += du; v[at(x, y)] += dv }
    },
    // Ink let in at a place.
    drop(x, y, much, wide = 1.5) {
      for (let cy = Math.max(1, Math.floor(y - wide * 2)); cy <= Math.min(H - 2, y + wide * 2); cy++)
        for (let cx = Math.max(1, Math.floor(x - wide * 2)); cx <= Math.min(W - 2, x + wide * 2); cx++)
          ink[at(cx, cy)] += much * Math.exp(-((cx - x) ** 2 + (cy - y) ** 2) / (wide * wide))
    },
    // Moves it on. `lift` is how hard ink rises, `thin` how fast it fades and
    // `slow` how fast the flow dies down, each a rate per second.
    step(dt, { lift = 0, thin = 0, slow = 0 } = {}) {
      if (lift) for (let i = 0; i < N; i++) v[i] += ink[i] * lift * dt
      ;[u0, u] = [u, u0]; [v0, v] = [v, v0]
      carry(u, u0, u0, v0, dt)
      carry(v, v0, u0, v0, dt)
      unsqueeze(8)
      ;[ink0, ink] = [ink, ink0]
      carry(ink, ink0, u, v, dt)
      const keep = Math.exp(-thin * dt), ease = Math.exp(-slow * dt)
      for (let i = 0; i < N; i++) { ink[i] *= keep; u[i] *= ease; v[i] *= ease }
    },
    // How fast it is moving, on the whole.
    stir() {
      let sum = 0
      for (let i = 0; i < N; i++) sum += Math.abs(u[i]) + Math.abs(v[i])
      return sum / N
    },
  }
}
