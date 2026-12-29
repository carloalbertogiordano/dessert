.pragma library
// Dune field painted live, lit by the real sun or moon. Same 2D API as QML Canvas.
// Geometry follows real dunes: convex gentle windward slope (~6x the height), soft crest,
// sharp brink, straight slip face at the angle of repose; a dominant star-like dune in front.
//
// makeDunes(W, H)                            -> field (deterministic for a given size)
// paintDunes(ctx, W, H, field, o, from, to)  paints layers [from, to)
//   o = {elev, sunX, moonX, moonK 0..1, horizon [r,g,b], bloom 0..1}, or {map: true} for the flat codes read by living.frag

// sun elevation -> sand in light, sand in shade (sky-coloured), rim light
const DUNE_KEYS = [
    [-18, "#40332F", "#1E1416", "#C2B2A8"],
    [-8,  "#5A4450", "#22161E", "#9A7C88"],
    [-1,  "#A8643A", "#3E2E4A", "#F6C890"],
    [6,   "#D08A44", "#5A3F5C", "#F6E3B8"],
    [25,  "#D8A468", "#8A6A70", "#FFE8C4"],
    [60,  "#E2C29A", "#B49A88", "#FFF4DC"]
];
const MOONLIT = [150, 132, 126]
const AERIAL = [0.7, 0.5, 0.3, 0.12, 0]          // mix towards the horizon colour, far -> near
const SCALE = [0.15, 0.25, 0.4, 0.65, 1.0]

function duneHex(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) }
function duneMix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)) }
function duneRgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a === undefined ? 1 : a) + ")" }
function duneTone(elev, i) {
    const k = DUNE_KEYS
    if (elev <= k[0][0]) return duneHex(k[0][i])
    for (let j = 1; j < k.length; j++)
        if (elev <= k[j][0]) return duneMix(duneHex(k[j - 1][i]), duneHex(k[j][i]), (elev - k[j - 1][0]) / (k[j][0] - k[j - 1][0]))
    return duneHex(k[k.length - 1][i])
}

function sampler(pts, W, step) {
    // polyline of [x, y] points (x increasing) -> y every `step` px from 0 to W
    const ys = []
    let j = 0
    for (let x = 0; x <= W + step; x += step) {
        while (j < pts.length - 2 && pts[j + 1][0] < x) j++
        const a = pts[j], b = pts[j + 1]
        ys.push(a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / ((b[0] - a[0]) || 1))))
    }
    return ys
}
function crestFn(ys, step) { return xx => ys[Math.max(0, Math.min(ys.length - 1, Math.round(xx / step)))] }

function duneNoise(t, seed) {
    const h = n => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1 }
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f)
    return h(i) * (1 - u) + h(i + 1) * u
}
// height of a dune's own outline at distance v from its left end
function duneProfile(d, v) {
    if (v <= 0 || v >= d.len) return 0
    if (d.lee < 0) v = d.len - v
    if (v < d.Lw) { const u = v / d.Lw; return 0.92 * d.h * (u * u * (3 - 2 * u)) * (0.55 + 0.45 * u) }
    v -= d.Lw
    if (v < d.dc * 0.5) return d.h * (0.92 + 0.08 * v / (d.dc * 0.5))
    if (v < d.dc) return d.h * (1 - 0.03 * (v / (d.dc * 0.5) - 1))
    return 0.97 * d.h * (1 - (v - d.dc) / (d.len - d.Lw - d.dc))
}
// A chain of dunes for one depth layer. Each dune keeps a slot of its own, so it always has room for a whole
// outline: the chain advances, dunes grow and shrink inside their slots, slot borders wander a little.
// m = sand moved so far (signed, 1 = a day of 20 km/h wind), age = the same without sign
function chainLayer(W, H, i, m, age, river) {
    let seed = 211 + i * 977
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const base = H * ([0.6, 0.618, 0.648, 0.70][i] + (river ? [0, 0, 0.058, 0.055][i] : 0)), Hmax = H * [0.05, 0.07, 0.09, 0.12][i] * (river ? [1, 0.8, 0.3, 0.5][i] : 1), travel = m * Hmax * 0.36
    // the ground between the dunes swells gently and travels with them
    const floor = xx => base + Hmax * (0.05 - 0.2 * (1 + duneNoise((xx - travel) / (W * 0.13) + i * 9.3, i)) * 0.9 - 0.05 * duneNoise((xx - travel) / (W * 0.045), i + 20))
    const all = []
    const add = x => {
        const h0 = Hmax * (0.45 + 0.55 * rnd()), lift = Hmax * 0.12 * (rnd() - 0.5), a = 7 + 4 * rnd(), c = 1.5 + 0.35 * rnd()
        const len = h0 * (a + 0.35 + c), gap = rnd() < 0.35 ? h0 * (1 + 2 * rnd()) : 0
        all.push({ x: x, len: len, slot: len + gap, h0: h0 - lift + Hmax * 0.03, c: c, lee: 1, id: all.length })
        return x + len + gap
    }
    const start = -W * 0.2 * rnd()
    let x = start
    while (x < start + W * 2.9) x = add(x)
    const span = x - start, n = all.length                    // the chain closes into a ring, wider than screen plus one dune
    const wander = k => { const e = all[k % n]; return 0.1 * e.slot * (duneNoise(age * 0.09 + e.id * 1.7, i + 60) - duneNoise(e.id * 1.7, i + 60)) }
    const dunes = []
    for (let k = 0; k < n; k++) {
        const e = all[k], g = 0.26 * (duneNoise(age * 0.1 + e.id * 2.3, i + 3) - duneNoise(e.id * 2.3, i + 3))
        const w0 = wander(k), len = e.len + wander(k + 1) - w0, h = Math.min(e.h0 * (1 + g), len / 7.4)      // never steeper than a real dune
        const d = { h: h, lee: e.lee, dc: h * 0.35, len: len, i: i, id: e.id }
        d.Lw = len - d.dc - h * e.c
        let left = e.x + w0 + travel
        left = start - W * 0.95 + (((left - start + W * 0.95) % span) + span) % span
        d.left = left
        if (d.left > W + 40 || d.left + d.len < -40) continue
        d.brinkX = d.left + (d.lee < 0 ? d.len - d.Lw - d.dc : d.Lw + d.dc); d.base = floor(d.brinkX); d.brinkY = d.base - 0.97 * h
        dunes.push(d)
    }
    const step = 2, ys = [], ts = []
    for (let xx = 0; xx <= W + step; xx += step) ts.push(0)
    for (const d of dunes) for (let n = Math.max(0, Math.ceil(d.left / step)), e = Math.min(ts.length - 1, Math.floor((d.left + d.len) / step)); n <= e; n++) ts[n] = Math.max(ts[n], duneProfile(d, n * step - d.left))
    for (let n = 0; n < ts.length; n++) ys.push(floor(n * step) - ts[n])
    const crest = crestFn(ys, step), top = crestFn(ts, step), seen = []
    for (const d of dunes) {
        // the part of the outline no other dune hides; a buried brink is not drawn
        const own = xx => duneProfile(d, xx - d.left) >= top(Math.max(0, Math.min(W, xx))) - 1.5
        if (d.brinkX > 0 && d.brinkX < W && !own(d.brinkX)) continue
        d.x0 = d.brinkX; d.x1 = d.brinkX
        while (d.x0 > d.left && (d.x0 > W || d.x0 < 0 || own(d.x0))) d.x0 -= 3
        while (d.x1 < d.left + d.len && (d.x1 < 0 || d.x1 > W || own(d.x1))) d.x1 += 3
        seen.push(d)
    }
    return { i: i, t: SCALE[i], base: base, dunes: seen, ys: ys, step: step, crestAt: crest, travel: travel }
}

// The dominant foreground dune: summit on a third, sinuous knife-edge ridge running down towards the viewer
function frontLayer(W, H, age) {
    const P = k => (duneNoise(age * 0.08, 50 + k) - duneNoise(0, 50 + k)) / 2      // -1..1, 0 at the start
    const sx = W * (0.62 + 0.035 * P(1)), sy = H * (0.655 + 0.018 * P(2)), a1 = P(3), a2 = P(4), a3 = P(5)
    const pts = [[-10, H * (0.86 + 0.03 * a1)], [W * 0.12, H * (0.83 + 0.025 * a1)], [W * 0.3, H * (0.77 + 0.018 * a2)], [W * 0.46, H * (0.71 + 0.008 * a2)],
                 [sx - W * 0.06, sy + H * 0.015], [sx - W * 0.015, sy + H * 0.003], [sx, sy],
                 [sx + W * 0.2, H * 0.875], [W * 0.9, H * 0.9], [W * 0.95, H * (0.86 + 0.02 * a3)], [W + 10, H * (0.8 + 0.03 * a3)]]
    const fine = []
    for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1]
        const steep = k === 6            // keep the slip face straight
        for (let u = 0; u < 1; u += steep ? 1 : 0.1) {
            const e = steep ? u : (1 - Math.cos(Math.PI * u)) / 2
            fine.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * e])
        }
    }
    fine.push(pts[pts.length - 1])
    const step = 2, ys = sampler(fine, W, step)
    const ridge = []
    for (let u = 0; u <= 1.0001; u += 0.04) {
        const x = sx + (W * (0.36 + 0.05 * a2) - sx) * u + W * (0.032 + 0.01 * a3) * Math.sin(Math.PI * u * 1.3)
        ridge.push([x, sy + (H * 1.02 - sy) * Math.pow(u, 0.85)])
    }
    const horn = { x0: W * 0.86, x1: W * 1.02, brinkX: W * 0.95, brinkY: H * (0.86 + 0.02 * a3), h: H * 0.06, base: H * 0.92, lee: -1 }
    return { i: 4, t: 1, base: H * 0.86, front: true, leftY: ys[0], summit: [sx, sy], ridge: ridge, horn: horn,
             dunes: [{ x0: 0, x1: W, brinkX: sx, brinkY: sy, h: H * 0.2, base: H * 0.86, lee: 1 }, horn],
             ys: ys, step: step, crestAt: crestFn(ys, step) }
}

// m, age: sand moved by the wind so far (see chainLayer); 0, 0 is the original field
// river: the nearer chains low and further down, with room for the water behind them (lib/lands.js)
function makeDunes(W, H, m, age, river) {
    m = m || 0; age = age || 0
    // not laid out yet: nothing to draw (and no endless loop on a zero width)
    if (!(W > 1 && H > 1)) return { layers: [], far: { crestAt: () => H } }
    const layers = [0, 1, 2, 3].map(i => chainLayer(W, H, i, m, age, river))
    layers.push(frontLayer(W, H, age))
    return { layers: layers, far: layers[0] }
}

// ---- the desert in flower ----
// how much of it, 0-1, so many days after the rain: buds after five, a week in full bloom, over in three
function bloomLife(day) { const s = (a, b) => { const x = Math.max(0, Math.min(1, (day - a) / (b - a))); return x * x * (3 - 2 * x) }; return s(4.5, 9) * (1 - s(15, 21)) }
const PETALS = [[206, 74, 132], [238, 196, 84], [246, 234, 218], [150, 96, 178]], LEAF = [112, 118, 66]
// flowers on layer L: low tufts in drifts, each mostly of one colour, with bare sand between; far away only a breath of colour. None on the slip faces, where the sand never rests. They travel with the dunes
function paintBloom(ctx, W, H, L, o, st, litC, shadeC) {
    const t = L.t, front = !!L.front, s = H / 1080 * (0.35 + 0.95 * t), m = L.travel || 0, haze = AERIAL[L.i], h = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
    const slips = front ? [] : L.dunes.map(d => { const P = slipOutline(L, d), X = P.map(q => q[0]); P.lo = Math.min(...X); P.hi = Math.max(...X); return P }), rx = front ? L.ridge : null
    const bare = (x, y) => slips.some(P => x > P.lo && x < P.hi && within(P, x, y))
    const drift = (x, r) => duneNoise((x - m) / (H * 0.2 * (0.4 + t)), L.i * 7 + 200) + 0.4 * duneNoise((x - m) / (H * 0.06 * (0.4 + t)) + r * 0.23, L.i * 7 + 201) - 0.16
    const hueAt = x => Math.floor(2 + 1.99 * duneNoise((x - m) / (H * 0.4), L.i + 210)) % 4, sun = Math.max(0, Math.min(1, (st.byDay ? (o.elev + 5) / 14 : 0) + 0.12))
    const tone = (c, dark) => duneMix(duneMix(duneMix(litC, shadeC, dark), c, (0.8 - 0.45 * dark) * (0.25 + 0.75 * sun)), o.horizon, haze * 0.8)
    const rows = front ? 9 : 5, depth = v => (front ? 0.02 + 0.33 * Math.pow(v, 1.4) : (0.01 + 0.07 * v) * (0.4 + t)) * H
    const each = (gap0, salt, draw) => {
        for (let r = 0; r < rows; r++) {
            const grow = 1 + (front ? 1.2 : 0.4) * r / rows, gap = gap0 * s * grow
            for (let n = Math.floor((-m - gap) / gap), e = Math.ceil((W - m + gap) / gap); n <= e; n++) {
                const id = n + r * 5003 + L.i * 70001 + salt, x = (n + h(id, 1)) * gap + m, y = L.crestAt(Math.max(0, Math.min(W, x))) + depth((r + h(id, 3)) / rows), k = drift(x, r) * o.bloom
                if (k > 0 && y < H + 20 * s) draw(id, x, y, k, s * grow)
            }
        }
    }
    // the breath of colour: flat veils, that melt into the sand
    ctx.save(); ctx.beginPath(); ctx.moveTo(0, H); tracePolyDir(ctx, L, 0, W); ctx.lineTo(W, H); ctx.closePath(); ctx.clip()
    each(30, 0, (id, x, y, k, z) => {
        const a = (26 + 26 * h(id, 5)) * z, b = a * 0.17; if (bare(x, y) || bare(x + a, y) || bare(x - a, y)) return
        const c = tone(duneMix(LEAF, PETALS[hueAt(x)], front ? 0.3 : 0.55), 0.15), g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, duneRgba(c, Math.min(0.34, k * 0.8))); g.addColorStop(1, duneRgba(c, 0))
        ctx.save(); ctx.translate(x, y); ctx.scale(a, b); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill(); ctx.restore()
    })
    ctx.restore()
    if (L.i < 2) return
    // the tufts: a few blades, and small heads on some of them
    const blades = {}, heads = {}, into = (box, c, what) => { const k = duneRgba(c); (box[k] = box[k] || []).push(what) }
    each(front ? 30 : 17, 900001, (id, x, y, k, z) => {
        if (h(id, 2) > k * 2.2 || bare(x, y)) return
        let dark = 0.12; if (rx) { let j = 0; while (j < rx.length - 1 && rx[j][1] < y) j++; const right = x > rx[j][0]; dark = right === (st.lightX < L.summit[0]) ? 0.62 : 0.1; if (x > L.horn.x0) dark = 0.35 }
        const u = z * (front ? 1.5 : 1.25) * (0.7 + 0.6 * h(id, 6)), n = 3 + Math.floor(3 * h(id, 7)), hue = PETALS[h(id, 4) < 0.9 ? hueAt(x) : Math.floor(h(id, 5) * 4)]
        for (let i = 0; i < n; i++) {
            const lean = (i - (n - 1) / 2) / n * 9 + 3 * (h(id, 10 + i) - 0.5), up = 3.5 + 4 * h(id, 20 + i), X = x + lean * u, Y = y - up * u
            into(blades, tone(LEAF, dark), [x + lean * 0.25 * u, y, X, Y, u]); if (h(id, 30 + i) < 0.7) into(heads, tone(hue, dark), [X, Y, u * (0.85 + 0.45 * h(id, 40 + i)) * (0.4 + 0.6 * o.bloom)])
        }
    })
    ctx.lineCap = "round"; ctx.lineWidth = Math.max(0.8, s * (front ? 1.3 : 0.9))
    for (const k in blades) { ctx.strokeStyle = k; ctx.beginPath(); for (const [a, b, c, d] of blades[k]) { ctx.moveTo(a, b); ctx.quadraticCurveTo(a + (c - a) * 0.2, (b + d) / 2, c, d) } ctx.stroke() }
    for (const k in heads) { ctx.fillStyle = k; ctx.beginPath(); for (const [x, y, r] of heads[k]) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832) } ctx.fill() }
}

function lightState(o) {
    const byDay = o.elev > -4
    let lit = duneTone(o.elev, 1)
    const shade = duneTone(o.elev, 2)
    if (!byDay) lit = duneMix(lit, MOONLIT, 0.8 * o.moonK)
    // how dark the shaded faces get relative to the lit ones: deep at low sun, mild at noon
    const k = byDay ? 0.85 - 0.5 * Math.min(1, Math.max(0, (o.elev - 6) / 50)) : 0.45 + 0.35 * o.moonK
    const rim = duneTone(Math.max(o.elev, byDay ? -1 : -18), 3)
    const rimK = byDay ? Math.max(0, 1 - Math.abs(o.elev - 3) / 12) : 0.5 * o.moonK
    return { byDay: byDay, lit: lit, shade: shade, k: k, rim: rim, rimK: rimK, lightX: byDay ? o.sunX : o.moonX }
}

// from where to where each chain is seen, in shares of the height: [[highest crest, lowest sand in sight]...]
function strips(field, H) {
    return [0, 1, 2, 3, 4].map(i => { const L = field.layers[i]; if (!L) return [0, 1]; let top = H, low = 0
        for (let n = 0; n < L.ys.length; n++) { const y = L.ys[n]; let e = H; for (let j = i + 1; j < field.layers.length; j++) e = Math.min(e, field.layers[j].ys[n]); if (y < e) { top = Math.min(top, y); low = Math.max(low, e) } }
        return low > top ? [(top - 3) / H, (low + 3) / H] : [0, 1] })
}

function tracePolyDir(ctx, L, x0, x1) {
    const dir = x1 >= x0 ? 1 : -1
    for (let x = x0; dir > 0 ? x <= x1 : x >= x1; x += dir * L.step) ctx.lineTo(x, L.crestAt(x))
    ctx.lineTo(x1, L.crestAt(x1))
}

// where they walk: far, middle, near, front. Which chain, how large they are there, how much haze lies in between.
// haste is added to the speed of a caravan: at a true pace the small ones seem to stand still beside the large
const PLANES = [{ name: "far", layer: 1, size: 0.5, haze: 0.45, haste: 0.5 }, { name: "middle", layer: 2, size: 1, haze: 0, haste: 0.5 }, { name: "near", layer: 3, size: 1.45, haze: 0, haste: 0.2 }, { name: "front", layer: 4, size: 2.3, haze: 0, haste: 0 }]
function planes() { return PLANES }
function planeNamed(s) { return PLANES.findIndex(p => p.name === s) }
// far, middle or near: each oasis has its own, the same on every screen and after every login. since = when it began, ms
function poolPlane(since) { const q = Math.sin(Math.floor(since / 1000) * 12.9898) * 43758.5453; return Math.min(2, Math.floor((q - Math.floor(q)) * 3)) }
// r = 0..1, odds = one weight for each plane
function pickPlane(r, odds) { let x = r * odds.reduce((a, b) => a + b, 0); for (let i = 0; i < odds.length; i++) if ((x -= odds[i]) < 0) return i; return 1 }
// the sand where they walk, lit and in the shade
function crestSand(o, layer) { const haze = AERIAL[layer]; const st = lightState(o), lit = duneMix(st.lit, o.horizon, haze), shade = duneMix(duneMix(st.lit, st.shade, st.k * (1 - 0.6 * haze)), o.horizon, haze); return [duneMix(lit, shade, 0.22), duneMix(lit, shade, 0.62)] }
// after(i): what stands beyond the next chain (lib/lands.js)
function paintDunes(ctx, W, H, field, o, from, to, after) {
    const st = o.map ? { lightX: -1e6, rimK: 0, k: 1, map: true } : lightState(o), s = H / 1080
    for (let li = from; li < to && li < field.layers.length; li++) {
        const L = field.layers[li]
        const haze = AERIAL[li]
        const litC = o.map ? [40 * li + 20, 0, 0] : duneMix(st.lit, o.horizon, haze)
        const shadeC = o.map ? [40 * li + 20, 255, 0] : duneMix(duneMix(st.lit, st.shade, st.k * (1 - 0.6 * haze)), o.horizon, haze)
        const deep = Math.min(H, L.base + H * 0.2)
        // whole layer in the lit colour, a little darker towards its foot
        const g = ctx.createLinearGradient(0, L.base - H * 0.2 * L.t, 0, deep)
        g.addColorStop(0, duneRgba(litC)); g.addColorStop(1, duneRgba(o.map ? litC : duneMix(litC, shadeC, 0.35)))
        ctx.fillStyle = g
        ctx.beginPath(); ctx.moveTo(0, H); tracePolyDir(ctx, L, 0, W); ctx.lineTo(W, H); ctx.closePath(); ctx.fill()
        if (L.front) { paintFront(ctx, W, H, L, st, litC, shadeC, s, o); if (o.bloom > 0 && !o.map) paintBloom(ctx, W, H, L, o, st, litC, shadeC); continue }
        // where the sun stands beyond the crests the long backs lie in soft shade; it fades in around the sun, no edge
        if (!o.map) {
            const sg = ctx.createLinearGradient(st.lightX - W * 0.12, 0, st.lightX + W * 0.12, 0), back = duneMix(litC, shadeC, 0.6)
            sg.addColorStop(0, duneRgba(back)); sg.addColorStop(1, duneRgba(back, 0))
            ctx.fillStyle = sg
            ctx.beginPath(); ctx.moveTo(0, H); tracePolyDir(ctx, L, 0, W); ctx.lineTo(W, H); ctx.closePath(); ctx.fill()
        }
        for (const d of L.dunes) paintSlip(ctx, W, H, L, d, st, litC, shadeC, s)
        if (o.bloom > 0 && !o.map) paintBloom(ctx, W, H, L, o, st, litC, shadeC)
        if (after) after(li)
    }
}

// the two curves that close a slip face under its crest: along the foot to the horn, then up the knife edge
function slipFoot(L, d) {
    const end = d.x1, b = d.brinkX, h = d.h, top = L.crestAt(b), foot = L.crestAt(end)
    const hx = b - h * (1.5 + 0.9 * duneNoise(d.id * 3.7, L.i + 90)), hy = d.base + h * (0.75 + 0.2 * duneNoise(d.id * 5.1, L.i + 91))
    return [[[end - (end - b) * 0.35, foot + h * 0.22], [b + h * 0.35, hy - h * 0.12], [hx, hy]], [[hx + h * 0.95, hy - h * 0.3], [b - h * 0.42, top + h * 0.62], [b, top]]]
}
function slipOutline(L, d) {
    const out = []; for (let x = d.brinkX; x < d.x1; x += 8) out.push([x, L.crestAt(x)])
    let p = [d.x1, L.crestAt(d.x1)]
    for (const [a, b, c] of slipFoot(L, d)) { for (let i = 0; i < 14; i++) { const t = i / 14, u = 1 - t; out.push([0, 1].map(n => u * u * u * p[n] + 3 * u * u * t * a[n] + 3 * u * t * t * b[n] + t * t * t * c[n])) } p = c }
    return out
}
function within(P, x, y) { let odd = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) odd = !odd; return odd }
// Where can water lie? On one face of one dune, with sand behind it all the way: never across an edge or against the sky.
// plane = whose crest it lies under (planes()); the front dune has no hollow. k = px per unit there; near = where it was before (it stays there while the dunes let it), or null. Returns {x, y of the far shore, r in units}
// what is built keeps off the water: at, or the nearest place toward the middle of the screen at least r away from the pool. pool: where it is, or null
function dryPlace(at, pool, r, W) { return pool === null || Math.abs(at - pool) >= r ? at : pool > W / 2 ? pool - r : pool + r }
function findBasin(W, field, k, near, plane) {
    const own = plane === undefined || plane === 1 ? -1 : PLANES[plane].layer; if (own > 3) return null
    const slips = field.layers.slice(0, 4).map(L => L.dunes.map(d => { const P = slipOutline(L, d), X = P.map(q => q[0]); P.lo = Math.min(...X); P.hi = Math.max(...X); return P }))
    const face = (x, y) => { let j = field.layers.length - 1; while (j >= 0 && field.layers[j].crestAt(x) > y) j--; return j < 0 ? -1 : j > 3 ? 900 : j * 100 + 1 + slips[j].findIndex(P => x >= P.lo && x <= P.hi && within(P, x, y)) }
    const crest = x => own >= 0 ? field.layers[own].crestAt(x) : Math.min(field.layers[2].crestAt(x), field.layers[3].crestAt(x))
    let best = null, most = -1e9
    // from the likeliest place outwards: most of the others are then ruled out at once
    const xs = [], mid = near === null ? W * 0.5 : near; for (let x = W * 0.16; x < W * 0.86; x += 8) xs.push(x)
    xs.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))
    for (const x of xs) for (let r = 370; r >= 150; r -= 20) {
        const R = r * k, top = Math.min(r, 340) - (near === null ? 0.12 * Math.abs(x - W * 0.5) / k : 1.5 * Math.abs(x - near) / k); if (top <= most) continue
        let low = 0, high = 1e9
        for (let i = -12; i <= 12 && top - 0.9 * (low - high) / k > most; i++) { const y = crest(x + i / 12 * R * 1.12); low = Math.max(low, y); high = Math.min(high, y) }
        const score = top - 0.9 * (low - high) / k; if (score <= most) continue
        for (const down of [9, 20, 34]) {
            const y = low + down * k, f = face(x, y + 0.06 * R); let one = f >= 0 && f < 900 && (own < 0 || Math.floor(f / 100) === own)
            for (let i = 0; one && i <= 16; i++) { const a = i / 16 * 6.2832; one = face(x + Math.cos(a) * R * 1.12, y + 0.07 * R + Math.sin(a) * 0.12 * R) === f }
            if (one) { best = { x: x, y: y, r: r }; most = score; break }
        }
    }
    return best
}

// the slip face of a dune in a chain: a sickle hung from the brink. Its knife edge swings down and back towards the
// viewer, its foot curls round to meet it in a horn, so the face always closes on the sand
function paintSlip(ctx, W, H, L, d, st, litC, shadeC, s) {
    if (d.x1 < -20 || d.left > W + 20) return
    const end = d.x1, b = d.brinkX, h = d.h, top = L.crestAt(b)
    const w = st.map ? 0 : Math.max(0, Math.min(1, 0.5 + (st.lightX - b) / (W * 0.24)))      // 1 = the sun looks into the face
    const [[c1, c2, horn], [c3, c4]] = slipFoot(L, d)
    ctx.fillStyle = duneRgba(duneMix(shadeC, litC, w))
    ctx.beginPath(); ctx.moveTo(b, top); tracePolyDir(ctx, L, b, end)
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], horn[0], horn[1])
    ctx.bezierCurveTo(c3[0], c3[1], c4[0], c4[1], b, top)
    ctx.closePath(); ctx.fill()
    if (st.rimK > 0.05 && L.t > 0.2) {      // rim of light along the brink, nearer dunes only
        ctx.strokeStyle = duneRgba(st.rim, 0.6 * st.rimK); ctx.lineWidth = (0.8 + 1.6 * L.t) * s; ctx.lineCap = "round"
        const a = b - h * 1.6
        ctx.beginPath(); ctx.moveTo(a, L.crestAt(a)); tracePolyDir(ctx, L, a, b); ctx.stroke()
    }
}

// one transverse dune: the knife edge runs from the brink diagonally down; the face away from the light is shaded
function paintDune(ctx, W, H, L, d, st, litC, shadeC, s) {
    if (d.x1 < -20 || d.x0 > W + 20) return
    const sunOnLee = (st.lightX - d.brinkX) * d.lee > 0
    const deep = d.base + H * 0.25
    const ridgeFootX = d.brinkX + d.lee * d.h * 3.4
    ctx.beginPath()
    ctx.moveTo(d.brinkX, L.crestAt(d.brinkX))
    if (!sunOnLee) {           // light on the windward back: the slip-face side is in shadow
        ctx.fillStyle = duneRgba(shadeC)
        const end = d.lee > 0 ? d.x1 : d.x0
        tracePolyDir(ctx, L, d.brinkX, end)
        // a face cut short by its neighbour ends in a valley line that runs towards the viewer, never straight down
        const cut = !L.front && Math.abs(end - (d.lee > 0 ? d.left + d.len : d.left)) > 6
        ctx.lineTo(end + d.lee * (cut ? -0.45 * Math.abs(end - d.brinkX) : d.h * 0.4), deep)
    } else {                   // light from the lee side: the long windward back is in softer shade
        ctx.fillStyle = duneRgba(st.map ? shadeC : duneMix(litC, shadeC, 0.6))
        const end = d.lee > 0 ? d.x0 : d.x1
        tracePolyDir(ctx, L, d.brinkX, end)
        ctx.lineTo(end + (d.brinkX - end) * 0.25, deep)
    }
    ctx.lineTo(ridgeFootX, deep)
    // the knife edge bows as it runs down the face (crests are curved in plan)
    ctx.quadraticCurveTo(d.brinkX + d.lee * d.h * 0.5, d.brinkY + (deep - d.brinkY) * 0.45, d.brinkX, L.crestAt(d.brinkX))
    ctx.closePath(); ctx.fill()
    if (st.rimK > 0.05 && L.t > 0.2) {      // rim of light along the brink, nearer dunes only
        ctx.strokeStyle = duneRgba(st.rim, 0.6 * st.rimK); ctx.lineWidth = (0.8 + 1.6 * L.t) * s; ctx.lineCap = "round"
        const a = d.brinkX - d.lee * d.h * 1.6
        ctx.beginPath(); ctx.moveTo(a, L.crestAt(a)); tracePolyDir(ctx, L, a, d.brinkX); ctx.stroke()
    }
}

function frontFace(ctx, W, H, L, shadedSide) {
    // path of the face on one side of the knife-edge ridge ("right" or "left")
    const [sx, sy] = L.summit
    ctx.beginPath(); ctx.moveTo(sx, sy)
    if (shadedSide === "right") { tracePolyDir(ctx, L, sx, W); ctx.lineTo(W, H) }
    else { tracePolyDir(ctx, L, sx, 0); ctx.lineTo(0, H) }
    for (let k = L.ridge.length - 1; k >= 0; k--) ctx.lineTo(L.ridge[k][0], L.ridge[k][1])
    ctx.closePath()
}

function paintFront(ctx, W, H, L, st, litC, shadeC, s, o) {
    const [sx, sy] = L.summit
    const leftLit = st.lightX < sx
    const darkSide = leftLit ? "right" : "left"
    ctx.fillStyle = duneRgba(shadeC); frontFace(ctx, W, H, L, darkSide); ctx.fill()
    if (st.map) { paintDune(ctx, W, H, L, L.horn, st, litC, shadeC, s); return }
    // bounce light: the shaded face lightens a little towards its foot
    const bg = ctx.createLinearGradient(0, sy, 0, H)
    bg.addColorStop(0, duneRgba(litC, 0)); bg.addColorStop(1, duneRgba(litC, 0.12))
    ctx.fillStyle = bg; frontFace(ctx, W, H, L, darkSide); ctx.fill()
    // the knife edge and the lit crest catch the light
    ctx.strokeStyle = duneRgba(st.rim, Math.max(0.15, 0.7 * st.rimK)); ctx.lineWidth = 1.6 * s; ctx.lineCap = "round"
    ctx.beginPath(); ctx.moveTo(L.ridge[0][0], L.ridge[0][1])
    for (const p of L.ridge) ctx.lineTo(p[0], p[1])
    ctx.stroke()
    ctx.lineWidth = 2.2 * s
    const a = leftLit ? W * 0.3 : W
    ctx.beginPath(); ctx.moveTo(a, L.crestAt(a)); tracePolyDir(ctx, L, a, sx); ctx.stroke()
    paintDune(ctx, W, H, L, L.horn, st, litC, shadeC, s)
}

