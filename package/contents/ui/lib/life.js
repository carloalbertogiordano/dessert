.pragma library
// Living things of the dune wallpaper: painted once here, moved by the GPU (shaders1/). Same 2D API as QML Canvas.
// Camel units: 100 = top of the hump; k = px per unit; ground(x) = y of the sand at x (px).

const STANCE = 0.65, REACH = 17, STRIDE = 2 * REACH / STANCE      // units walked per gait cycle: feet stay planted
const CAMEL_GAP = 158

function lifeRgb(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a === undefined ? 1 : a) + ")" }
function lifeMix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)) }
function lifeScale(H) { return H * 0.036 / 100 }                    // the hump is 3.6% of the screen height
function caravanCount(W, H) { return Math.max(3, Math.min(6, Math.round(W / H * 2.3))) }
function caravanLength(n, k) { return (n * CAMEL_GAP + 70) * k }

// fill a path of [command, numbers...] through a local -> screen map
function lifePath(ctx, P, path) {
    ctx.beginPath()
    for (const c of path) {
        const p = []
        for (let i = 0; i < c.length; i += 2) { const q = P(c[i], c[i + 1]); p.push(q[0], q[1]) }
        if (c === path[0]) ctx.moveTo(p[0], p[1])
        else if (c.length === 2) ctx.lineTo(p[0], p[1])
        else ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5])
    }
    ctx.closePath(); ctx.fill()
}

const CAMEL = [[-37, 68], [-36, 79, -29, 82, -22, 83], [-14, 85, -12, 100, -2, 100], [8, 100, 11, 86, 20, 82],
    [28, 79, 33, 76, 38, 73], [45, 68, 51, 70, 55, 79], [58, 87, 59, 97, 64, 100.5], [65, 105, 67.5, 105, 67.5, 101],
    [73, 101, 79, 97, 84.5, 94.5], [87, 93, 86, 90, 83, 89.5], [77, 89.5, 71, 90, 68, 87], [65, 80, 64, 68, 56, 60],
    [50, 54, 43, 51, 36, 50], [20, 44, 0, 46, -18, 53], [-30, 54, -37, 58, -37, 68]]

function lifeLeg(ctx, hip, foot, l1, l2, bend, w, k) {
    // two-bone leg: hip -> knee -> foot, tapered
    let dx = foot[0] - hip[0], dy = foot[1] - hip[1]
    const d = Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.999), a = Math.atan2(dy, dx)
    const c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    const kx = hip[0] + l1 * Math.cos(a - bend * c), ky = hip[1] + l1 * Math.sin(a - bend * c)
    const seg = (x0, y0, x1, y1, w0, w1) => {
        const q = Math.atan2(y1 - y0, x1 - x0), s = Math.sin(q), o = Math.cos(q)
        ctx.beginPath()
        ctx.moveTo(x0 + s * w0, y0 - o * w0); ctx.lineTo(x1 + s * w1, y1 - o * w1)
        ctx.lineTo(x1 - s * w1, y1 + o * w1); ctx.lineTo(x0 - s * w0, y0 + o * w0)
        ctx.closePath(); ctx.fill()
    }
    seg(hip[0], hip[1], kx, ky, w * k, 2.7 * k)
    ctx.beginPath(); ctx.arc(kx, ky, 3 * k, 0, 6.3); ctx.fill()
    seg(kx, ky, foot[0], foot[1] - 1.5 * k, 2.5 * k, 1.7 * k)
    ctx.beginPath(); ctx.arc(foot[0], foot[1] - 1.6 * k, 2.6 * k, 0, 6.3); ctx.fill()
}

function gaitFoot(phase) {
    // phase 0..1 -> [forward offset, lift] in units
    const p = phase - Math.floor(phase)
    if (p < STANCE) return [REACH - 2 * REACH * p / STANCE, 0]
    const u = (p - STANCE) / (1 - STANCE), e = u * u * (3 - 2 * u)
    return [-REACH + 2 * REACH * e, 8 * Math.sin(Math.PI * u)]
}

// one walking camel centred on x; returns the points where the lead rope is tied
function paintCamel(ctx, x, o, phase, load, seed) {
    const k = o.k, dir = o.dir, g = o.ground, col = o.dark
    const far = lifeMix(col, [150, 96, 78], 0.24)
    const yb = g(x - dir * 28 * k), yf = g(x + dir * 28 * k)
    const pitch = Math.atan2(yf - yb, dir * 56 * k * dir) * 0.8 + 0.018 * Math.sin(2 * Math.PI * phase)
    const y = (yb + yf) / 2, bob = 1.3 * Math.sin(4 * Math.PI * phase)
    const nod = 3 * Math.sin(4 * Math.PI * phase + 0.9)
    const cp = Math.cos(pitch), sp = Math.sin(pitch)
    const P = (u, v) => {
        const w = Math.max(0, (u - 42) / 40)                       // the head swings, the shoulders do not
        const a = (u + w * nod * 0.6) * k, b = (v + bob + w * nod) * k
        return [x + dir * (a * cp + b * sp), y + a * sp - b * cp]
    }
    // pacing gait: both legs of a side move almost together, the two sides in opposition
    const leg = (u, v, l1, l2, bend, w, ph) => {
        const f = gaitFoot(phase + ph), fx = x + dir * (u + f[0]) * k
        lifeLeg(ctx, P(u, v), [fx, g(fx) - f[1] * k], l1 * k, l2 * k, bend * dir, w, k)
    }
    ctx.fillStyle = lifeRgb(far)
    leg(-27, 61, 33, 32, -1, 7, 0.5); leg(29, 57, 31, 30, 1, 5, 0.38)
    ctx.fillStyle = lifeRgb(col)
    leg(-29, 61, 33, 32, -1, 8.5, 0); leg(27, 57, 31, 30, 1, 5.5, 0.88)
    // tail
    const tw = 3 * Math.sin(2 * Math.PI * (phase + seed))
    ctx.strokeStyle = lifeRgb(col); ctx.lineCap = "round"; ctx.lineWidth = 1.8 * k
    const t0 = P(-36, 74), t1 = P(-41, 64), t2 = P(-40 + tw, 52)
    ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.quadraticCurveTo(t1[0], t1[1], t2[0], t2[1]); ctx.stroke()
    lifePath(ctx, P, CAMEL)
    // rim of light along hump and neck, on the side of the sun
    if (o.rimK > 0.05) {
        ctx.strokeStyle = lifeRgb(o.rim, 0.75 * o.rimK); ctx.lineWidth = 1.3 * k
        const sunAhead = (o.lightX - x) * dir > 0
        const r = sunAhead ? [[59, 92], [62, 99], [73, 100], [84, 94.5]] : [[-37, 70], [-33, 79], [-22, 83], [-14, 89]]
        ctx.beginPath()
        r.forEach((q, i) => { const s = P(q[0], q[1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]) })
        ctx.stroke()
    }
    // saddle cloth, then packs or a rider
    ctx.fillStyle = lifeRgb(o.cloth)
    lifePath(ctx, P, [[-20, 84], [-13, 87, -11, 102, -2, 102], [7, 102, 11, 88, 19, 83], [18, 74, 17, 68, 16, 62], [5, 58, -8, 59, -18, 63], [-19, 70, -20, 78, -20, 84]])
    ctx.strokeStyle = lifeRgb(o.trim); ctx.lineWidth = 1.5 * k
    const s0 = P(-18.5, 67), s1 = P(-1, 60), s2 = P(16.5, 66)
    ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.quadraticCurveTo(s1[0], s1[1], s2[0], s2[1]); ctx.stroke()
    ctx.fillStyle = lifeRgb(col)
    const sway = 1.6 * Math.sin(2 * Math.PI * phase)
    if (load === 0) {
        ctx.fillStyle = lifeRgb(lifeMix(col, o.trim, 0.3))
        lifePath(ctx, P, [[-24, 88], [-26, 76, -24, 66, -17 + sway, 64], [-6, 62, 4, 63, 9 + sway, 67], [13, 76, 12, 86, 8, 91], [-2, 95, -16, 94, -24, 88]])
        lifePath(ctx, P, [[-15, 99], [-17, 108, -8, 110, -1, 109], [8, 109, 13, 105, 11, 98]])
    } else {
        const Q = (u, v) => P(u + (v - 95) * 0.035 * sway, v)      // the rider rocks with the pace
        lifePath(ctx, Q, [[-12, 92], [-13, 108, -8, 126, -1, 131], [5, 128, 9, 118, 10, 108], [14, 100, 15, 88, 13, 78], [8, 76, 3, 80, 1, 90]])
        const hd = Q(1, 137)
        ctx.beginPath(); ctx.arc(hd[0], hd[1], 6 * k, 0, 6.3); ctx.fill()
        ctx.fillStyle = lifeRgb(o.trim)
        lifePath(ctx, Q, [[-6, 137], [-6, 146, 7, 146, 7.5, 139], [3, 141, -2, 139, -6, 137]])
        const flap = (4 + 0.25 * o.wind) * Math.sin(o.t * 5 + seed * 9)   // loose end of the turban in the wind
        lifePath(ctx, Q, [[-5, 140], [-12, 139 + flap * 0.4, -16, 134, -20, 133 + flap], [-15, 131, -10, 134, -5, 136]])
    }
    return { head: P(76, 89), back: P(-20, 80) }
}

function paintGuide(ctx, x, o, phase) {
    const k = o.k, dir = o.dir, y = o.ground(x), sw = Math.sin(2 * Math.PI * phase)
    const lean = 3, bob = 0.8 * Math.cos(4 * Math.PI * phase)
    const P = (u, v) => [x + dir * (u + lean * v / 80) * k, y - (v + bob) * k]
    ctx.strokeStyle = lifeRgb(o.dark); ctx.lineCap = "round"; ctx.lineWidth = 4 * k
    for (const s of [1, -1]) {
        const a = P(0, 30), fx = x + dir * 12 * s * sw * k, lift = Math.max(0, s * Math.cos(2 * Math.PI * phase)) * 4 * k
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(fx, o.ground(fx) - lift - 1.5 * k); ctx.stroke()
    }
    ctx.fillStyle = lifeRgb(o.dark)
    const hem = 3.5 * sw, blow = -0.12 * o.wind * (1 + 0.4 * Math.sin(o.t * 4))
    lifePath(ctx, P, [[-6, 66], [-8, 48, -11, 30, -12 + hem + blow, 13], [-4, 10, 5, 10, 10 + hem, 13], [9, 32, 8, 50, 6, 66], [3, 71, -3, 71, -6, 66]])
    const h = P(0.5, 75); ctx.beginPath(); ctx.arc(h[0], h[1], 5.6 * k, 0, 6.3); ctx.fill()
    ctx.fillStyle = lifeRgb(o.trim)
    lifePath(ctx, P, [[-6, 75], [-6, 84, 7, 84, 7, 77], [3, 79, -2, 77, -6, 75]])
    // staff, planted with every other step
    const st = 9 * Math.cos(Math.PI * phase), hand = P(11, 50), tip = P(15 - st, 0), top = P(10 + st * 0.6, 88)
    ctx.lineWidth = 3.4 * k; const sh = P(2, 60)
    ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(hand[0], hand[1]); ctx.stroke()
    ctx.lineWidth = 1.5 * k
    ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(top[0], top[1]); ctx.stroke()
    return P(-5, 46)
}

// ---- walker sprites: 4 kinds (0 first camel, 1 rider, 2 packs, 3 guide) x 32 frames, 8 per row ----
const FRAMES = 32
// cell size and where the feet stand in it, in units; roomy, so no pose spills into the next cell
function cellW() { return 216 }
function cellH() { return 176 }
function footX() { return 66 }
function footY() { return 164 }
function paintWalkers(ctx, o) {
    const k = o.k
    for (let kind = 0; kind < 4; kind++) for (let f = 0; f < FRAMES; f++) {
        const x = (f % 8 * cellW() + footX()) * k, y = ((kind * 4 + Math.floor(f / 8)) * cellH() + footY()) * k, u = f / FRAMES
        const c = Object.assign({}, o, { dir: 1, ground: () => y, lightX: x + o.sun * 1e5, t: u * Math.PI * (kind === 3 ? 1.5 : 0.8) })
        if (kind === 3) { paintGuide(ctx, x, c, u * 2); continue }
        paintCamel(ctx, x, c, u, kind === 1 ? 1 : 0, 0.3)
    }
}
// where the rope is tied on walker i, in units from its feet: [forward, up] of the muzzle, then of the saddle (or the guide's hand)
function walkerTies(frame, i) {
    const u = frame / FRAMES
    if (i < 0) { const h = 46 + 0.8 * Math.cos(8 * Math.PI * u); return [0, 0, -5 + 3 * h / 80, h] }
    const bob = 1.3 * Math.sin(4 * Math.PI * u), nod = 0.85 * 3 * Math.sin(4 * Math.PI * u + 0.9)
    return [76 + 0.6 * nod, 89 + bob + nod, -20, 80 + bob]
}
// frame of walker i (guide = -1) after `walked` px
function walkerFrame(walked, k, i) {
    const c = walked / (STRIDE * k), p = i < 0 ? c * 0.65 : c + i * 0.37
    return Math.floor((p - Math.floor(p)) * FRAMES)
}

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
function campSpot(ground, x0, x1, k) {
    let best = x0, cost = 1e9
    for (let x = x0; x <= x1; x += 8) {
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
