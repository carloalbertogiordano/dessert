.pragma library
.import "draw.js" as Draw
// The night camp, the storks, the vulture and the footprints: painted once here, moved by the graphics chip (shaders/).
const STANCE = Draw.STANCE, REACH = Draw.REACH, STRIDE = Draw.STRIDE, lifeRgb = Draw.lifeRgb, lifeMix = Draw.lifeMix, lifePath = Draw.lifePath, CAMEL = Draw.CAMEL

function lifeScale(H) { return H * 0.036 / 100 }                    // the hump is 3.6% of the screen height
function caravanCount(W, H) { return Math.max(3, Math.min(6, Math.round(W / H * 2.3))) }
// footprints behind the walkers, fading with distance; the wind shortens the trail
function paintTracks(ctx, o) {
    const k = o.k, len = 1600 / (1 + o.wind / 25) * k, step = REACH * k
    const tail = o.x - o.dir * 90 * k, first = Math.floor(o.walked / step)
    ctx.fillStyle = lifeRgb(o.track)
    for (let i = 0; i * step < len; i++) {
        const x = tail - o.dir * (o.walked - (first - i) * step), f = i * step / len, a = 0.34 * (1 - f) * (1 - f)      // a short trail: a long one reads as an outline of the crest
        ctx.globalAlpha = a
        ctx.fillRect(x - 2.2 * k, o.ground(x) + ((first - i) % 2 ? 2.5 : 6) * k, 3.6 * k, 1.5 * k)
    }
    ctx.globalAlpha = 1
}

// flattest place for the camp between x0 and x1
// wet: where the water is, or null; off: how far from it at least
function campSpot(ground, x0, x1, k, wet, off) {
    let best = x0, cost = 1e9
    for (let x = x0; x <= x1; x += 8) {
        if (wet !== null && Math.abs(x - wet) < off) continue
        let lo = 1e9, hi = -1e9
        for (let u = -250; u <= 310; u += 40) { const y = ground(x + u * k); lo = Math.min(lo, y); hi = Math.max(hi, y) }
        if (hi - lo < cost) { cost = hi - lo; best = x }
    }
    return best
}

// night camp: tent, resting camels and two people (the fire is a shader). o = {x, k, ground, dark}
function paintCamp(ctx, o) {
    const k = o.k, X = u => o.x + u * k
    const P = (u, v) => [X(u), o.ground(X(u)) - v * k]
    const fl = 0.95
    // low black tent of the nomads, its open side lit by the fire
    ctx.fillStyle = lifeRgb(o.dark)
    lifePath(ctx, P, [[-250, -3], [-225, 30, -210, 48, -196, 62], [-180, 52, -168, 54, -150, 70], [-132, 54, -120, 50, -104, 56], [-92, 38, -84, 18, -70, -3]])
    ctx.fillStyle = "rgba(214,120,58," + 0.62 * fl + ")"
    lifePath(ctx, P, [[-128, -2], [-124, 18, -118, 34, -108, 45], [-100, 32, -94, 16, -88, -2]])
    // resting camels: the walking outline lowered onto folded legs
    for (const c of [[150, 1], [262, -1]]) {
        const Q = (u, v) => P(c[0] + c[1] * -u, v - 44)
        ctx.fillStyle = lifeRgb(o.dark)
        lifePath(ctx, Q, CAMEL)
        lifePath(ctx, Q, [[-40, 43], [-42, 56, -30, 62, -20, 58], [0, 50, 24, 50, 38, 56], [50, 54, 50, 44, 46, 43]])
    }
    // two people by the fire
    for (const s of [[-40, 1], [42, -1]]) {
        const Q = (u, v) => P(s[0] + s[1] * u, v)
        ctx.fillStyle = lifeRgb(o.dark)
        lifePath(ctx, Q, [[-13, -1], [-14, 18, -9, 36, -2, 40], [5, 36, 8, 26, 9, 18], [15, 14, 19, 6, 19, -1]])
        if (o.point && s[1] > 0) { const p = o.point, a = Q(3, 35), b = Q(9 + 6 * p, 26 + 19 * p), c = Q(12 + 12 * p, 18 + 42 * p); ctx.strokeStyle = lifeRgb(o.dark); ctx.lineWidth = 3.6 * k; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke() }
        const h = Q(1, 46); ctx.beginPath(); ctx.arc(h[0], h[1], 6 * k, 0, 6.3); ctx.fill()
        ctx.strokeStyle = "rgba(255,176,96," + 0.8 * fl + ")"; ctx.lineWidth = 1.6 * k
        const a = Q(6.5, 49), b = Q(5, 38), c = Q(9, 20)
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke()
    }
}

function caravanSpeed(k) { return STRIDE * k / 1.9 }            // px/s: one gait cycle every 1.9 s

// ---- birds painted flat from above, 44 x 60 units, head to the right; bird.vert bends them into flight ----
function paintBirdMap(ctx, w, c, stork) {
    const q = w / 44, P = (f, l) => [(f + 22) * q, (l + 30) * q]
    const line = (pts, wd, col) => {
        ctx.strokeStyle = lifeRgb(col); ctx.lineWidth = wd * q; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath()
        pts.forEach((p, i) => { const a = P(p[0], p[1]); if (i) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]) }); ctx.stroke()
    }
    const covert = stork ? c.light : lifeMix(c.dark, c.light, 0.3), b = stork ? 1.8 : 2.2
    for (const s of [-1, 1]) {
        const W = (f, r) => P(f, s * (b + r))
        ctx.fillStyle = lifeRgb(c.dark)
        // spread primaries, each one tapered and curved back
        const n = stork ? 6 : 7
        for (let i = 0; i < n; i++) {
            const f0 = (stork ? 2.6 : 3.6) - i * (stork ? 1.1 : 1.25), tr = 26 - Math.pow(i, 1.55) * 0.6, tf = f0 + 1.6 - i * 0.62
            lifePath(ctx, W, [[f0 + 0.9, 13], [f0 + 1.2, 18, tf + 1.2, tr - 3, tf - 0.2, tr], [tf - 1, tr - 3, f0 - 0.9, 18, f0 - 0.9, 13]])
        }
        const ch = stork ? 0.72 : 1
        lifePath(ctx, W, [[4 * ch, -0.6], [6 * ch, 3, 7 * ch, 8, 6.4 * ch, 11], [6 * ch, 14, 5 * ch, 16, 4.4 * ch, 18.5], [2, 18.5, -2, 18, -4 * ch, 16.5],
            [-6 * ch, 13, -5 * ch, 10, -6.2 * ch, 7], [-6.8 * ch, 4, -6 * ch, 1, -5 * ch, -0.6]])
        // notches between the secondaries
        ctx.fillStyle = lifeRgb(covert)
        lifePath(ctx, W, [[4 * ch, -0.6], [6 * ch, 3, 7 * ch, 8, 6.4 * ch, 11], [6 * ch, 14, 5 * ch, 15.5, 4.6 * ch, 17], [3 * ch, 14, 0.8, 11, 0.2, 8], [-0.6, 5, -1.6, 2, -1.8, -0.6]])
        ctx.strokeStyle = lifeRgb(lifeMix(c.dark, covert, 0.3), 0.8); ctx.lineWidth = 0.22 * q
        for (let r = 2; r < 17; r += 1.7) { const a = W(0.4 + r * 0.1, r), e = W(-5.4 * ch, r + 0.8); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(e[0], e[1]); ctx.stroke() }
    }
    if (stork) {
        line([[-7, 0.35], [-19, 0.5]], 0.6, c.beak); line([[-7, -0.35], [-19, -0.3]], 0.6, c.beak)
        ctx.fillStyle = lifeRgb(c.light)
        lifePath(ctx, P, [[-10, -0.9], [-6, -2, 0, -2.3, 4, -1.7], [7, -1, 10, -0.8, 13, -0.9], [15, -0.8, 15, 0.8, 13, 0.9], [10, 0.8, 7, 1, 4, 1.7], [0, 2.3, -6, 2, -10, 0.9]])
        ctx.fillStyle = lifeRgb(c.beak)
        lifePath(ctx, P, [[14, -0.6], [16, -0.5, 19, -0.2, 20.5, 0], [19, 0.2, 16, 0.5, 14, 0.6]])
    } else {
        ctx.fillStyle = lifeRgb(c.dark)
        lifePath(ctx, P, [[-4, -1.6], [-7, -2.4, -10, -3.6, -11.5, -3], [-12.6, -1, -12.6, 1, -11.5, 3], [-10, 3.6, -7, 2.4, -4, 1.6]])
        ctx.fillStyle = lifeRgb(lifeMix(c.dark, c.light, 0.16))
        lifePath(ctx, P, [[-7, -0.8], [-4, -2.6, 2, -2.9, 5, -2], [6.5, -1.6, 6.5, 1.6, 5, 2], [2, 2.9, -4, 2.6, -7, 0.8]])
        ctx.fillStyle = lifeRgb(lifeMix(c.dark, c.light, 0.6))             // pale ruff and head of a griffon
        lifePath(ctx, P, [[4.6, -1.7], [6, -1.9, 7, -1, 8.4, -0.9], [10, -0.8, 10.4, -0.3, 10.6, 0], [10.4, 0.3, 10, 0.8, 8.4, 0.9], [7, 1, 6, 1.9, 4.6, 1.7]])
    }
}

function lifeNoise(t, seed) {
    const h = n => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1 }
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f)
    return h(i) * (1 - u) + h(i + 1) * u
}

// storks: bursts of beats, then a glide; the beat runs down the V. Returns the state of bird i
function storkAt(t, i, k) {
    const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1, tt = t - rank * 0.16 + (i % 3) * 0.05
    const cyc = 6.5 + 1.5 * lifeNoise(Math.floor(tt / 7) + 0.0, 3), p = ((tt % cyc) + cyc) % cyc
    const on = Math.min(1, Math.max(0, p / 0.5)) * Math.min(1, Math.max(0, (3.8 - p) / 0.7)), w = 2 * Math.PI * 2 * tt
    const gx = 5 * lifeNoise(t * 0.22, i + 10), gy = 5 * lifeNoise(t * 0.27, i + 40)     // nobody keeps the line perfectly
    const beat = Math.sin(w + 0.35 * Math.sin(w))                                        // down is quicker than up
    return { x: -(rank * 38 + gx) * k, y: (side * rank * 13 + gy - on * beat * 1.6) * k, a1: 0.1 + on * 0.5 * beat, a2: 0.06 + on * 0.75 * Math.sin(w - 0.9),
             fold: on * 0.75 * Math.max(0, Math.cos(w - 0.2)), bank: 0.12 * lifeNoise(t * 0.4, i + 70) }
}

// ---- vulture: a little flight model. It comes in from the side, finds the thermal, circles up, then glides away ----
function vultureNew(W, H, s) {
    const left = Math.random() < 0.5
    return { W: W, H: H, s: s, t: Math.random() * 100, age: 0, x: left ? -60 * s : W + 60 * s, d: 0, z: -H * (0.36 + 0.06 * Math.random()), h: left ? 0 : Math.PI, om: 0, bank: 0,
             cx: W * (0.25 + 0.5 * Math.random()), cd: 0, r: (95 + 65 * Math.random()) * s, spin: Math.random() < 0.5 ? 1 : -1, stay: 70 + 60 * Math.random(),
             out: Math.random() < 0.5 ? 0 : Math.PI, flap: 0, beats: 0, next: 2 + 3 * Math.random(), a1: 0.2, a2: 0.35, fold: 0, gone: false }
}
function vultureStep(b, dt, drift) {
    const s = b.s, rx = b.x - b.cx, rd = b.d - b.cd, dist = Math.max(1, Math.hypot(rx, rd)), leaving = b.age > b.stay
    const near = dist < b.r * 1.5
    b.t += dt; if (near || leaving) b.age += dt
    const r = b.r * (1 + 0.28 * lifeNoise(b.t * 0.07, 1))
    let want = b.out
    if (!leaving) {                                        // follow the tangent, corrected towards the wanted radius
        const pull = Math.max(-1, Math.min(3, (dist - r) / r * 1.6))
        want = Math.atan2(rx * b.spin - rd * pull, -rd * b.spin - rx * pull)
    }
    const err = Math.atan2(Math.sin(want - b.h), Math.cos(want - b.h))
    b.om += (Math.max(-0.7, Math.min(0.7, err * 1.3)) - b.om) * Math.min(1, dt * 1.4)
    b.h += b.om * dt
    const v = (near && !leaving ? 56 : 74) * s * (1 + 0.12 * lifeNoise(b.t * 0.3, 2))
    b.x += (Math.cos(b.h) * v + drift) * dt; b.d += Math.sin(b.h) * v * dt
    if (near && !leaving) { b.cx += drift * dt; if (b.z > -0.56 * b.H) b.z -= (2.2 + 2.4 * lifeNoise(b.t * 0.25, 3)) * s * dt } else b.z += (leaving ? 3 : 1) * s * dt
    b.bank += (-1.15 * b.om + 0.09 * lifeNoise(b.t * 0.9, 4) - b.bank) * Math.min(1, dt * 3)
    // now and then two to four deep, slow beats
    b.next -= dt
    if (b.next < 0 && b.beats <= 0) b.beats = 2 + Math.floor(Math.random() * 3)
    if (b.beats > 0) { const o = b.flap; b.flap += dt * 1.15; if (Math.floor(b.flap) > Math.floor(o)) { b.beats--; if (b.beats <= 0) { b.flap = 0; b.next = (near ? 9 : 4) + 10 * Math.random() } } }
    const p = b.flap % 1, w = 2 * Math.PI * p, on = b.beats > 0 ? 1 : 0
    const soft = Math.min(1, dt * 14), rock = lifeNoise(b.t * 1.6, 5)
    b.a1 += (0.17 + 0.05 * lifeNoise(b.t * 0.6, 6) + on * 0.55 * Math.sin(w) - b.a1) * soft
    b.a2 += (0.36 + 0.09 * rock + on * 0.7 * Math.sin(w - 0.8) - b.a2) * soft
    b.fold += ((leaving ? 0.35 : 0.06 + 0.06 * rock) + on * 0.6 * Math.max(0, Math.cos(w)) - b.fold) * soft
    b.gone = leaving && (b.x < -80 * s || b.x > b.W + 80 * s)
}
