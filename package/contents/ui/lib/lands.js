.pragma library
.import "caravans.js" as Tales
// The landscapes, one for each virtual desktop (scenery in the settings): what stands among the chains of dunes. It is painted with them, on the same canvas:
//   paintLand(ctx, W, H, field, land, o, i)   once chain i is done, before the nearer ones cover its foot
//   o = Show.light() + { lit, shade, hz, sky: [top, middle, horizon] }

const LANDS = ["desert", "pyramids", "nile", "west_bank", "temples", "star_gate", "lost_city", "rose_city", "two_suns", "ship_graveyard"]
function lands() { return LANDS }
// "desert, nile" and the number of the desktop, from 0: past the end they start again
function landOf(list, n) { const L = String(list).toLowerCase().split(/[\s,]+/).filter(s => LANDS.includes(s)); return L.length ? L[Math.max(0, n) % L.length] : LANDS[0] }

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), rgb = (c, a) => "rgba(" + c.join() + "," + (a === undefined ? 1 : a) + ")"
// stone far away: [lit, shaded, deep, where the light comes from: 1 = the right]. As stones() in caravans.js, with the haze between
function rock(o, x, haze, c) { const t = mix(Tales.tint(o, c || [226, 186, 138]), o.lit, 0.42), s = mix(mix(t, o.shade, 0.6), o.dark, 0.12); return [mix(t, o.hz, haze), mix(s, o.hz, haze), mix(mix(s, o.dark, 0.5), o.hz, haze), o.lightX > x ? 1 : -1] }
const dark = o => Math.max(0, Math.min(1, (o.dim - 0.3) / 0.25))      // how much a lamp shows
function lamp(ctx, x, y, r, k) { if (k < 0.05) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb([255, 196, 110], 0.75 * k)); g.addColorStop(0.25, rgb([255, 150, 66], 0.3 * k)); g.addColorStop(1, rgb([255, 130, 50], 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r) }
function low(L, a, b) { let y = 0; for (let i = 0; i <= 12; i++) y = Math.max(y, L.crestAt(a + (b - a) * i / 12)); return y }      // the lowest ground between a and b

// where the main thing of a landscape stands: x and y of its foot, and its unit. What happens there goes by the same numbers (lib/doings.js)
const SPOTS = { pyramids: [0.795, 0, 1], temples: [0.61, 330, 1.08], star_gate: [0.62, 230, 1.12], lost_city: [0.62, 330, 1], rose_city: [0.635, 200, 1.1], two_suns: [0.6, 60, 1.25], ship_graveyard: [0.67, 320, 1] }
function spotOf(land, W, H, field) { const [f, r, z] = SPOTS[land], s = H / 1080, x = W * f; return { x: x, y: r ? low(field.layers[2], x - r * s, x + r * s) : H * 0.628, k: s * z } }
// those of the first n desktops, each once; n unknown: all of them
function inUse(list, n) { const L = String(list).split(",").length; return [...new Set(Array.from({ length: Math.min(L, n || L) }, (_, i) => landOf(list, i)))] }
function hasRiver(land) { return land === "nile" || land === "west_bank" }

function paintLand(ctx, W, H, field, land, o, i) {
    const s = H / 1080, L = field.layers
    if (land === "pyramids") {
        if (i === 0) {
            const y = H * 0.628, P = (x, h, cap) => paintPyramid(ctx, W * x, y, H * h, cap, o)
            P(0.795, 0.172); P(0.685, 0.166, true); P(0.592, 0.092); for (const [x, h] of [[0.548, 0.036], [0.526, 0.033], [0.505, 0.035]]) P(x, h)
        }
        if (i === 1) paintSphinx(ctx, W * 0.3, low(L[2], W * 0.3 - 150 * s, W * 0.3 + 170 * s), s * 1.02, o)
    }
    if (land === "temples") {
        if (i === 0) paintColonnade(ctx, W * 0.2, H * 0.625, s * 0.62, 9, o, 0.5)
        if (i === 1) { const { x, y, k } = spotOf(land, W, H, field); paintColonnade(ctx, x + 200 * s, y, s * 1.02, 8, o, 0.28); paintPylon(ctx, x, y, k, o) }
    }
    const at = SPOTS[land] && i === 1 ? spotOf(land, W, H, field) : null
    if (land === "star_gate") { if (i === 0) { paintPyramid(ctx, W * 0.25, H * 0.63, H * 0.2, false, Object.assign({}, o, { hz: o.hz, lit: mix(o.lit, o.hz, 0.4) })); mesas(ctx, W, H, o, [[0.78, 1.04, 0.05]], 0.55) } if (at) paintGate(ctx, at.x, at.y, at.k, o) }
    if (land === "lost_city") { if (i === 0) mesas(ctx, W, H, o, [[-0.03, 0.2, 0.085], [0.3, 0.46, 0.04], [0.82, 1.04, 0.1]], 0.45); if (at) paintLostCity(ctx, at.x, at.y, at.k, o) }
    if (land === "rose_city") { if (i === 0) mesas(ctx, W, H, o, [[-0.04, 0.24, 0.13], [0.24, 0.36, 0.05]], 0.36, ROSE); if (at) paintRoseCity(ctx, W, H, at.x, at.y, at.k, o) }
    if (land === "two_suns") { if (i === 0) mesas(ctx, W, H, o, [[0.05, 0.13, 0.05], [0.4, 0.5, 0.04], [0.86, 1.02, 0.075]], 0.5); if (at) { paintHomestead(ctx, at.x, at.y, at.k, o); paintDragon(ctx, W * 0.2, low(L[2], W * 0.2 - 190 * s, W * 0.2 + 190 * s), s * 1.05, o) } }
    if (land === "ship_graveyard") { if (i === 0) { paintWreck(ctx, W * 0.36, H * 0.622, s * 0.42, o, 0.46, -0.05); paintLighthouse(ctx, W * 0.13, H * 0.622, s * 0.9, o) } if (at) paintWreck(ctx, at.x, at.y, at.k, o, 0.14, 0.07); if (i === 3) { const x = W * 0.3; paintKeel(ctx, x, Math.min(L[2].crestAt(x), L[3].crestAt(x)), s * 0.8, o) } }
    if (land === "west_bank") { if (i === 1) paintRiver(ctx, W, H, s, field, o, true); if (i === 2) paintBank(ctx, W, H, s, L[2], o); if (i === 3) for (const [x, n, z] of [[0.055, 0.7, 0.9], [0.075, 0.1, 0.7], [0.83, 0.2, 1.05], [0.85, 0.9, 0.8]]) palm(ctx, W * x, Math.min(L[2].crestAt(W * x), L[3].crestAt(W * x)) + 3 * s, s * 0.52 * z, n, o, 0.04) }
    if (land === "nile") {
        if (i === 1) paintRiver(ctx, W, H, s, field, o)
        if (i === 2) paintBank(ctx, W, H, s, L[2], o)
        if (i === 3) for (const [x, n, z] of [[0.1, 0.9, 1], [0.118, 0.2, 0.8], [0.145, 0.6, 0.62], [0.385, 0.4, 0.85], [0.402, 0.95, 1.05], [0.9, 0.3, 1.05], [0.925, 0.8, 0.9], [0.955, 0.1, 0.7]]) palm(ctx, W * x, Math.min(L[2].crestAt(W * x), L[3].crestAt(W * x)) + 3 * s, s * 0.52 * z, n, o, 0.04)
    }
}

function paintPyramid(ctx, x, y, h, cap, o) {
    const w = h * 1.57, far = 0.34, [A, B, D, sun] = rock(o, x, far), top = [x, y - h], foot = x - sun * w * 0.14, side = (d, f) => [x + d * w / 2 * f, y - h + h * f], mid = f => [x + (foot - x) * f, y - h + h * f * 1.02]
    const face = (d, col) => { ctx.fillStyle = rgb(col); ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(...side(d, 1)); ctx.lineTo(...mid(1)); ctx.closePath(); ctx.fill() }
    face(sun, A); face(-sun, B)
    const n = Math.max(6, Math.round(h / 7)); ctx.lineWidth = Math.max(0.6, h * 0.006)
    for (const d of [sun, -sun]) { ctx.strokeStyle = rgb(d === sun ? B : D, 0.3); ctx.beginPath(); for (let i = cap ? Math.ceil(n * 0.27) : 1; i < n; i++) { const f = (i + 0.35 * Math.sin(i * 7)) / n; ctx.moveTo(...side(d, f)); ctx.lineTo(...mid(f)) } ctx.stroke() }      // the courses
    // here and there a stone is gone from the edges
    ctx.fillStyle = rgb(o.hz, 0.5); ctx.fillStyle = rgb(D, 0.45); for (let i = 0; i < 9; i++) { const f = 0.3 + 0.62 * Math.abs(Math.sin(i * 5.3 + h)), g = Math.abs(Math.sin(i * 9.1)), a = side(i % 2 ? 1 : -1, f), b = mid(f); ctx.fillRect(a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, h * 0.035, h * 0.012) }
    if (!cap) return
    for (const d of [sun, -sun]) {      // what is left of the smooth white skin
        ctx.fillStyle = rgb(d === sun ? mix(A, o.rim, 0.45) : mix(B, A, 0.4)); ctx.beginPath(); ctx.moveTo(top[0], top[1] - h * 0.004)
        const e = side(d, 0.27), m = mid(0.25); ctx.lineTo(e[0] + d * h * 0.008, e[1]); for (let i = 1; i < 8; i++) ctx.lineTo(e[0] + (m[0] - e[0]) * i / 8, e[1] + (m[1] - e[1]) * i / 8 + (i % 2 ? -1 : 1) * h * 0.011); ctx.lineTo(m[0], m[1]); ctx.closePath(); ctx.fill()
    }
}
// lying down, looking left: away from the three of them
function paintSphinx(ctx, x, y, k, o) {
    const [A, B, D, sun] = rock(o, x, 0.16), P = (u, v) => [x - u * k, y + 6 * k - v * k], fill = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, front = sun < 0, line = (p, w, c) => Tales.stroke(ctx, P, p, w * k, c), M = mix(A, B, 0.5)
    fill(M, [[-128, -12], [-132, 26, -120, 58, -88, 62], [-50, 64, 0, 58, 34, 66], [60, 72, 72, 50, 78, 22], [150, 20], [160, 18, 160, 2, 154, -12]])                 // body and paws
    fill(A, [[-128, 30], [-122, 56, -108, 62, -88, 62], [-50, 64, 0, 58, 34, 66], [30, 54, -20, 48, -60, 52], [-90, 54, -112, 50, -128, 30]])                          // the back, in the light
    fill(B, [[-60, -12], [-46, 34, -80, 48, -100, 30], [-112, 18, -112, 0, -110, -12]]); fill(M, [[-66, -12], [-54, 28, -80, 42, -98, 26], [-110, 14, -112, 0, -110, -12]])      // the haunch
    fill(front ? A : B, [[36, 60], [66, 62, 74, 44, 80, 24], [80, -12], [44, -12], [50, 20, 46, 40, 36, 60]]); line([[84, 9], [152, 8]], 2.2, D); for (const v of [40, 28]) line([[-44, v], [24, v - 3]], 1.6, B)
    fill(B, [[14, 68], [20, 104, 32, 128, 52, 130], [74, 131, 82, 118, 80, 104], [64, 96, 60, 80, 62, 56], [48, 52, 26, 54, 14, 68]])                                    // the cloth on its head
    fill(M, [[14, 68], [20, 104, 32, 128, 52, 130], [58, 130], [44, 112, 40, 84, 40, 56], [30, 57, 20, 60, 14, 68]]); for (const f of [0, 1, 2, 3]) line([[17 + f * 1.8, 74 + f * 12], [41, 70 + f * 13]], 2, D)
    fill(front ? A : B, [[58, 118], [70, 122, 82, 120, 83, 110], [84, 104, 85, 100, 84, 97], [87, 94], [84, 91], [85, 86, 84, 80, 78, 78], [66, 78, 58, 88, 58, 118]]); fill(D, [[70, 107], [75, 110, 80, 108, 81, 105], [77, 103, 73, 104, 70, 107]]); line([[76, 87], [84, 87.5]], 1.8, D)      // the nose has been missing for a long time
}
function paintColonnade(ctx, x, y, k, n, o, haze) {
    const c = rock(o, x, haze), [A, B, D] = c, P = (u, v) => [x + u * k, y - v * k], box = (col, a, b, v, h) => { ctx.fillStyle = rgb(col); const p = P(a, v + h); ctx.fillRect(p[0], p[1], (b - a) * k, h * k) }, w = 52, end = (n - 1) * w
    box(D, -4, end + 4, -20, 150); for (let i = 0; i < n; i++) Tales.paintColumn(ctx, P, k, i * w, 104, true, c, 11)
    box(A, -24, end + 24, 134, 20); box(B, -24, end + 24, 134, 5); box(A, -30, end + 30, 154, 9); box(D, -30, end + 30, 153, 2)
    lamp(ctx, ...P(end / 2, 50), 150 * k, 0.5 * dark(o))
}
function paintPylon(ctx, x, y, k, o) {
    const c = rock(o, x, 0.18), [A, B, D, sun] = c, P = (u, v) => [x + u * k, y - v * k], fill = (col, p) => { ctx.fillStyle = rgb(col); Tales.lifePath(ctx, P, p) }, line = (p, w, col) => Tales.stroke(ctx, P, p, w * k, col), M = mix(A, B, 0.4), K = dark(o)
    const paint = [[178, 62, 40], [54, 96, 112], [214, 160, 64]].map(q => mix(mix(Tales.tint(o, q), A, 0.3), o.hz, 0.18))
    fill(D, [[-40, -20], [-40, 128], [40, 128], [40, -20]]); fill(mix(D, o.dark, 0.5), [[-22, -20], [-22, 96], [22, 96], [22, -20]])                // the way in
    for (const d of [-1, 1]) {
        const far = d === sun ? A : M; fill(far, [[d * 30, -20], [d * 38, 204], [d * 158, 204], [d * 178, -20]])                             // a tower
        fill(B, [[d * 158, 204], [d * 178, -20], [d * (d === sun ? 172 : 156), -20], [d * (d === sun ? 153 : 142), 204]])
        fill(A, [[d * 34, 204], [d * 30, 216, d * 28, 222, d * 25, 226], [d * 171, 226], [d * 168, 222, d * 162, 214, d * 162, 204]]); fill(D, [[d * 36, 201], [d * 36, 205], [d * 160, 205], [d * 160, 201]])
        for (let i = 0; i < 12; i++) fill(paint[i % 3], [[d * (37 + i * 10.4), 209], [d * (35.5 + i * 10.6), 221], [d * (41 + i * 10.7), 221], [d * (42 + i * 10.4), 209]])                                   // painted leaves
        // a king as tall as the wall, cut in the stone, and those who bow to him
        const q = (u, v) => [d * (92 + u), v], cut = mix(far, D, 0.55); line([q(-10, 40), q(-4, 78), q(0, 104)], 7, cut); line([q(14, 40), q(6, 72), q(0, 100)], 7, cut); line([q(0, 100), q(0, 134)], 13, cut); line([q(-2, 132), q(-22, 118), q(-30, 134)], 4.5, cut); line([q(2, 132), q(20, 146), q(26, 166)], 4.5, cut); Tales.disc(ctx, P, ...q(-1, 149), 6.5 * k, cut); line([q(1, 154), q(6, 174)], 7, cut); line([q(30, 176), q(20, 150)], 3, cut)
        for (const u of [-44, 48]) { line([q(u, 40), q(u * 0.96, 62)], 6, cut); Tales.disc(ctx, P, ...q(u * 0.94, 70), 4 * k, cut) } line([q(-46, 34), q(58, 34)], 2.5, cut); line([q(-44, 184), q(54, 184)], 2.5, cut)
        for (const u of [56, 134]) { line([[d * u, -10], [d * u, 262]], 3.6, D); Tales.flag(ctx, P, Object.assign({}, o, { t: 1 }), d * u, 260, 30, 12, mix(Tales.tint(o, [206, 62, 34]), o.hz, 0.06), true) }
        paintObelisk(ctx, P, k, d * 224, 196, c, o)
    }
    fill(A, [[-36, 126], [-36, 142], [36, 142], [36, 126]]); fill(M, [[-40, 142], [-44, 156], [44, 156], [40, 142]]); Tales.disc(ctx, P, 0, 149, 5.5 * k, paint[0]); line([[-7, 149], [-30, 151]], 4, paint[1]); line([[7, 149], [30, 151]], 4, paint[1])      // the winged sun over the gate
    for (const d of [-1, 1]) { line([[d * 46, -10], [d * 46, 22]], 3, D); fill(D, [[d * 39, 22], [d * 41, 28], [d * 51, 28], [d * 53, 22]]); if (K > 0.05) { fill([255, 206, 120], [[d * 46 - 5, 28], [d * 46 - 4, 36, d * 46 + 1, 36, d * 46 + 1, 44], [d * 46 + 7, 36, d * 46 + 5, 30, d * 46 + 5, 28]]); lamp(ctx, ...P(d * 46, 34), 130 * k, K) } }
}
function paintObelisk(ctx, P, k, u, h, [A, B, D, sun], o) {
    const fill = (col, p) => { ctx.fillStyle = rgb(col); Tales.lifePath(ctx, P, p) }; fill(B, [[u - 20, -20], [u - 20, 12], [u + 20, 12], [u + 20, -20]])
    fill(A, [[u - 12, 12], [u - 8, h], [u + 8, h], [u + 12, 12]]); fill(B, [[u - sun * 12, 12], [u - sun * 8, h], [u + sun * 1, h], [u + sun * 2, 12]]); fill(mix(A, o.rim, 0.6), [[u - 8, h], [u, h + 17], [u + 8, h]]); fill(mix(B, o.rim, 0.25), [[u - sun * 8, h], [u, h + 17], [u + sun, h]])      // the gilded point
    for (let v = 26; v < h - 12; v += 13) Tales.stroke(ctx, P, [[u + sun * 5 - 2, v], [u + sun * 5 + 2, v + (v % 2 ? 5 : 1)]], 1.7 * k, D)
}
function palm(ctx, x, y, k, seed, o, haze) { const c = q => mix(Tales.tint(o, q), o.hz, haze), O = Object.assign({}, o, { t: 1, k: k }); Tales.paintPalm(ctx, (u, v) => [x + u * k, y - v * k], k, O, 1, 0, c([86, 98, 52]), c([104, 72, 48]), seed) }

// ---- the river ----
function banks(H) { return [H * 0.634, H * 0.8] }      // its far shore, and well under the near one
function paintRiver(ctx, W, H, s, field, o, west) {
    const [a, b] = banks(H), h = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }, green = f => mix(mix(Tales.tint(o, [104, 122, 62]), o.lit, 0.16), o.hz, f), N = dark(o)
    // the far shore: fields, a village, a wood of palms
    ctx.fillStyle = rgb(green(0.34)); ctx.beginPath(); ctx.moveTo(0, a + 2); for (let x = 0; x <= W + 12; x += 12) ctx.lineTo(x, a - H * (0.006 + 0.005 * Math.abs(Math.sin(x / W * 23)) + 0.003 * Math.sin(x / W * 71))); ctx.lineTo(W, a + 2); ctx.closePath(); ctx.fill()
    if (west) paintWestShore(ctx, W, H, s, o, a)
    else {
        for (let i = 0; i < 15; i++) {      // houses of mud, one white dome among them
            const x = W * (0.655 + 0.0125 * i + 0.006 * h(i)), w = s * (20 + 14 * h(i + 40)), t = s * (13 + 17 * h(i + 80)), [A, B, D, sun] = rock(o, x, 0.26, i % 4 === 1 ? [244, 232, 210] : [206, 158, 112]), y = a - H * 0.002
            ctx.fillStyle = rgb(A); ctx.fillRect(x, y - t, w, t); ctx.fillStyle = rgb(B); ctx.fillRect(sun > 0 ? x : x + w * 0.62, y - t, w * 0.38, t); if (i === 7) { ctx.fillStyle = rgb(A); ctx.beginPath(); ctx.arc(x + w / 2, y - t, w * 0.42, Math.PI, 2 * Math.PI); ctx.fill() }
            ctx.fillStyle = N > 0.05 && h(i + 9) < 0.7 ? rgb(mix(D, [255, 196, 104], N)) : rgb(D); ctx.fillRect(x + w * 0.5 * h(i + 3) + w * 0.12, y - t * 0.68, 3.4 * s, 4.6 * s); if (N > 0.05 && h(i + 9) < 0.7) lamp(ctx, x + w * 0.4, y - t * 0.6, 26 * s, 0.4 * N)
        }
        for (let i = 0; i < 26; i++) { const x = W * (i < 9 ? 0.03 + 0.021 * i + 0.012 * h(i + 7) : i < 16 ? 0.42 + 0.02 * (i - 9) + 0.01 * h(i + 7) : 0.63 + 0.0225 * (i - 16) + 0.012 * h(i + 7)); palm(ctx, x, a, s * (0.17 + 0.07 * h(i + 21)), h(i + 5), o, 0.3) }
    }
    // the water: the sky in it, a little deeper and greener
    const deep = Tales.tint(o, [62, 104, 104]), g = ctx.createLinearGradient(0, a, 0, a + H * 0.09); g.addColorStop(0, rgb(mix(o.sky[2], deep, 0.26))); g.addColorStop(0.45, rgb(mix(o.sky[1], deep, 0.42))); g.addColorStop(1, rgb(mix(o.sky[0], deep, 0.55)))
    ctx.fillStyle = g; ctx.fillRect(0, a, W, b - a)
    ctx.fillStyle = rgb(mix(green(0.3), o.dark, 0.35), 0.4); for (let i = 0; i < 260; i++) { const v = h(i + 300), y = a + v * v * H * 0.018; ctx.fillRect(W * h(i + 600) - 20 * s, y, s * (18 + 60 * h(i + 900)), 1.5 * s) }      // the shore, mirrored
    for (let i = 0; i < 230; i++) { const v = h(i + 1300), y = a + (0.006 + 0.1 * v) * H; ctx.fillStyle = rgb(h(i) < 0.5 ? o.sky[2] : mix(o.sky[0], o.dark, 0.3), 0.2); ctx.fillRect(W * h(i + 1600), y, s * (20 + 90 * h(i + 1900)) * (0.4 + v), s * (0.9 + 1.5 * v)) }      // ripples
    if (o.rimK > 0.03 || o.dim < 0.3) for (let i = 0; i < 190; i++) { const v = h(i + 2300), y = a + v * H * 0.1, w = s * (10 + 34 * h(i + 2600)) * (0.5 + v), x = o.lightX + (h(i + 2900) + h(i + 3100) - 1) * W * (0.03 + 0.05 * v); ctx.fillStyle = rgb(mix(o.rim, [255, 250, 232], 0.45), 0.16 + 0.5 * h(i + 3300) * Math.max(0.35, o.rimK)); ctx.fillRect(x - w / 2, y, w, s * (1 + 1.4 * v)) }      // and the path of the light
}
function paintBank(ctx, W, H, s, L, o) {      // what the water leaves behind: grass and reeds along the near shore
    const h = n => { const x = Math.sin(n * 91.7) * 43758.5453; return x - Math.floor(x) }, g = Tales.tint(o, [98, 114, 56]), c = mix(g, o.lit, 0.14), O = Object.assign({}, o, { t: 1 })
    ctx.fillStyle = rgb(mix(c, o.dark, 0.1)); ctx.beginPath(); ctx.moveTo(0, L.crestAt(0)); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, L.crestAt(x) - 1); for (let x = W; x >= 0; x -= 8) ctx.lineTo(x, L.crestAt(x) + H * (0.007 + 0.005 * Math.sin(x / W * 31) + 0.003 * Math.sin(x / W * 83))); ctx.closePath(); ctx.fill()
    for (let i = 0; i < 46; i++) { const x = W * (Math.floor(i / 6) * 0.127 + 0.02 + 0.055 * h(i)); if (x < W) Tales.paintTuft(ctx, x, L.crestAt(x) + 3 * s, s * 0.5, 34 + 36 * h(i + 50), 7, O, i % 3 ? c : mix(c, o.lit, 0.3), h(i + 90)) }
}
// a felucca, sailing right; (x, y): the middle of it on the water
function paintFelucca(ctx, x, y, k, o, seed, hail) {
    const P = (u, v) => [x + u * k, y - v * k], fill = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, c = q => mix(Tales.tint(o, q), o.hz, 0.12), hull = c([92, 58, 40]), sail = mix(c([244, 232, 206]), o.lit, 0.2), sh = mix(sail, o.shade, 0.4)
    ctx.globalAlpha = 0.22; fill(sail, [[-34, -3], [30, -3], [22, -34], [-6, -60]]); fill(hull, [[-50, 0], [50, 0], [34, -11], [-38, -11]]); ctx.globalAlpha = 1      // in the water
    fill(sail, [[10, 14], [-4, 40, -18, 92, -20, 124], [4, 106, 36, 60, 46, 20], [30, 14, 20, 13, 10, 14]]); fill(sh, [[10, 14], [-4, 40, -18, 92, -20, 124], [-8, 90, 6, 50, 20, 13]])
    Tales.stroke(ctx, P, [[-22, 128], [48, 18]], 2.2 * k, hull); Tales.stroke(ctx, P, [[6, 6], [2, 88]], 2.6 * k, hull)
    fill(hull, [[-52, 13], [-44, -2, -30, -4, 0, -4], [32, -4, 46, 2, 58, 18], [40, 9, -30, 7, -52, 13]]); fill(c([190, 72, 42]), [[-51, 12.5], [-30, 7, 40, 9, 57, 17.5], [40, 6, -30, 4, -49, 9.5]])
    for (const [u, r] of seed ? [[-34, 1]] : [[-36, 1], [-18, 0.85]]) { fill(c([232, 222, 200]), [[u - 6, 6], [u - 6, 18 * r, u - 3, 24 * r, u, 24 * r], [u + 4, 24 * r, u + 7, 16 * r, u + 7, 6]]); Tales.disc(ctx, P, u + 0.5, 28 * r, 4 * k, c([96, 62, 44])); if (hail) Tales.stroke(ctx, P, [[u + 2, 20 * r], [u + 9, 28 * r], [u + 9 + 4 * hail, 39 * r]], 3 * k, c([232, 222, 200])) }
    Tales.stroke(ctx, P, [[-34, 16], [-50, 15], [-55, -3]], 2 * k, hull); const N = dark(o); if (N > 0.05) { Tales.disc(ctx, P, 52, 23, 2.4 * k, [255, 214, 130]); lamp(ctx, ...P(52, 23), 46 * k, N) }
}

// ---- the other shore: the mountain of the dead ----
const noise = (x, k) => { const f = n => { const q = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q) }, i = Math.floor(x), u = x - i; return f(i) + (f(i + 1) - f(i)) * u * u * (3 - 2 * u) }
// a wall of rock between x0 and x1, h high: flat faces, some in the light and some not
function cliff(ctx, x0, x1, y, h, o, haze, tone, seed, steep) {
    const [A, B] = rock(o, (x0 + x1) / 2, haze, tone), n = Math.max(6, Math.round((x1 - x0) / (h * 0.16))), top = [], M = mix(A, B, 0.45)
    for (let i = 0; i <= n; i++) { const f = i / n, edge = Math.min(1, Math.min(f, 1 - f) * (steep || 5)); top.push([x0 + (x1 - x0) * f, y - h * Math.pow(edge, 0.6) * (0.72 + 0.28 * noise(f * n * 0.55, seed)) ]) }
    ctx.fillStyle = rgb(M); ctx.beginPath(); ctx.moveTo(x0, y + h * 0.3); for (const p of top) ctx.lineTo(p[0], p[1]); ctx.lineTo(x1, y + h * 0.3); ctx.closePath(); ctx.fill()
    for (let i = 0; i < n; i++) { const lean = (noise(i * 1.7, seed + 3) - 0.5) * h * 0.1, q = noise(i * 2.3, seed + 5); ctx.fillStyle = rgb(q < 0.5 ? mix(M, B, 0.9 * (0.5 - q)) : mix(M, A, 1.1 * (q - 0.5))); ctx.beginPath(); ctx.moveTo(top[i][0], top[i][1]); ctx.lineTo(top[i + 1][0] + 0.6, top[i + 1][1]); ctx.lineTo(top[i + 1][0] + lean + 0.6, y + h * 0.3); ctx.lineTo(top[i][0] + lean, y + h * 0.3); ctx.closePath(); ctx.fill() }
    ctx.strokeStyle = rgb(B, 0.45); ctx.lineWidth = Math.max(0.7, h * 0.008); const beds = [0.22, 0.4, 0.63]; for (const f of beds) {      // a const between the two: see tests/jit.py
        ctx.beginPath(); top.forEach((p, i) => { const q = y + (p[1] - y) * (1 - f) - h * 0.03 * noise(i * 0.8, seed + 9); if (i) ctx.lineTo(p[0], q); else ctx.moveTo(p[0], q) }); ctx.stroke() }      // the layers it was laid down in
    ctx.fillStyle = rgb(A, 0.8); ctx.beginPath(); ctx.moveTo(x0, y + h * 0.3); for (let i = 0; i <= n * 2; i++) ctx.lineTo(x0 + (x1 - x0) * i / n / 2, y - h * (0.05 + 0.13 * noise(i * 0.9, seed + 11)) * Math.min(1, Math.min(i, 2 * n - i) / 2)); ctx.lineTo(x1, y + h * 0.3); ctx.closePath(); ctx.fill()      // what has fallen
}
function mesas(ctx, W, H, o, L, haze, tone) { L.forEach(([a, b, h], i) => cliff(ctx, W * a, W * b, H * 0.63, H * h, o, haze, tone, i * 7 + 2, 9)) }
const TOMBS = [0.2, 0.245, 0.3, 0.345, 0.76]      // the third is not as quiet as the others
function tombAt(W, H) { return { x: W * TOMBS[2], y: banks(H)[0] - H * 0.004, k: H / 1080 * 0.62 } }
function paintWestShore(ctx, W, H, s, o, a) {
    const N = dark(o), y = a - H * 0.004; cliff(ctx, W * -0.05, W * 0.42, y, H * 0.1, o, 0.36, null, 4, 7); cliff(ctx, W * 0.36, W * 0.88, y, H * 0.2, o, 0.38, null, 21, 2.4); cliff(ctx, W * 0.8, W * 1.05, y, H * 0.085, o, 0.36, null, 33, 7)
    const T = rock(o, W * 0.6, 0.2), [A, B, D] = T, x = W * 0.6, box = (c, u0, u1, v0, v1) => { ctx.fillStyle = rgb(c); ctx.fillRect(x + u0 * s, y - v1 * s, (u1 - u0) * s, (v1 - v0) * s) }
    for (const [w, v] of [[230, 0], [185, 30], [128, 60]]) { box(A, -w, w, v, v + 30); box(B, -w, w, v + 3, v + 22); for (let u = -w + 5; u < w - 6; u += 14) box(A, u, u + 6, v, v + 23); box(A, -w - 3, w + 3, v + 23, v + 30); box(D, -w, w, v + 21.5, v + 23) }      // three terraces against the rock
    box(D, -9, 9, 60, 80); ctx.fillStyle = rgb(mix(A, o.rim, 0.25)); for (const [v, w0, w1] of [[0, 26, 20], [30, 19, 14]]) { ctx.beginPath(); ctx.moveTo(x - w0 * s, y - v * s + 2 * s); ctx.lineTo(x - w1 * s, y - (v + 30) * s); ctx.lineTo(x + w1 * s, y - (v + 30) * s); ctx.lineTo(x + w0 * s, y - v * s + 2 * s); ctx.closePath(); ctx.fill() }
    if (N > 0.05) for (const d of [-22, 22]) lamp(ctx, x + d * s, y - 40 * s, 60 * s, 0.7 * N)
    for (const f of TOMBS) paintTomb(ctx, W * f, y, s * 0.62, o, 0)
    for (const d of [-26, 26]) {      // two kings, sitting here since before anyone can remember
        const u = W * 0.475 + d * s, [a1, b1, d1, sn] = rock(o, u, 0.2), P = (p, q) => [u + p * s * 0.62, y - q * s * 0.62], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }
        f(b1, [[-26, -4], [-26, 12], [26, 12], [26, -4]]); f(a1, [[-18, 10], [-19, 44], [-22, 52, -24, 78, -15, 86], [-13, 90, -12, 110, 0, 111], [12, 110, 13, 90, 15, 86], [24, 78, 22, 52, 19, 44], [18, 10]]); f(b1, [[-sn * 18, 10], [-sn * 19, 44], [-sn * 24, 78, -sn * 15, 86, -sn * 12, 108], [-sn * 4, 108], [-sn * 6, 60], [-sn * 4, 10]]); f(d1, [[-2, 10], [-2, 42], [2, 42], [2, 10]]); f(d1, [[-6, 92], [-5, 103, 5, 103, 6, 92]])
    }
    for (let i = 0; i < 9; i++) palm(ctx, W * [0.02, 0.05, 0.115, 0.41, 0.53, 0.72, 0.8, 0.9, 0.97][i], a, s * (0.16 + 0.05 * noise(i * 3.1, 2)), noise(i * 1.3, 5), o, 0.28)
}
function paintTomb(ctx, x, y, k, o, open) {      // open 0-1: the slab slides aside
    const [A, B, D] = rock(o, x, 0.22), P = (u, v) => [x + u * k, y - v * k], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }
    f(A, [[-44, -6], [-38, 112], [38, 112], [44, -6]]); f(B, [[-46, 112], [-42, 126], [42, 126], [46, 112]]); f(mix(D, o.dark, 0.6), [[-24, -4], [-21, 90], [21, 90], [24, -4]]); const q = open * 40; if (q < 39) f(mix(B, D, 0.35), [[-24 + q, -4], [-21 + q, 90], [21, 90], [24, -4]])
}

// ---- the ring ----
function paintGate(ctx, x, y, k, o) {
    const c = rock(o, x, 0.14, [196, 172, 138]), [A, B] = c, P = (u, v) => [x + u * k, y - v * k], f = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, P, p) }, M = mix(A, B, 0.4)
    Tales.paintColumn(ctx, P, k, -262, 150, false, c, 17); Tales.paintColumn(ctx, P, k, -205, 200, true, c, 17); Tales.paintColumn(ctx, P, k, 214, 200, true, c, 17); Tales.paintColumn(ctx, P, k, 274, 92, false, c, 17)
    for (let i = 0; i < 5; i++) { const w = 190 - i * 22, v = i * 9; f(i % 2 ? M : A, [[-w, v - 24], [-w, v + 9], [w, v + 9], [w, v - 24]]); f(B, [[-w, v], [-w, v + 2.4], [w, v + 2.4], [w, v]]) }      // the steps
    f(M, [[-46, -24], [-32, 45], [32, 45], [46, -24]]); ringAt(ctx, P, k, o, 0, 0)
    f(B, [[-160, -10], [-156, 26], [-132, 26], [-128, -10]]); f(M, [[-172, 24], [-164, 38], [-124, 38], [-116, 24]]); ctx.fillStyle = rgb(mix([196, 62, 40], o.dark, 0.15 + 0.4 * o.dim)); const q = P(-144, 40); ctx.beginPath(); ctx.arc(q[0], q[1], 8 * k, Math.PI, 2 * Math.PI); ctx.fill()      // where one dials
}
const RING = [0, 132, 96]      // its middle and its radius, in units from the foot
function ring() { return RING }
// turn: of the inner ring; lit: how many of the seven lamps are on; pool 0-1: the light inside
function ringAt(ctx, P, k, o, turn, on) {
    const [u, v, R] = RING, q = P(u, v), G = mix(mix(Tales.tint(o, [128, 132, 134]), o.lit, 0.16), o.hz, 0.12), g2 = mix(G, o.dark, 0.45), circle = (r, w, c) => { ctx.strokeStyle = rgb(c); ctx.lineWidth = w * k; ctx.beginPath(); ctx.arc(q[0], q[1], r * k, 0, 6.2832); ctx.stroke() }
    circle(R - 9, 22, g2); circle(R - 3, 9, G); circle(R - 17, 3.4, G); circle(R - 10, 1.6, mix(G, o.dark, 0.7))
    for (let i = 0; i < 39; i++) { const a = turn + i * 6.2832 / 39, c = Math.cos(a), s = Math.sin(a); ctx.strokeStyle = rgb(G); ctx.lineWidth = 1.8 * k; ctx.beginPath(); ctx.moveTo(q[0] + c * (R - 15.5) * k, q[1] + s * (R - 15.5) * k); ctx.lineTo(q[0] + c * (R - 11) * k, q[1] + s * (R - 11) * k); ctx.stroke() }      // the signs
    const L = [1, 2, 3, 6, 7, 8, 0]; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + i * 6.2832 / 9, n = L.indexOf(i), hot = n >= 0 && n < on, p = (r, d) => [q[0] + (Math.cos(a) * r - Math.sin(a) * d) * k, q[1] + (Math.sin(a) * r + Math.cos(a) * d) * k], tri = (c, L) => { ctx.fillStyle = rgb(c); ctx.beginPath(); L.forEach((z, j) => { const w = p(z[0], z[1]); if (j) ctx.lineTo(w[0], w[1]); else ctx.moveTo(w[0], w[1]) }); ctx.closePath(); ctx.fill() }
        tri(G, [[R + 5, -11], [R + 5, 11], [R - 13, 4], [R - 13, -4]]); tri(hot ? [255, 150, 60] : mix([150, 70, 40], o.dark, 0.2 + 0.4 * o.dim), [[R + 1, -6.5], [R + 1, 6.5], [R - 9, 0]]); if (hot) { const w = p(R - 4, 0); lamp(ctx, w[0], w[1], 22 * k, 0.8) } }
}

// ---- the city of the dead, that nobody finds twice ----
function paintLostCity(ctx, x, y, k, o) {
    const c = rock(o, x, 0.2, [206, 170, 124]), [A, B, D, sun] = c, P = (u, v) => [x + u * k, y - v * k], f = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, P, p) }, M = mix(A, B, 0.4), box = (q, a, b, v0, v1) => f(q, [[a, v0], [a, v1], [b, v1], [b, v0]]), N = dark(o)
    // walls, with what the wind has left of the battlements
    f(M, [[-470, -30], [-470, 46], [-440, 62], [-430, 88], [-396, 90], [-392, 76], [-360, 80], [-352, 96], [-318, 96], [-312, 82], [-268, 84], [-262, 104], [-180, 104], [-180, -30]]); f(B, [[-470, -30], [-470, 46], [-440, 62], [-430, 74], [-180, 88], [-180, 78], [-420, 62], [-440, -30]])
    f(M, [[150, -30], [150, 108], [206, 108], [212, 90], [262, 92], [270, 74], [330, 78], [346, 50], [392, 44], [420, 20], [430, -30]]); f(B, [[150, 88], [206, 90], [262, 76], [330, 62], [392, 32], [388, 24], [326, 50], [258, 64], [150, 76]])
    for (const [u, w, h] of [[-176, 62, 186], [122, 62, 158]]) { f(A, [[u - w / 2 - 8, -30], [u - w / 2, h], [u + w / 2, h - (u > 0 ? 26 : 0)], [u + w / 2 + 8, -30]]); f(B, [[u - sun * (w / 2 + 8), -30], [u - sun * w / 2, h - (u > 0 && sun < 0 ? 26 : 0)], [u - sun * w * 0.12, h - (u > 0 ? 13 : 0)], [u - sun * w * 0.12, -30]]); for (const v of [60, 104]) box(D, u - 5, u + 5, v, v + 18) }
    box(A, -146, 92, 126, 148); box(B, -146, 92, 126, 131); box(M, -146, 92, 148, 156); box(D, -146, 92, -30, 126); for (const u of [-122, -76, 22, 68]) Tales.paintColumn(ctx, P, k, u, 96, true, c, 12); box(mix(D, o.dark, 0.6), -46, -8, -20, 84); if (N > 0.05) lamp(ctx, ...P(-27, 40), 120 * k, 0.6 * N)
    f(M, [[-96, 148], [-90, 186], [-14, 192], [34, 180], [40, 148]]); f(B, [[-96, 148], [-90, 186], [-60, 189], [-64, 148]])      // a dome that fell in
    // the one who keeps the door, lying on his pedestal
    const J = mix(mix(Tales.tint(o, [70, 60, 64]), o.lit, 0.1), o.hz, 0.14), j2 = mix(J, o.dark, 0.4), Q = (u, v) => P(-300 + u, v + 34), g = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, Q, p) }; box(A, -390, -214, -30, 38); box(B, -390, -214, 24, 30)
    g(J, [[-74, 0], [-78, 26, -66, 44, -44, 44], [-20, 42, 0, 44, 16, 50], [30, 60, 34, 80, 38, 92], [40, 104, 52, 106, 60, 100], [70, 98, 82, 92, 88, 88], [86, 80, 72, 80, 62, 80], [58, 66, 56, 40, 56, 22], [96, 14], [98, 0]]); g(J, [[38, 98], [36, 124], [48, 106]]); g(J, [[46, 102], [48, 126], [57, 103]]); g(j2, [[-74, 0], [-78, 26, -66, 44, -44, 44], [-28, 34, -26, 12, -40, 0]]); g(j2, [[30, 0], [40, 30, 36, 60, 38, 76], [48, 60, 50, 30, 48, 0]]); Tales.stroke(ctx, Q, [[34, 74], [58, 70]], 5 * k, mix(Tales.tint(o, [214, 162, 72]), o.hz, 0.1)); Tales.stroke(ctx, Q, [[-74, 14], [-90, -6], [-92, -26]], 6 * k, J)
    for (const [u, h, w] of [[250, 128, true], [312, 70, false], [366, 104, false]]) Tales.paintColumn(ctx, P, k, u, h, w, c, 14)
    f(A, [[452, -30], [486, 128], [498, 142], [502, 124], [482, -30]]); f(B, [[452, -30], [486, 128], [492, 126], [466, -30]])      // an obelisk that has had enough
}

// ---- the city carved in the rock ----
const ROSE = [226, 142, 108]
function paintRoseCity(ctx, W, H, x, y, k, o) {
    cliff(ctx, W * 0.37, W * 1.08, y + 6 * k, H * 0.265, o, 0.17, ROSE, 14, 9)
    const c = rock(o, x, 0.06, [240, 166, 128]), [A, B, D, sun] = c, P = (u, v) => [x + u * k, y - v * k], f = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, P, p) }, box = (q, a, b, v0, v1) => f(q, [[a, v0], [a, v1], [b, v1], [b, v0]]), M = mix(A, B, 0.45), N = dark(o), col = (u, v, h, w) => { box(A, u - w, u + w, v, v + h); box(B, u - sun * w, u - sun * w * 0.1, v, v + h); f(A, [[u - w * 1.5, v + h], [u - w * 1.8, v + h + 9], [u + w * 1.8, v + h + 9], [u + w * 1.5, v + h]]); box(M, u - w * 1.5, u + w * 1.5, v - 4, v + 3) }
    f(D, [[-134, -20], [-134, 236], [-110, 252], [110, 252], [134, 236], [134, -20]]); box(B, -122, 122, -20, 246)      // the recess
    box(M, -112, 112, 8, 116); box(mix(D, o.dark, 0.55), -22, 22, 0, 92); f(A, [[-28, 92], [-28, 98], [28, 98], [28, 92]]); for (const u of [-100, -64, -34, 34, 64, 100]) col(u, 8, 92, 7.5); box(A, -122, 122, 109, 122); box(D, -122, 122, 107, 110); f(A, [[-84, 122], [0, 146], [84, 122]]); f(B, [[-66, 123], [0, 141], [66, 123]])
    box(M, -112, 112, 146, 214); for (const d of [-1, 1]) { col(d * 100, 148, 52, 6.5); col(d * 60, 148, 52, 6.5); box(D, d * 80 - 10, d * 80 + 10, 150, 192); f(A, [[d * 116, 209], [d * 116, 218], [d * 50, 236], [d * 50, 209]]); f(B, [[d * 106, 213], [d * 58, 227], [d * 58, 213]]) }
    f(A, [[-30, 146], [-30, 200], [30, 200], [30, 146]]); f(B, [[-sun * 30, 146], [-sun * 30, 200], [-sun * 8, 200], [-sun * 8, 146]]); col(-24, 148, 46, 5); col(24, 148, 46, 5); box(D, -9, 9, 150, 186); f(A, [[-36, 203], [0, 234], [36, 203]]); f(B, [[-sun * 36, 203], [0, 234], [-sun * 4, 203]]); f(A, [[-7, 232], [-10, 244, -4, 250, 0, 252], [4, 250, 10, 244, 7, 232]])      // the little round temple and its urn
    for (const [u, v, w, h] of [[-236, 0, 30, 56], [-300, 26, 20, 34], [214, 4, 34, 66], [286, 40, 22, 36], [350, 0, 26, 48]]) { box(M, u - w / 2 - 5, u + w / 2 + 5, v, v + h + 8); box(D, u - w / 2, u + w / 2, v - 10, v + h); if (N > 0.05) lamp(ctx, ...P(u, v + 14), 46 * k, 0.55 * N) }
    if (N > 0.05) { for (let i = -5; i <= 5; i++) lamp(ctx, ...P(i * 30, 3), 30 * k, 0.7 * N); lamp(ctx, ...P(0, 40), 170 * k, 0.55 * N) }      // candles along the steps
}

// ---- where there are two suns ----
function paintHomestead(ctx, x, y, k, o) {
    const [A, B, D, sun] = rock(o, x, 0.12, [238, 220, 190]), P = (u, v) => [x + u * k, y - v * k], f = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, P, p) }, M = mix(A, B, 0.35), N = dark(o), line = (p, w, c) => Tales.stroke(ctx, P, p, w * k, c)
    const mast = (u, h, z) => { f(M, [[u - 6 * z, -20], [u - 4 * z, h * 0.42], [u + 4 * z, h * 0.42], [u + 6 * z, -20]]); f(B, [[u - sun * 6 * z, -20], [u - sun * 4 * z, h * 0.42], [u, h * 0.42], [u, -20]]); for (const v of [0.46, 0.54, 0.62]) f(A, [[u - 11 * z, h * v], [u - 11 * z, h * v + 4], [u + 11 * z, h * v + 4], [u + 11 * z, h * v]]); line([[u, h * 0.42], [u, h]], 3 * z, B); line([[u - 7 * z, h * 0.86], [u + 7 * z, h * 0.86]], 2.4, B); if (N > 0.05) lamp(ctx, ...P(u, h), 16 * k, 0.6 * N) }      // they drink from the air
    mast(-250, 176, 1.1); mast(238, 150, 0.95); mast(330, 190, 1.15); mast(-330, 120, 0.8)
    const dome = (u, r, h) => { f(A, [[u - r, -20], [u - r, 6], [u - r, h * 0.75, u - r * 0.6, h, u, h], [u + r * 0.6, h, u + r, h * 0.75, u + r, 6], [u + r, -20]]); f(B, [[u - sun * r, -20], [u - sun * r, 6], [u - sun * r, h * 0.75, u - sun * r * 0.6, h, u, h], [u - sun * r * 0.5, h * 0.7, u - sun * r * 0.42, h * 0.3, u - sun * r * 0.4, -20]]) }
    dome(118, 58, 62); dome(-128, 44, 44); f(M, [[60, -20], [60, 34], [178, 34], [178, -20]].slice(0, 0).concat([[-96, -20], [-96, 24], [70, 24], [70, -20]])); f(B, [[-96, 18], [-96, 24], [70, 24], [70, 18]]); dome(0, 82, 92)
    f(M, [[-30, -20], [-30, 44], [-24, 60, 24, 60, 30, 44], [30, -20]]); f(mix(D, o.dark, 0.5), [[-17, -20], [-17, 36], [-13, 47, 13, 47, 17, 36], [17, -20]]); for (const [u, v] of [[50, 48], [-52, 46], [120, 34]]) f(D, [[u - 6, v], [u - 6, v + 9], [u + 6, v + 9], [u + 6, v]]); if (N > 0.05) { f(mix(D, [255, 214, 140], N), [[-15, 0], [-15, 35], [-12, 45, 12, 45, 15, 35], [15, 0]]); lamp(ctx, ...P(0, 26), 130 * k, 0.75 * N); for (const [u, v] of [[50, 52], [-52, 50], [120, 38]]) lamp(ctx, ...P(u, v), 30 * k, N) }
    line([[34, 88], [34, 126]], 2.6, B); f(M, [[24, 124], [30, 134, 42, 134, 50, 122], [38, 120]])      // an aerial
}
function paintDragon(ctx, x, y, k, o) {      // what is left of something that was longer than this dune
    const [A, B, D] = rock(o, x, 0.14, [248, 238, 214]), P = (u, v) => [x + u * k, y - v * k], bow = (p, w, w2, c) => Tales.limb(ctx, P, p, w, w2, k, mix(c, c, 0))
    for (let i = 0; i < 11; i++) { const u = -120 + i * 27, h = 34 + 62 * Math.sin(Math.PI * (i + 1.2) / 13); bow([[u, h], [u + 22, h * 0.86], [u + 24, h * 0.35], [u + 10, -14]], 5, 3.4, B); bow([[u, h], [u - 18, h * 0.9], [u - 22, h * 0.4], [u - 12, -14]], 6.5, 4, A) }
    bow([[-196, 34], [-160, 44], [-110, 56], [-40, 92], [40, 96], [110, 66], [170, 26], [210, -10]], 9, 5, A); for (let i = 0; i < 13; i++) { const f = i / 12, u = -130 + 290 * f; bow([[u, 48 + 48 * Math.sin(Math.PI * (0.12 + f * 0.8))], [u - 5, 62 + 50 * Math.sin(Math.PI * (0.12 + f * 0.8))]], 4, 2, A) }
    ctx.fillStyle = rgb(A); Tales.lifePath(ctx, P, [[-190, 46], [-206, 62, -232, 62, -250, 46], [-274, 40, -292, 26, -298, 12], [-270, 16, -240, 20, -214, 18], [-196, 22, -186, 34, -190, 46]]); ctx.fillStyle = rgb(B); Tales.lifePath(ctx, P, [[-206, 14], [-240, 12, -270, 6, -288, -4], [-250, -8, -214, -6, -198, 8]]); ctx.fillStyle = rgb(D); Tales.lifePath(ctx, P, [[-222, 44], [-230, 50, -242, 48, -244, 40], [-236, 34, -226, 36, -222, 44]]); for (const d of [0, 1, 2, 3]) bow([[-216 - d * 18, 19 - d * 0.6], [-219 - d * 18, 8]], 3.4, 1, A); bow([[-204, 58], [-190, 74], [-170, 80]], 6, 1.5, A)
}

// ---- where the sea was ----
function paintWreck(ctx, x, y, k, o, haze, lean) {
    const far = haze > 0.3, [A, B, D] = rock(o, x, haze, [176, 96, 64]), c = Math.cos(lean), s = Math.sin(lean), P = (u, v) => [x + (u * c + v * s) * k, y - (v * c - u * s) * k - (far ? 0 : 16 * k)], f = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, P, p) }, M = mix(A, B, 0.45), W = mix(mix(Tales.tint(o, [206, 200, 184]), o.lit, 0.2), o.hz, haze), w2 = mix(W, B, 0.55), line = (p, w, q) => Tales.stroke(ctx, P, p, w * k, q), N = dark(o)
    f(W, [[-226, 96], [-226, 158], [-120, 158], [-120, 96]]); f(w2, [[-226, 96], [-226, 158], [-204, 158], [-204, 96]]); f(W, [[-214, 158], [-214, 186], [-140, 186], [-132, 158]]); f(w2, [[-214, 176], [-214, 188], [-136, 188], [-140, 176]]); for (let i = 0; i < 5; i++) f(D, [[-206 + i * 15, 166], [-206 + i * 15, 175], [-196 + i * 15, 175], [-196 + i * 15, 166]]); for (let i = 0; i < 6; i++) f(D, [[-198 + i * 13, 126], [-198 + i * 13, 134], [-191 + i * 13, 134], [-191 + i * 13, 126]])
    f(M, [[-184, 186], [-180, 226], [-150, 226], [-150, 186]]); f(B, [[-182, 208], [-181, 218], [-150, 218], [-150, 208]])
    for (const [u, h] of [[-40, 196], [96, 178]]) { line([[u, 92], [u, h]], 6, B); line([[u, 108], [u + 74, h - 26]], 4, B); line([[u, h], [u + 74, h - 26]], 1.8, D); line([[u + 74, h - 26], [u + 74, h - 58]], 1.8, D); line([[u, h], [u - 60, 94]], 1.8, D) }
    f(M, [[-262, 104], [-256, 40, -246, 0, -236, -60], [250, -60], [276, 10, 300, 70, 318, 128], [270, 112, 230, 100, 190, 96], [-140, 92], [-150, 104]]); f(A, [[-262, 104], [-261, 92], [-148, 92], [-138, 80], [190, 84], [230, 88, 274, 100, 312, 116], [318, 128], [270, 112, 230, 100, 190, 96], [-140, 92], [-150, 104]]); f(B, [[-252, 34], [-246, 0, -240, -30, -236, -60], [250, -60], [262, -26, 272, 2, 281, 28]])      // the hull, and its lower half
    const h = n => noise(n * 3.7, 8); for (let i = 0; i < 26; i++) { const u = -236 + i * 20 + 9 * h(i), l = 16 + 52 * h(i + 40); line([[u, 82], [u + 1, 82 - l]], 2 + 4 * h(i + 80), i % 3 ? B : mix(A, o.rim, 0.12)) }      // rust, as it ran down
    if (!far) { f(mix(D, o.dark, 0.5), [[20, 8], [26, 44], [52, 56], [84, 48], [92, 20], [70, 2]]); for (const u of [38, 60, 78]) line([[u, 4], [u + 2, 50]], 3.2, M); f(mix(D, o.dark, 0.5), [[-120, 30], [-116, 50], [-98, 46], [-100, 26]]); line([[262, 92], [252, 40], [246, -20]], 3.4, D); if (N > 0.05) lamp(ctx, ...P(54, 28), 90 * k, 0.5 * N) }
}
function paintLighthouse(ctx, x, y, k, o) {      // still on duty
    const [A, B, D, sun] = rock(o, x, 0.34, [234, 224, 204]), P = (u, v) => [x + u * k, y - v * k], f = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, P, p) }, R = mix(rock(o, x, 0.34, [196, 70, 48])[0], A, 0.15), w = v => 17 - 7 * v / 150, N = dark(o)
    f(A, [[-19, -20], [-10, 150], [10, 150], [19, -20]]); for (const v of [34, 92]) f(R, [[-w(v), v], [-w(v + 28), v + 28], [w(v + 28), v + 28], [w(v), v]]); f(B, [[-sun * 19, -20], [-sun * 10, 150], [-sun * 3, 150], [-sun * 6, -20]]); f(D, [[-15, 150], [-15, 155], [15, 155], [15, 150]]); f(N > 0.05 ? mix(D, [255, 236, 180], N) : D, [[-7, 155], [-7, 171], [7, 171], [7, 155]]); f(R, [[-10, 171], [0, 184], [10, 171]])
    if (N > 0.05) { const q = P(0, 163); lamp(ctx, q[0], q[1], 70 * k, N); for (const d of [-1, 1]) { const g = ctx.createLinearGradient(q[0], 0, q[0] + d * 420 * k, 0); g.addColorStop(0, rgb([255, 232, 180], 0.26 * N)); g.addColorStop(1, rgb([255, 232, 180], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(q[0], q[1] - 3 * k); ctx.lineTo(q[0] + d * 420 * k, q[1] - 34 * k); ctx.lineTo(q[0] + d * 420 * k, q[1] + 20 * k); ctx.lineTo(q[0], q[1] + 3 * k); ctx.closePath(); ctx.fill() } }
}
function paintKeel(ctx, x, y, k, o) {      // an older one, of wood
    const [A, B] = rock(o, x, 0.03, [150, 108, 76]), P = (u, v) => [x + u * k, y - v * k]; for (let i = 0; i < 8; i++) { const u = -104 + i * 28, h = (52 + 34 * Math.sin(i * 0.9 + 0.4)) * (i % 5 === 3 ? 0.5 : 1); Tales.limb(ctx, P, [[u + 12, -8], [u + 24, h * 0.4], [u + 20, h * 0.8]], 7, 4, k, B); Tales.limb(ctx, P, [[u, -8], [u - 18, h * 0.4], [u - 14, h]], 8, 4.4, k, A) }
    Tales.limb(ctx, P, [[104, -8], [142, 20], [160, 84], [156, 112]], 11, 6, k, A); Tales.limb(ctx, P, [[-124, 6], [0, 2], [120, 6]], 7, 7, k, B)
}
