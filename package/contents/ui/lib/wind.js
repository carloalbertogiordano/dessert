.pragma library
// Wind on the dunes: sand streaming off the brinks and a thin saltation sheet over the near slopes.
// Real thresholds: sand moves above ~20 km/h (U10), streamers above ~22, gusts cycle every 10-30 s.
//
// makeWind(field, W, H) -> state;  stepWind(S, dt, o);  drawWind(ctx, S, front, colour)
//   o = {speed km/h, dir +1 (towards the right) / -1, alpha 0..1}

const WIND_POOL = 900

function windNoise(t, seed) {
    // 1D value noise in [-1, 1]
    const h = n => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1 }
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f)
    return h(i) * (1 - u) + h(i + 1) * u
}

function makeWind(field, W, H) {
    const S = { W: W, H: H, t: 0, acc: 0, acc2: 0, gust: 0,
                x: new Float32Array(WIND_POOL), y: new Float32Array(WIND_POOL), vx: new Float32Array(WIND_POOL),
                vy: new Float32Array(WIND_POOL), g: new Float32Array(WIND_POOL), life: new Float32Array(WIND_POOL),
                max: new Float32Array(WIND_POOL), w: new Float32Array(WIND_POOL), front: new Uint8Array(WIND_POOL),
                kind: new Uint8Array(WIND_POOL), brinks: [], sheet: [], weight: 0 }
    for (const L of field.layers) {
        if (L.i < 1) continue
        for (const d of L.dunes) {
            if (d.brinkX < -20 || d.brinkX > W + 20) continue
            S.brinks.push({ x: d.brinkX, L: L, d: d, w: d.h })
            S.weight += d.h
        }
        if (L.i >= 3) S.sheet.push(L)
    }
    return S
}

function spawnWind(S, kind, o) {
    let k = -1
    for (let j = 0; j < WIND_POOL; j++) if (S.life[j] <= 0) { k = j; break }
    if (k < 0 || S.brinks.length === 0) return
    const s = S.H / 1080
    if (kind === 0) {                                  // streamer off a brink
        let r = Math.random() * S.weight, b = S.brinks[0]
        for (const e of S.brinks) { r -= e.w; if (r <= 0) { b = e; break } }
        const x = b.x + (Math.random() - 0.5) * b.d.h * 0.6
        // plume 0.5-3 dune heights long; grains fly fast (2-5 m/s), so the plume is made of streaks
        const len = b.d.h * (0.5 + 2.5 * Math.random()) * Math.min(1.4, 0.4 + o.speed / 45)
        const v = (70 + 90 * Math.random()) * s * (0.5 + 0.6 * b.L.t) * Math.min(1.6, o.speed / 40)
        const life = Math.max(0.5, Math.min(2.8, len / v))
        S.x[k] = x; S.y[k] = b.L.crestAt(x) - 1.5 * s
        S.vx[k] = o.dir * v
        S.vy[k] = -v * (0.04 + 0.12 * Math.random())       // lifted off the brink...
        S.g[k] = v * 0.35 / life                            // ...then drops into the lee eddy
        S.w[k] = (0.6 + 1.1 * b.L.t) * s
        S.front[k] = b.L.front ? 1 : 0
        S.life[k] = S.max[k] = life
    } else {                                           // saltation sheet just above a near slope
        const L = S.sheet[Math.floor(Math.random() * S.sheet.length)]
        const x = Math.random() * S.W
        const life = 0.5 + 0.7 * Math.random()
        S.x[k] = x; S.y[k] = L.crestAt(x) + (2 + 10 * Math.random()) * s * L.t
        S.vx[k] = o.dir * (180 + 160 * Math.random()) * s * Math.min(1.5, o.speed / 30)
        S.vy[k] = 0; S.g[k] = 0
        S.w[k] = 0.8 * s
        S.front[k] = L.front ? 1 : 0
        S.life[k] = S.max[k] = life
    }
    S.kind[k] = kind
}

function stepWind(S, dt, o) {
    S.t += dt
    // gusts: slow 12 s cycle plus 2.5 s flicker
    const u = o.speed * (1 + 0.25 * windNoise(S.t / 12, 1) + 0.1 * windNoise(S.t / 2.5, 2))
    S.gust = u
    const strength = Math.pow(Math.max(0, (u - 22) / 22), 1.5)
    S.acc += Math.min(2.2, strength) * 260 * dt
    while (S.acc >= 1) { spawnWind(S, 0, o); S.acc -= 1 }
    const sheet = Math.max(0, (u - 25) / 25)
    S.acc2 += Math.min(1.5, sheet) * 120 * dt
    while (S.acc2 >= 1) { spawnWind(S, 1, o); S.acc2 -= 1 }
    for (let k = 0; k < WIND_POOL; k++) {
        if (S.life[k] <= 0) continue
        S.life[k] -= dt
        S.vy[k] += S.g[k] * dt
        S.x[k] += S.vx[k] * dt
        S.y[k] += S.vy[k] * dt + Math.sin(S.x[k] * 0.02 + S.t * 3) * 0.15 * S.w[k]
    }
}

function windActive(S) {
    for (let k = 0; k < WIND_POOL; k++) if (S.life[k] > 0) return true
    return false
}

// strokes along the velocity, in 3 alpha buckets (few style changes = cheap)
function drawWind(ctx, S, front, colour, alpha) {
    const buckets = [0.1, 0.2, 0.32]
    ctx.lineCap = "round"
    for (let bi = 0; bi < 3; bi++) {
        ctx.strokeStyle = "rgba(" + colour[0] + "," + colour[1] + "," + colour[2] + "," + (buckets[bi] * alpha) + ")"
        let lw = -1
        ctx.beginPath()
        for (let k = 0; k < WIND_POOL; k++) {
            if (S.life[k] <= 0 || S.front[k] !== front) continue
            const f = S.life[k] / S.max[k]
            const a = S.kind[k] ? 0.6 * Math.sin(Math.PI * f) : Math.min(1, f * 1.6) * Math.min(1, (1 - f) * 8)
            if (Math.min(2, Math.floor(a * 3)) !== bi) continue
            if (lw < 0) { lw = S.w[k]; ctx.lineWidth = lw }
            const tl = Math.min(S.max[k] - S.life[k], S.kind[k] ? 0.06 : 0.22)   // trail grows from birth
            ctx.moveTo(S.x[k] - S.vx[k] * tl, S.y[k] - S.vy[k] * tl)
            ctx.lineTo(S.x[k], S.y[k])
        }
        ctx.stroke()
    }
}
