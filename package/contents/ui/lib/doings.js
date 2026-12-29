.pragma library
.import "caravans.js" as Tales
.import "lands.js" as Lands
// What happens in each landscape, now and then. mate: the caravan it belongs with, one brings the other; hail: only when a caravan is passing by, that close (units); shy: they are off when one comes that close; seen: from when it is noticed.
//   heavy: a big picture that stays where it is: at most twenty paintings a second
//   near: on the crest of the middle dunes, else beyond them; night: only then (true), or only by day (false)
//   stage(id, W, H, field, t, lifeK)  { box: [x, y, w, h] on the screen, secs, and what the painter wants to know }
//   paint(ctx, id, stage, o, t)       o = root.landLook(), in screen coordinates

const DOINGS = [
    { id: "golden_ship", land: ["pyramids"], mate: "block_haulers" }, { id: "gate_shadow", land: ["temples"], mate: "sacred_barque", seen: 4 }, { id: "steamer", land: ["nile", "west_bank"] }, { id: "hippos", land: ["nile"], mate: "crocodile_keeper" },
    { id: "restless_tomb", land: ["west_bank"], mate: "last_journey", shy: 260, seen: 5 }, { id: "ring_opens", land: ["star_gate"], mate: "gate_team", seen: 9.8, heavy: true }, { id: "sand_face", heavy: true, land: ["lost_city"], mate: "treasure_hunters", seen: 4 }, { id: "scarabs", land: ["lost_city"], near: true },
    { id: "knight", land: ["rose_city"], mate: "grail_riders", seen: 5 }, { id: "two_machines", land: ["two_suns"], near: true }, { id: "crawler", land: ["two_suns"], mate: "scrap_traders" }, { id: "crab_ship", land: ["ship_graveyard"], mate: "pirates" },
    { id: "meerkats", land: ["desert", "lost_city"], near: true, night: false, shy: 170, seen: 4 }, { id: "jerboas", land: ["desert", "two_suns"], near: true, night: true, shy: 200 }, { id: "flamingos", land: ["nile", "west_bank"], night: false, shy: 260 }, { id: "baboons", land: ["temples"], near: true, night: false, shy: 150, seen: 4 },
    { id: "bats", land: ["west_bank", "rose_city"], night: true }, { id: "little_prince", land: ["desert"], near: true, night: true }, { id: "monolith", land: ["desert", "pyramids"], near: true }, { id: "blue_box", land: ["desert", "star_gate"], near: true },
    { id: "sand_lizard", land: ["desert"], near: true, night: false, hail: 420 }, { id: "sphinx_riddle", land: ["pyramids"], hail: 200 }, { id: "river_children", land: ["nile"], near: true, night: false, hail: 420 }, { id: "singing_colossi", land: ["west_bank"], hail: 300 }, { id: "temple_cat", land: ["temples"], near: true, hail: 420 },
    { id: "wrong_number", land: ["star_gate"], hail: 260 }, { id: "jackal_looks", land: ["lost_city"], hail: 200 }, { id: "ibexes", land: ["rose_city"], night: false, hail: 500 }, { id: "farm_boy", land: ["two_suns"], hail: 260 }, { id: "ship_horn", land: ["ship_graveyard"], hail: 260 }
]
function all() { return DOINGS }
function named(id) { return DOINGS.find(d => d.id === id) }

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), rgb = (c, a) => "rgba(" + c.join() + "," + (a === undefined ? 1 : Math.max(0, Math.min(1, a))) + ")", clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (x, a, b) => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q) }, hash = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q) }
function glow(ctx, x, y, r, c, a) { if (a < 0.01) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(c, a)); g.addColorStop(0.35, rgb(c, 0.4 * a)); g.addColorStop(1, rgb(c, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r) }
function poly(ctx, c, p) { ctx.fillStyle = c; ctx.beginPath(); p.forEach((q, i) => { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]) }); ctx.closePath(); ctx.fill() }
function crest(field, x, layers) { const X = Math.round(x / 2) * 2; return Math.min(...layers.map(i => field.layers[i].crestAt(X))) }
// flat enough for whoever stays: the lowest of the crest around x
function foot(field, x, r) { return Math.max(...[-1, -0.5, 0, 0.5, 1].map(d => crest(field, x + d * r, [2, 3]))) }
const DROIDS = 74      // units a second

// at: where they who pass look; flee: the second of its own time at which whoever is shy runs for it, and calm: from when they stand still, so that going there at once shows no jump
const FLEE = { restless_tomb: [13, 20], meerkats: [6.4, 24.4], flamingos: [10.5, 31], baboons: [3.3, 27.8] }
function stage(id, W, H, field, t, lifeK, land) { const S = scene(id, W, H, field, t, lifeK, land); S.at = S.a ? S.a.x : S.x !== undefined ? S.x : S.box[0] + S.box[2] / 2; if (FLEE[id]) [S.calm, S.flee] = FLEE[id]; return S }
function scene(id, W, H, field, t, lifeK, land) {
    const still = (secs, f, r, up, wide) => { const x = W * f, y = foot(field, x, r * lifeK); return Object.assign(S, { secs: secs, x: x, y: y, box: [x - wide * lifeK, y - up * lifeK, 2 * wide * lifeK, (up + 40) * lifeK] }) }
    const s = H / 1080, L = field.layers, at = land => Lands.spotOf(land, W, H, field), S = { W: W, H: H, s: s, field: field, k: lifeK, secs: 20 }
    if (id === "golden_ship") { const a = at("pyramids"); return Object.assign(S, { secs: 46, x: a.x, y: shipY(a.y - 0.172 * H, H, t), top: a.y - 0.172 * H, base: a.y, box: [a.x - 0.21 * H, shipY(a.y - 0.172 * H, H, t) - 0.175 * H, 0.42 * H, 0.47 * H] }) }
    if (id === "gate_shadow") { const a = at("temples"); return Object.assign(S, { secs: 24, a: a, box: [a.x - 200 * a.k, a.y - 240 * a.k, 400 * a.k, 260 * a.k] }) }
    if (id === "steamer") { const secs = (W + 700 * s) / (30 * s), x = -350 * s + t * 30 * s; return Object.assign(S, { secs: secs, x: x, y: H * 0.664, box: [x - 520 * s, H * 0.664 - 200 * s, 720 * s, 225 * s] }) }
    if (id === "hippos") return Object.assign(S, { secs: 27, x: W * 0.415, y: H * 0.69, box: [W * 0.415 - 150 * s, H * 0.69 - 80 * s, 300 * s, 110 * s] })
    if (id === "restless_tomb") { const a = Lands.tombAt(W, H); return Object.assign(S, { secs: 34, a: a, box: [a.x - 110 * a.k, a.y - 150 * a.k, 420 * a.k, 175 * a.k] }) }
    if (id === "ring_opens") { const a = at("star_gate"); return Object.assign(S, { secs: 52, a: a, box: [a.x - 260 * a.k, a.y - 390 * a.k, 620 * a.k, 450 * a.k] }) }
    if (id === "sand_face") { const x = W * 0.24; return Object.assign(S, { secs: 27, x: x, y: crest(field, x, [2, 3]) + 40 * s, box: [x - 330 * s, H * 0.2, 660 * s, H * 0.52] }) }
    // the canvas goes along with whoever crosses the screen: it is painted all over again every time, and a wide one is what costs
    if (id === "scarabs") { const head = -100 * lifeK + t * 165 * lifeK; return Object.assign(S, { secs: (W / lifeK + 1100) / 165, head: head, box: [head - 845 * lifeK, H * 0.53, 945 * lifeK, H * 0.24] }) }
    if (id === "two_machines") { const m = machinesAt(W / lifeK, t); return Object.assign(S, { secs: (0.36 * W / lifeK) / DROIDS + 13 + (0.7 * W / lifeK) / DROIDS, two: m, box: [(Math.min(m.a, m.b) - 70) * lifeK, H * 0.53, MACHINES_APART * lifeK, H * 0.24] }) }
    if (id === "knight") { const a = at("rose_city"); return Object.assign(S, { secs: 30, a: a, box: [a.x - 190 * a.k, a.y - 270 * a.k, 380 * a.k, 300 * a.k] }) }
    if (id === "meerkats") return still(30, 0.3, 90, 90, 190)
    if (id === "little_prince") return still(40, 0.3, 40, 400, 210)
    if (id === "monolith") return still(38, 0.28, 30, 760, 330)
    if (id === "blue_box") {      // it comes flying from one side, and leaves by the other
        const B = still(30, 0.3, 26, 230, 190), come = 1 - ease(t, 0, 6), go = ease(t, 23, 29.5), dx = -(B.x + 130 * B.k) * come + (W - B.x + 130 * B.k) * go, dy = 150 * B.k * Math.sin(Math.PI * Math.min(1, 1.15 * (come + go)) / 2)
        return Object.assign(B, { x: B.x + dx, y: B.y - dy, tilt: 0.16 * Math.sin(t * 2.1) * Math.min(1, 4 * (come + go)), box: [B.box[0] + dx, B.box[1] - dy, B.box[2], B.box[3]] })
    }
    if (id === "baboons") return still(30, 0.4, 120, 130, 230)
    if (id === "jerboas") { const w = W / lifeK, stop = 0.33 * w / 120, u = Math.min(t, stop) * 120 + Math.max(0, t - stop - 7) * 150, x = (u - 60) * lifeK; return Object.assign(S, { calm: stop, flee: stop + 7, secs: stop + 7 + (0.67 * w + 420) / 150, u: u, wait: t > stop && t < stop + 7 ? t - stop : -1, box: [x - 330 * lifeK, H * 0.5, 420 * lifeK, H * 0.27] }) }
    if (id === "flamingos") return Object.assign(S, { secs: 44, x: W * 0.33, y: H * 0.676, box: [W * 0.33 - 560 * s, H * 0.676 - 330 * s, 1120 * s, 350 * s] })
    if (id === "bats") { const a = land === "rose_city" ? at(land) : Lands.tombAt(W, H); return Object.assign(S, { secs: 26, x: a.x, y: a.y - 46 * a.k, box: [a.x - 90 * s, H * 0.22, 900 * s, a.y - H * 0.22] }) }
    if (id === "sand_lizard") return still(16, 0.36, 30, 40, 60)
    if (id === "temple_cat") return still(24, 0.42, 30, 70, 120)
    if (id === "river_children") return still(18, 0.36, 90, 100, 260)
    if (id === "sphinx_riddle") { const x = W * 0.3, y = Lands.low(L[2], x - 150 * s, x + 170 * s); return Object.assign(S, { secs: 16, x: x, y: y, box: [x - 200 * s, y - 340 * s, 260 * s, 320 * s] }) }
    if (id === "singing_colossi") { const x = W * 0.475, y = Lands.banks(H)[0]; return Object.assign(S, { secs: 20, x: x, y: y, box: [x - 90 * s, y - 230 * s, 240 * s, 190 * s] }) }
    if (id === "wrong_number") { const a = at("star_gate"); return Object.assign(S, { secs: 12, a: a, box: [a.x - 150 * a.k, a.y - 260 * a.k, 300 * a.k, 260 * a.k] }) }
    if (id === "jackal_looks") { const a = at("lost_city"); return Object.assign(S, { secs: 15, x: a.x - 242 * a.k, a0: a, box: [a.x - 330 * a.k, a.y + -200 * a.k, 190 * a.k, 130 * a.k] }) }
    if (id === "ibexes") { const a = at("rose_city"); return Object.assign(S, { secs: 22, x: a.x + 260 * a.k, a0: a, box: [a.x + 140 * a.k, a.y - 300 * a.k, 400 * a.k, 260 * a.k] }) }
    if (id === "farm_boy") { const a = at("two_suns"); return Object.assign(S, { secs: 21, a: a, box: [a.x - 60 * a.k, a.y - 70 * a.k, 200 * a.k, 84 * a.k] }) }
    if (id === "ship_horn") { const a = at("ship_graveyard"); return Object.assign(S, { secs: 15, a: a, box: [a.x - 460 * a.k, a.y - 420 * a.k, 620 * a.k, 360 * a.k] }) }
    if (id === "crawler") { const v = 17 * s, x = W + 220 * s - t * v; return Object.assign(S, { secs: (W + 440 * s) / v, x: x, box: [x - 190 * s, H * 0.4, 420 * s, H * 0.33] }) }
    if (id === "crab_ship") { const v = 24 * s, x = -260 * s + t * v; return Object.assign(S, { secs: (W + 520 * s) / v, x: x, box: [x - 230 * s, H * 0.32, 460 * s, H * 0.42] }) }
}
function paint(ctx, id, S, o, t) { ({ golden_ship: paintShip, gate_shadow: paintShadow, steamer: paintSteamer, hippos: paintHippos, restless_tomb: paintTomb, ring_opens: paintRing, sand_face: paintFace, scarabs: paintScarabs, knight: paintKnight, two_machines: paintMachines, crawler: paintCrawler, crab_ship: paintCrabShip, meerkats: paintMeerkats, jerboas: paintJerboas, flamingos: paintFlamingos, baboons: paintBaboons, bats: paintBats, little_prince: paintPrince, monolith: paintMonolith, blue_box: paintBox, sand_lizard: paintLizard, temple_cat: paintCat, river_children: paintChildren, sphinx_riddle: paintRiddle, singing_colossi: paintSong, wrong_number: paintWrong, jackal_looks: paintJackal, ibexes: paintIbexes, farm_boy: paintBoy, ship_horn: paintHorn })[id](ctx, S, o, t) }
// many of one colour: [x, y, half width, half height]. Qt's ellipse() takes a box; all of them in one path would take eight times as long
function ovals(ctx, c, L) { ctx.fillStyle = rgb(c); for (const [x, y, a, b] of L) { ctx.beginPath(); ctx.ellipse(x - a, y - b, 2 * a, 2 * b); ctx.fill() } }
// somebody of the caravans, somewhere else: who = what person() takes
function folk(ctx, x, y, k, o, who, walked, go, dir, seed) { Tales.paintUnit(ctx, x, Object.assign({}, o, { k: k, dir: dir, go: go, walked: walked, ground: () => y }), { t: "person", e: who }, seed || 0) }

// whoever comes from behind the dune, or out of the sand: nothing is painted below the ground g, and they stand h lower the less they are up (0-1). Then ctx.restore()
function behind(ctx, x, g, half, h, up) { ctx.save(); ctx.beginPath(); ctx.rect(x - half, g - 4 * h, 2 * half, 4 * h + 2); ctx.clip(); ctx.translate(0, h * (1 - up)) }

// ---- it comes down on the point of the pyramid, as if they were made for each other ----
function shipY(top, H, t) { return top + 0.055 * H - (1 - ease(t, 0, 13)) * 0.62 * H - Math.pow(clamp((t - 33) / 11, 0, 1), 2.4) * 0.75 * H }
function paintShip(ctx, S, o, t) {
    const H = S.H, y = S.y, h = 0.15 * H, w = 0.155 * H, x = S.x, on = ease(t, 12.5, 14.5) * (1 - ease(t, 31, 34)), dim = o.dim, G = mix(Tales.tint(o, [226, 172, 78]), o.lit, 0.15), D = mix(mix([66, 52, 50], o.dark, 0.2 + 0.4 * dim), o.hz, 0.16), d2 = mix(D, o.dark, 0.5), sun = o.lightX > x ? 1 : -1, pulse = 0.75 + 0.25 * Math.sin(t * 5)
    if (on > 0) { for (const d of [-1, 1]) { const g = ctx.createLinearGradient(0, S.top, 0, S.base); g.addColorStop(0, rgb([255, 214, 120], 0.6 * on * pulse)); g.addColorStop(1, rgb([255, 190, 90], 0)); poly(ctx, g, [[x, S.top], [x + d * 0.135 * H, S.base], [x + d * 0.06 * H, S.base]]) } glow(ctx, x, S.top + 0.05 * H, 0.17 * H, [255, 200, 110], 0.5 * on * pulse) }
    const drive = 1 - on; glow(ctx, x, y + 0.012 * H, 0.13 * H, [255, 176, 90], 0.55 * drive * pulse)
    for (let i = 0; i < 26 && t > 9 && t < 20; i++) { const q = (t * 0.5 + hash(i)) % 1; ctx.fillStyle = rgb(mix(o.lit, o.hz, 0.4), 0.4 * (1 - q) * ease(t, 9, 12) * (1 - ease(t, 17, 20))); ctx.beginPath(); ctx.arc(x + (hash(i + 40) < 0.5 ? -1 : 1) * (0.05 + 0.13 * q) * H, S.base - 0.02 * H * hash(i + 90), 0.012 * H * (0.4 + q), 0, 6.3); ctx.fill() }      // dust
    poly(ctx, rgb(sun > 0 ? D : d2), [[x, y - h], [x + w, y], [x + 0.2 * w, y + 0.03 * H], [x, y + 0.03 * H]].slice(0, 3)); poly(ctx, rgb(sun > 0 ? d2 : D), [[x, y - h], [x - w, y], [x + 0.2 * w, y + 0.03 * H]])
    ctx.strokeStyle = rgb(G); ctx.lineWidth = Math.max(1.4, 0.0034 * H); ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x + 0.2 * w, y + 0.03 * H); ctx.lineTo(x - w, y); ctx.closePath(); ctx.moveTo(x, y - h); ctx.lineTo(x + 0.2 * w, y + 0.03 * H); ctx.stroke()
    ctx.lineWidth *= 0.6; for (const a of [0.34, 0.62, 0.84]) { ctx.beginPath(); ctx.moveTo(x - w * a, y - h * (1 - a)); ctx.lineTo(x + 0.2 * w * a, y - h + (h + 0.03 * H) * a); ctx.lineTo(x + w * a, y - h * (1 - a)); ctx.stroke() }
    poly(ctx, rgb(G), [[x, y - h * 1.02], [x + 0.13 * w, y - 0.87 * h], [x + 0.026 * w, y - 0.83 * h], [x - 0.13 * w, y - 0.87 * h]]); for (let i = 0; i < 9; i++) { const a = 0.45 + 0.5 * hash(i + 3), b = hash(i + 20), px = x - w * a + (1.2 * w * a) * b, py = y - h * (1 - a) + (0.03 * H * a) * b; if (Math.sin(t * 2 + i * 2) > -0.3) { ctx.fillStyle = rgb([255, 214, 130], 0.9); ctx.fillRect(px, py - 0.004 * H, 0.0035 * H, 0.0035 * H) } }      // lights in its windows
}
// ---- somebody is at home ----
function paintShadow(ctx, S, o, t) {
    const { x, y, k } = S.a, on = ease(t, 0, 4) * (1 - ease(t, 19, 23.5)), P = (u, v) => [x + u * k, y - v * k], u = -190 + 380 * ease(t, 4, 19), z = 0.92 + 0.12 * Math.sin(Math.PI * clamp((t - 4) / 15, 0, 1)), fl = 0.88 + 0.12 * Math.sin(t * 9) * Math.sin(t * 5.3)
    glow(ctx, ...P(0, 60), 230 * k, [255, 190, 90], 0.4 * on * fl); const g = ctx.createLinearGradient(0, P(0, 0)[1], 0, P(0, 100)[1]); g.addColorStop(0, rgb([255, 244, 200], on)); g.addColorStop(1, rgb([255, 190, 90], on)); poly(ctx, g, [P(-22, -14), P(-22, 96), P(22, 96), P(22, -14)])
    if (t < 4 || t > 19) return
    ctx.save(); ctx.beginPath(); for (const d of [-1, 1]) { const q = [P(d * 30, -20), P(d * 38, 204), P(d * 158, 204), P(d * 178, -20)]; q.forEach((p, i) => { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]) }); ctx.closePath() } ctx.clip()
    const Q = (a, b) => P(u + a * z * 1.3, b * z * 1.05 - 8), sw = Math.sin(t * 2.4), f = p => Tales.lifePath(ctx, Q, p); ctx.fillStyle = rgb(o.dark, 0.5 * on)
    f([[-18, 0], [-10 + 9 * sw, 0], [-4, 50], [4, 50], [14 - 9 * sw, 0], [24 - 9 * sw, 0], [16, 60], [20, 100], [30, 118], [14, 126], [10, 134], [-6, 134], [-10, 126], [-28, 118], [-16, 96], [-14, 60]]); f([[-10, 128], [-14, 148, -8, 160, 4, 160], [16, 158, 26, 150, 46, 146], [48, 140, 38, 138, 20, 138], [14, 134, 12, 130, 12, 126]]); f([[-8, 154], [-12, 184], [2, 160]]); f([[0, 158], [4, 186], [12, 156]]); ctx.fillRect(...Q(33, 172), 3.4 * k, 180 * k); ctx.restore()      // a head taller than any man, and pointed ears
}
// ---- first class on the upper deck, and one passenger fewer than yesterday ----
function paintSteamer(ctx, S, o, t) {
    const s = S.s * 0.86, x = S.x, y = S.y + Math.sin(t * 0.8) * 0.8 * s, P = (u, v) => [x + u * s, y - v * s], box = (c, a, b, v0, v1) => { ctx.fillStyle = rgb(c); const p = P(a, v1); ctx.fillRect(p[0], p[1], (b - a) * s, (v1 - v0) * s) }, f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, c = q => mix(mix(Tales.tint(o, q), o.lit, 0.12), o.hz, 0.14), W = c([244, 238, 222]), w2 = mix(W, o.shade, 0.45), D = mix(c([70, 48, 42]), o.dark, 0.25), R = c([186, 62, 44]), N = clamp((o.dim - 0.3) / 0.25, 0, 1)
    for (let i = 0; i < 26; i++) { const a = (t * 0.9 + i) % 26, q = a / 26; ctx.fillStyle = rgb(mix(mix([120, 108, 104], o.hz, 0.35 + 0.4 * q), o.dark, 0.35 * o.dim), 0.42 * (1 - q) * clamp(a * 2, 0, 1)); const p = P(28 - a * 17 + 4 * Math.sin(i * 2.1), 124 + a * 2.6 + 6 * Math.sin(a * 0.7 + i)); ctx.beginPath(); ctx.arc(p[0], p[1], (6 + 15 * q) * s, 0, 6.3); ctx.fill() }      // smoke
    ctx.globalAlpha = 0.2; box(W, -124, 118, -26, -2); ctx.globalAlpha = 1
    f(D, [[-140, 14], [-132, -3], [132, -3], [152, 18]]); box(W, -140, 150, 13, 18); for (const [a, b, v] of [[-126, 122, 18], [-112, 100, 42], [-84, 62, 66]]) { box(w2, a, b, v, v + 20); box(W, a - 6, b + 6, v + 20, v + 24); for (let u = a + 6; u < b - 6; u += 13) { box(N > 0.05 ? mix(D, [255, 212, 130], N * (hash(u + v) < 0.8 ? 1 : 0.1)) : D, u, u + 6, v + 5, v + 15); box(W, u + 8.5, u + 10, v, v + 20) } }
    for (const u of [18, 42]) { box(D, u, u + 11, 90, 122); box(R, u, u + 11, 104, 112) } box(D, -84, -82, 90, 128); Tales.flag(ctx, P, o, -83, 127, 26, 13, R, false); box(W, 70, 92, 66, 84); box(D, 76, 88, 74, 81)
    const q = P(-142, 16), r = 27 * s; ctx.fillStyle = rgb(R); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.3); ctx.fill(); ctx.strokeStyle = rgb(D); ctx.lineWidth = 3 * s; for (let i = 0; i < 5; i++) { const a = t * 1.9 + i * Math.PI / 5; ctx.beginPath(); ctx.moveTo(q[0] - r * Math.cos(a), q[1] - r * Math.sin(a)); ctx.lineTo(q[0] + r * Math.cos(a), q[1] + r * Math.sin(a)); ctx.stroke() }
    ctx.fillStyle = rgb(mix(W, [255, 255, 255], 0.3), 0.6); for (let i = 0; i < 9; i++) ctx.fillRect(q[0] - (34 + 26 * hash(i + Math.floor(t * 6))) * s, y + (1 - 5 * hash(i * 3 + Math.floor(t * 8))) * s, (10 + 12 * hash(i)) * s, 1.8 * s)
    if (N > 0.05) { for (const u of [-90, -30, 30, 84]) glow(ctx, ...P(u, 50), 44 * s, [255, 200, 120], 0.35 * N); glow(ctx, ...P(148, 26), 40 * s, [255, 230, 180], 0.7 * N) }
}
function paintHippos(ctx, S, o, t) {
    const s = S.s * 0.8, C = mix(mix(Tales.tint(o, [132, 100, 98]), o.lit, 0.12), o.hz, 0.06), D = mix(C, o.dark, 0.45)
    for (const [dx, late, dir, big] of [[-62, 3, 1, 0.82], [30, 0, -1, 1]]) {
        const u = t - late, up = ease(u, 0, 2.5) * (1 - ease(u, 20, 23)), x = S.x + dx * s, k = s * big, wide = big === 1 ? ease(u, 8, 9.6) * (1 - ease(u, 13, 14)) : ease(u, 14, 15) * (1 - ease(u, 17, 18)), P = (a, b) => [x + dir * a * k, S.y - (b - 40 * (1 - up)) * k], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }
        if (up <= 0) continue
        ctx.save(); ctx.beginPath(); ctx.rect(x - 120 * k, S.y - 90 * k, 240 * k, 90 * k); ctx.clip()
        f(C, [[-78, -8], [-74, 14, -40, 20, -10, 14], [0, 6, 0, 0, 0, -8]]); const J = wide * 26      // back, head, and what a yawn it is
        f(D, [[4, -6], [20, -4 - J * 0.1, 50, -4, 58, 4 - J * 0.2], [54, 10, 30, 10, 12, 10]]); if (wide > 0.05) { f(mix(Tales.tint(o, [206, 96, 88]), o.dark, 0.1), [[14, 6], [30, 4, 46, 4, 54, 4], [50, 14 + J, 34, 20 + J * 0.8, 16, 22]]); for (const a of [40, 50]) Tales.stroke(ctx, P, [[a, 5], [a + 1, 14]], 4 * k, mix([240, 232, 206], o.dark, 0.2)) }
        const Q = (a, b) => { const r = wide * 0.55, q = a - 12, h = b - 12; return P(12 + q * Math.cos(r) - h * Math.sin(r), 12 + q * Math.sin(r) + h * Math.cos(r)) }; ctx.fillStyle = rgb(C); Tales.lifePath(ctx, Q, [[-8, -8], [-10, 16, 0, 26, 12, 27], [24, 26, 34, 20, 44, 21], [58, 22, 64, 14, 60, 7], [40, 5, 20, 6, 4, -8]]); for (const a of [2, 13]) Tales.lifePath(ctx, Q, [[a - 4, 23], [a - 5, 33, a + 3, 35, a + 4, 25]]); Tales.disc(ctx, Q, 20, 22, 2.2 * k, D); Tales.disc(ctx, Q, 55, 20, 2 * k, D)
        ctx.restore(); ctx.strokeStyle = rgb(o.sky[2], 0.5 * up); ctx.lineWidth = 1.6 * s; for (let i = 0; i < 3; i++) { const q = (t * 0.35 + i / 3) % 1; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.moveTo(x - (50 + 70 * q) * k, S.y + (2 + 7 * q) * k); ctx.lineTo(x + (50 + 70 * q) * k, S.y + (2 + 7 * q) * k); ctx.stroke() } ctx.globalAlpha = 1
    }
}
// ---- three thousand years, and it is still too bright outside ----
function paintTomb(ctx, S, o, t) {
    const { x, y, k } = S.a, open = ease(t, 0, 3.5) * (1 - ease(t, 29, 32.5)), g = open * (0.85 + 0.15 * Math.sin(t * 7)); Lands.paintTomb(ctx, x, y, k, o, open); const P = (u, v) => [x + u * k, y - v * k]; ctx.save(); ctx.beginPath(); ctx.moveTo(...P(-24, -4)); ctx.lineTo(...P(-21, 90)); ctx.lineTo(...P(-21 + 42 * Math.min(1, open), 90)); ctx.lineTo(...P(-24 + 48 * Math.min(1, open), -4)); ctx.closePath(); ctx.clip(); glow(ctx, ...P(0, 34), 80 * k, [120, 230, 150], 0.8 * g); ctx.restore(); glow(ctx, ...P(0, 30), 100 * k, [120, 230, 150], 0.22 * g)
    if (t < 4 || t > 29) return
    const out = ease(t, 4, 13), back = ease(t, 20, 28.4), u = 150 * (out - back), walk = (t < 13 || t > 20.4) ? 1 : 0, dir = t > 19 ? -1 : 1, K = k * 1.0, start = t > 14.5 && t < 17 ? 1.6 * Math.sin(t * 40) : 0      // it looks at the sun, shudders, and goes back to bed
    ctx.save(); if (u < 24) { ctx.beginPath(); ctx.rect(x - 22 * k, y - 90 * k, 420 * k, 100 * k); ctx.clip() } folk(ctx, x + (u + start) * k, y + 2 * k, K, o, { paint: Tales.paintHunter, who: "mummy" }, 170 * (out + back) * K, walk, dir); ctx.restore()
    if (t > 13.4 && t < 18.5) { const a = ease(t, 13.4, 14) * (1 - ease(t, 18, 18.5)); ctx.fillStyle = rgb(mix([255, 244, 214], o.dark, 0.3 * o.dim), a); for (const d of [-0.5, 0, 0.5]) { ctx.save(); ctx.translate(...P(u + 14, 104)); ctx.rotate(d); ctx.fillRect(-1.6 * k, -16 * k, 3.2 * k, 11 * k); ctx.restore() } }
}
// ---- seven signs, and the way is open ----
function paintRing(ctx, S, o, t) {
    const { x, y, k } = S.a, [ru, rv, R] = Lands.ring(), P = (u, v) => [x + u * k, y - v * k], c = P(ru, rv), r = (R - 18) * k, on = t < 1 ? 0 : Math.min(7, Math.floor((t - 1) / 1.25)), live = t < 47.5, spin = t < 9.7 ? 1.6 * Math.sin(Math.min(1, ((t - 1) % 1.25) / 0.8) * Math.PI) * 0.12 + Math.floor((t - 1) / 1.25) * 0.7 : 5.6, pool = ease(t, 9.8, 10.1) * (1 - ease(t, 46.6, 47.4)), burst = t > 9.8 && t < 12 ? Math.sin(Math.PI * Math.pow((t - 9.8) / 2.2, 0.55)) : 0, blue = [120, 190, 240], white = [232, 248, 255]
    if (pool > 0) {
        glow(ctx, c[0], c[1], 250 * k, blue, 0.42 * pool + 0.4 * burst); ctx.save(); ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, 6.2832); ctx.clip()
        const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], r); const W = [[196, 230, 250], [88, 158, 214], [38, 88, 150]], water = q => q < 0.55 ? mix(W[0], W[1], q / 0.55) : mix(W[1], W[2], Math.min(1, (q - 0.55) / 0.45)); [0, 0.55, 1].forEach((q, i) => g.addColorStop(q, rgb(W[i], pool))); ctx.fillStyle = g; ctx.fillRect(c[0] - r, c[1] - r, 2 * r, 2 * r)
        for (let i = 0; i < 7; i++) { const q = (t * 0.22 + i / 7) % 1; ctx.strokeStyle = pool < 1 ? rgb(white, 0.34 * pool * (1 - q)) : rgb(mix(water(q * 1.1), white, 0.34 * (1 - q)));      // what one can see through costs Qt ten times as much
            ctx.lineWidth = (1.4 + 2.4 * q) * k; ctx.beginPath(); ctx.arc(c[0] + 12 * k * Math.sin(i * 2.4 + t * 0.3), c[1] + 10 * k * Math.cos(i * 1.7 + t * 0.4), r * q * 1.1, 0, 6.2832); ctx.stroke() } ctx.restore()
        if (burst > 0) { for (let i = 0; i < 46; i++) { const a = i * 2.39996, q = Math.sqrt(hash(i + 7)) * burst, px = c[0] + Math.cos(a) * r * (0.2 + 1.15 * q), py = c[1] + Math.sin(a) * r * (0.2 + 1.05 * q); ctx.fillStyle = rgb(i % 3 ? white : blue, 0.5 * burst); ctx.beginPath(); ctx.arc(px, py, (9 + 20 * hash(i + 50)) * k * burst, 0, 6.3); ctx.fill() } glow(ctx, c[0], c[1], r * 1.9, white, 0.8 * burst) }
        ctx.save(); ctx.translate(...P(0, 4)); ctx.scale(1, 0.16); glow(ctx, 0, 0, 230 * k, blue, 0.6 * pool); ctx.restore()      // on the steps
    }
    Lands.ringAt(ctx, P, k, o, spin, live ? on : 0)
    const crew = ["cap", "fair", "scholar", "staff"]; for (let i = 3; i >= 0; i--) {      // they come out one at a time, look around, and go down the far side of the dune
        const u = t - 15 - i * 2.3; if (u < 0) continue; const step = 26 * Math.min(u, 2.2) + (u > 6.5 - i * 0.6 ? 30 * (u - 6.5 + i * 0.6) : 0), stop = u > 2.2 && u < 6.5 - i * 0.6, X = -10 + step + i * -4, v = Math.max(-74, X < 40 ? 45 : X < 190 ? 45 - (X - 40) * 0.3 : -(X - 190) * 0.75); if (v <= -74) continue
        const Y = P(0, v)[1], a = ease(u, 0, 0.9); ctx.save(); ctx.globalAlpha = Math.min(1, 0.15 + a); folk(ctx, x + X * k, Y, k * 0.62 * [1.04, 0.96, 1, 1.12][i], o, { paint: Tales.paintTrooper, who: crew[i], patch: i ? undefined : [206, 62, 34] }, step * k, stop ? 0 : 1, 1, i * 0.27); ctx.restore(); if (a < 1) glow(ctx, x + X * k, Y - 26 * k, 40 * k, white, 0.9 * (1 - a))
    }
}
// ---- he would like his book back ----
function paintFace(ctx, S, o, t) {
    const s = S.s * 1.25, up = ease(t, 0, 7) * (1 - ease(t, 20, 26)), roar = ease(t, 9, 11) * (1 - ease(t, 17.5, 19.5)), sway = 6 * Math.sin(t * 0.8), lean = 26 * roar, x = S.x, P = (u, v) => [x + (u + (sway + lean) * v / 260) * s + 1.5 * roar * Math.sin(t * 31 + v), S.y - (v - 300 * (1 - up)) * s], A = mix(o.lit, o.hz, 0.22), B = mix(mix(o.lit, o.shade, 0.55), o.hz, 0.18), D = mix(mix(o.shade, o.dark, 0.55), o.hz, 0.12), sun = o.lightX > x ? 1 : -1, f = (c, p, a) => { ctx.fillStyle = rgb(c, a); Tales.lifePath(ctx, P, p) }, M = (u, v) => P(u * sun, v), j = 34 * roar
    for (let i = 0; i < 40; i++) { const q = (t * 0.33 + hash(i)) % 1, a = hash(i + 60) * 2 - 1, r = 10 + 26 * q, v = 20 + 250 * hash(i + 120) * (0.4 + q); if (v < 200 - r && Math.abs(a) * (120 + 90 * q) < 84 - r) continue      // behind the face
        ctx.fillStyle = rgb(mix(A, o.hz, 0.3), 0.3 * up * (1 - q)); const p = P(a * (120 + 90 * q), v); ctx.beginPath(); ctx.arc(p[0], p[1], r * s, 0, 6.3); ctx.fill() }
    f(A, [[-210, -30], [-170, 30, -132, 30, -108, 80 - j * 0.4], [-122, 130, -116, 190, -84, 228], [-50, 262, 50, 262, 84, 228], [116, 190, 122, 130, 108, 80 - j * 0.4], [132, 30, 170, 30, 210, -30]])
    ctx.fillStyle = rgb(B); Tales.lifePath(ctx, M, [[-210, -30], [-170, 30, -132, 30, -108, 80 - j * 0.4], [-122, 130, -116, 190, -84, 228], [-66, 246, -30, 254, -6, 254], [-40, 220, -52, 190, -46, 150], [-60, 110, -50, 60, -30, -30]])
    const brow = 10 * roar; for (const d of [-1, 1]) { f(D, [[d * 18, 160 - brow], [d * 34, 182 - brow * 0.4, d * 62, 184, d * 80, 168], [d * 70, 144, d * 34, 142, d * 18, 160 - brow]]); f(B, [[d * 10, 176 - brow * 1.6], [d * 36, 200 - brow, d * 70, 202, d * 92, 178], [d * 70, 190, d * 36, 188, d * 10, 176 - brow * 1.6]]); f(B, [[d * 60, 128], [d * 82, 112, d * 84, 90, d * 66, 70 - j * 0.5], [d * 68, 92, d * 66, 110, d * 60, 128]]) }
    f(B, [[-9, 166], [-14, 130, -26, 118, -22, 108], [-10, 102, 10, 102, 22, 108], [26, 118, 14, 130, 9, 166], [2, 140, -2, 140, -9, 166]]); f(D, [[-46, 78], [-30, 90 + 0.2 * j, 30, 90 + 0.2 * j, 46, 78], [44, 62 - 1.5 * j, 24, 48 - 2 * j, 0, 48 - 2 * j], [-24, 48 - 2 * j, -44, 62 - 1.5 * j, -46, 78]])
    if (roar > 0.05) for (const [y0, d, n] of [[84, -1, 6], [50 - 2 * j, 1, 5]]) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 11; f(A, [[u - 5, y0 + 2 * d * -1], [u, y0 + 13 * d], [u + 5, y0 + 2 * d * -1]]) }
    ctx.strokeStyle = rgb(mix(A, o.rim, 0.3), 0.55 * up); ctx.lineWidth = 1.6 * s; for (let i = 0; i < 22; i++) { const u = (hash(i) * 2 - 1) * 100, q = (t * 0.5 + hash(i + 9)) % 1, a = P(u, 240 - 230 * q), b = P(u * 1.05, 240 - 230 * q - 26); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke() }      // it pours all the time
}
function paintScarabs(ctx, S, o, t) {
    const k = S.k, v = 165 * k, head = S.head, g = x => crest(S.field, clamp(x, 0, S.W), [2, 3]), B = mix([26, 22, 34], o.dark, 0.3), shine = mix([70, 110, 120], o.dark, 0.3), all = [[], []]
    for (let i = 0; i < 260; i++) { const b = Math.pow(hash(i), 0.8) * 620, x = head - (190 + b + 14 * Math.sin(t * 3 + i)) * k; if (x < -9 || x > S.W + 9) continue; const w = 13 * Math.sin(Math.PI * clamp(b / 620 + 0.08, 0, 1)), y = g(x) + (hash(i + 400) * 26 - 3 - w * hash(i + 77) + 1.5 * Math.sin(t * 20 + i * 3)) * k, z = (3.6 + 2.2 * hash(i + 800)) * k; all[i % 7 ? 0 : 1].push([x, y, 1.35 * z, 0.8 * z]) }
    ovals(ctx, B, all[0]); ovals(ctx, shine, all[1])
    if (head > -60 * k && head < S.W + 80 * k) Tales.paintUnit(ctx, head, Object.assign({}, o, { k: k, dir: 1, go: 1, walked: t * v, ground: g }), { t: "person", e: { paint: Tales.paintHunter, who: "brother", run: 1 } }, 0)
}
// ---- he has been guarding it for seven hundred years, and could do with a chat ----
function paintKnight(ctx, S, o, t) {
    const { x, y, k } = S.a, P = (u, v) => [x + u * k, y - v * k], on = ease(t, 0, 4) * (1 - ease(t, 25, 29.5)), f2 = 0.88 + 0.12 * Math.sin(t * 6), g = ctx.createLinearGradient(0, P(0, 0)[1], 0, P(0, 92)[1]); g.addColorStop(0, rgb([255, 246, 206], on)); g.addColorStop(1, rgb([255, 198, 96], on)); poly(ctx, g, [P(-22, -14), P(-22, 92), P(22, 92), P(22, -14)]); glow(ctx, ...P(0, 46), 170 * k, [255, 200, 110], 0.55 * on * f2)
    for (let i = 0; i < 34 && t < 24; i++) { const q = (t * 0.55 + hash(i)) % 1; ctx.fillStyle = rgb(mix(o.lit, o.hz, 0.2), 0.5 * on * (1 - q)); const p = P((hash(i + 30) * 2 - 1) * 128, 246 - 240 * q * q); ctx.fillRect(p[0], p[1], (1.6 + 2 * hash(i + 60)) * k, (3 + 9 * q) * k) }      // dust, from up there
    const a = ease(t, 5, 8) * (1 - ease(t, 20, 23)); if (a <= 0) return
    const X = 30 * (1 - a) - 2, wave = t > 9 && t < 19 ? Math.sin(t * 3.4) : 0, Q = (u, v) => P(X + u * 0.72, v * 0.72), f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, Q, p) }, M = Tales.tint(o, [170, 172, 176]), W = mix(Tales.tint(o, [236, 226, 204]), o.dark, 0.05), R = Tales.tint(o, [190, 50, 36]), l = (p, w, c) => Tales.stroke(ctx, Q, p, w * 0.72 * k, c); ctx.save(); poly(ctx, "rgba(0,0,0,0)", [P(0, 0)]); ctx.beginPath(); const c0 = P(-22, 92); ctx.rect(c0[0], c0[1], 44 * k, 110 * k); ctx.clip()
    l([[-5, 4], [-5, 34]], 8, M); l([[6, 4], [6, 34]], 8, M); f(W, [[-13, 14], [-11, 62], [11, 62], [14, 14]]); l([[0, 26], [0, 56]], 4, R); l([[-7, 46], [7, 46]], 4, R); l([[-10, 60], [-17, 42], [-13, 30]], 6, M); l([[-13, 34], [-13, 2]], 3, mix(M, [255, 255, 255], 0.3)); l([[-19, 32], [-7, 32]], 3, M); l([[10, 60], [17, 70], [18 + 5 * wave, 86]], 6, M); f(M, [[-8, 62], [-10, 74, -7, 86, 0, 87], [7, 86, 10, 74, 8, 62]]); f(Tales.tint(o, [196, 150, 118]), [[-5, 66], [-5, 77], [5, 77], [5, 66]]); f(mix([236, 232, 224], o.dark, 0.2), [[-6, 70], [-5, 54, 5, 54, 6, 70]]); ctx.restore()
}
// ---- the tall one is sure the way is the other ----
function machine(ctx, x, y, k, o, dir, tall, walked, go, act) {
    const a = 2 * Math.PI * walked / (40 * k), sw = Math.sin(a) * go
    if (tall) {
        const G = mix(Tales.tint(o, [232, 184, 84]), o.lit, 0.1), g2 = mix(G, o.dark, 0.4), P = (u, v) => [x + dir * u * k, y - (v + Math.abs(sw)) * k], l = (p, w, c) => Tales.stroke(ctx, P, p, w * k, c), f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, w = act * Math.sin(o.t * 7)
        for (const [d, c] of [[-1, g2], [1, G]]) { l([[0, 42], [5 * d * sw + 1, 22], [8 * d * sw, 4]], 6.5, c); l([[8 * d * sw - 1, 2], [8 * d * sw + 7, 2]], 4.4, c) } l([[1, 62], [10, 52 + 9 * act], [21, 56 + 22 * act + 7 * w]], 4.6, g2); f(G, [[-7, 40], [-7, 48], [-9, 66], [8, 66], [7, 48], [7, 40]]); f(g2, [[-6, 44], [-6, 49], [6, 49], [6, 44]]); l([[1, 66], [1, 71]], 3.6, g2); f(G, [[-6, 71], [-7, 82, -4, 86, 1, 86], [7, 86, 8, 80, 7, 71]]); Tales.disc(ctx, P, 5, 79, 2.1 * k, [255, 240, 190]); l([[1, 63], [9, 51 + 6 * act], [20, 50 + 16 * act - 7 * w]], 5, G); return
    }
    const W = mix(Tales.tint(o, [226, 226, 222]), [255, 255, 255], 0.1), w2 = mix(W, o.dark, 0.4), B = Tales.tint(o, [66, 104, 176]), hop = act * Math.abs(Math.sin(o.t * 8)) * 5, tilt = act * 0.12 * Math.sin(o.t * 8) + 0.1 * go, P = (u, v) => [x + dir * (u + v * tilt) * k, y - (v + hop) * k], l = (p, w, c) => Tales.stroke(ctx, P, p, w * k, c), f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }
    l([[-9, 3], [-6, 34]], 6, w2); f(W, [[-13, 9], [-14, 36], [14, 36], [12, 9]]); f(w2, [[-13, 9], [-14, 36], [-7, 36], [-8, 9]]); f(W, [[-13, 37], [-12, 53, 12, 53, 13, 37]]); f(B, [[-12, 37], [-12, 41], [13, 41], [13, 37]]); f(B, [[0, 18], [0, 31], [9, 31], [9, 18]]); Tales.disc(ctx, P, 6, 45, 3 * k, mix([190, 60, 40], o.dark, 0.1)); l([[8, 3], [5, 34]], 6.5, W); for (const u of [-9, 8]) l([[u - 5, 2.6], [u + 6, 2.6]], 5, w2)
}
// the tall one and the other, in units from the left of a screen that wide: a, b; which way they face, if they walk, if they talk
const MACHINES_APART = 940      // 790 at most, and room for both
function machinesAt(W, t) {
    const v = DROIDS, meet = 0.36 * W / v; let a, b, da = 1, ga = 1, gb = 1, act = 0
    if (t < meet) { a = 0.36 * W - (meet - t) * v; b = a - 62 } else if (t < meet + 9) { a = 0.36 * W; b = a - 62; ga = gb = 0; act = 1; da = -1 } else { const q = t - meet - 9; b = 0.36 * W - 62 + q * v * 0.95; const off = 5.5, home = Math.min(q, off); if (q < off) { a = 0.36 * W - home * v * 0.8 - 0; da = -1 } else { const p = q - off; ga = p < 2 ? 0 : 1; da = p < 1 ? -1 : 1; a = 0.36 * W - off * v * 0.8 + Math.max(0, p - 2) * v * 1.15 } }
    return { a: a, b: b, da: da, db: 1, ga: ga, gb: gb, act: act }
}
function paintMachines(ctx, S, o) {
    const k = S.k * 1.05, { a, b, da, db, ga, gb, act } = S.two, g = x => crest(S.field, clamp(x, 0, S.W), [2, 3]), X = a * S.k, Y = b * S.k, talk = act * (Math.sin(o.t * 1.3) > 0 ? 1 : 0.1), beep = act * (Math.sin(o.t * 1.3) > 0 ? 0 : 1)
    machine(ctx, Y, g(Y), k, o, db, false, Y, gb, beep); machine(ctx, X, g(X), k, o, da, true, X, ga, talk)
}
function paintCrawler(ctx, S, o, t) {      // a shop, a workshop and a home, on tracks
    const s = S.s * 0.86, x = S.x, g = u => crest(S.field, clamp(u, 0, S.W), [2]), y = Math.max(...[-120, -60, 0, 60, 120].map(d => g(x + d * s))) + 4 * s, h = (g(x - 110 * s) - g(x + 110 * s)) / (220 * s), P = (u, v) => [x + (u + v * clamp(h, -0.08, 0.08)) * s, y - (v - u * clamp(h, -0.08, 0.08)) * s + 0.8 * s * Math.sin(t * 9)], c = rockOf(o, [156, 100, 70], 0.24), [A, B, D] = c, f = (q, p) => { ctx.fillStyle = rgb(q); Tales.lifePath(ctx, P, p) }, l = (p, w, q) => Tales.stroke(ctx, P, p, w * s, q), N = clamp((o.dim - 0.3) / 0.25, 0, 1)
    for (let i = 0; i < 16; i++) { const q = (t * 0.4 + hash(i)) % 1; ctx.fillStyle = rgb(mix(o.lit, o.hz, 0.45), 0.34 * (1 - q)); const p = P(110 + 60 * q, 6 + 26 * q * hash(i + 5)); ctx.beginPath(); ctx.arc(p[0], p[1], (6 + 18 * q) * s, 0, 6.3); ctx.fill() }
    f(B, [[-150, 26], [-112, 118], [118, 118], [128, 26]]); f(A, [[-150, 26], [-112, 118], [-84, 118], [-104, 26]]); f(mix(A, B, 0.45), [[-104, 26], [-84, 118], [118, 118], [128, 26]]); f(A, [[-112, 118], [-108, 126], [112, 126], [118, 118]]); for (const v of [48, 72, 96]) l([[-96 + (v - 26) * 0.2, v], [124, v]], 2, B); for (const u of [-40, 10, 60, 100]) l([[u, 28], [u + 2, 116]], 2, B); f(D, [[-30, 78], [-30, 92], [-4, 92], [-4, 78]]); f(D, [[40, 54], [40, 68], [58, 68], [58, 54]])
    for (let i = 0; i < 5; i++) { ctx.fillStyle = rgb(N > 0.05 || i % 2 ? [255, 214, 130] : D, 0.9); const p = P(-122 + i * 2.2, 84 + i * 6); ctx.fillRect(p[0], p[1], 3.4 * s, 3.4 * s) } if (N > 0.05) { glow(ctx, ...P(-132, 60), 70 * s, [255, 196, 110], 0.7 * N); glow(ctx, ...P(-16, 84), 34 * s, [255, 196, 110], 0.5 * N) }
    for (const [a, b] of [[-132, -52], [-34, 38], [54, 124]]) { f(D, [[a, 6], [a + 4, 30], [b - 4, 30], [b, 6], [b - 8, -4], [a + 8, -4]]); for (let u = a + 10; u < b - 6; u += 15) Tales.disc(ctx, P, u, 9, 5.4 * s, B); for (let u = a; u < b - 6; u += 11) { const q = a + ((u - a - t * 17 / 0.86) % (b - a) + (b - a)) % (b - a); l([[q, 29], [q + 4, 32]], 3, B) } }
}
function rockOf(o, c, haze) { const t = mix(Tales.tint(o, c), o.lit, 0.25), s = mix(mix(t, o.shade, 0.55), o.dark, 0.1); return [mix(t, o.hz, haze), mix(s, o.hz, haze), mix(mix(s, o.dark, 0.5), o.hz, haze)] }
// ---- where there is no water one makes do ----
function paintCrabShip(ctx, S, o, t) {
    const s = S.s * 0.92, x = S.x, g = u => crest(S.field, clamp(u, 0, S.W), [2]), y = Math.max(...[-110, -55, 0, 55, 110].map(d => g(x + d * s))) - 2 * s, roll = 0.025 * Math.sin(t * 1.1), P = (u, v) => [x + (u * Math.cos(roll) + v * Math.sin(roll)) * s, y - (v + 16 - u * Math.sin(roll) + 1.6 * Math.sin(t * 2.3)) * s], [A, B, D] = rockOf(o, [92, 70, 60], 0.2), f = (q, p, a) => { ctx.fillStyle = rgb(q, a); Tales.lifePath(ctx, P, p) }, l = (p, w, q) => Tales.stroke(ctx, P, p, w * s, q), C = mix(mix([54, 46, 50], o.dark, 0.2 + 0.3 * o.dim), o.hz, 0.2), c2 = mix(C, o.lit, 0.2), N = clamp((o.dim - 0.3) / 0.25, 0, 1)
    for (const [u, h] of [[-78, 178], [4, 210], [80, 170]]) { l([[u, 40], [u, h]], 4.4, B); for (const [v, w, q] of [[0.36, 40, 0.3], [0.66, 32, 0.24]]) { const a = v * h, b = a + q * h; f(C, [[u - w + 6, a], [u - w * 0.4, a + 8, u + w * 0.6, a + 8, u + w + 8, a], [u + w + 20, a + (b - a) * 0.4, u + w + 12, a + (b - a) * 0.8, u + w * 0.8, b], [u + w * 0.3, b - 3, u - w * 0.4, b - 3, u - w * 0.7, b], [u - w + 14, a + (b - a) * 0.6, u - w + 10, a + (b - a) * 0.3, u - w + 6, a]]); f(c2, [[u + w + 8, a], [u + w + 20, a + (b - a) * 0.4, u + w + 12, a + (b - a) * 0.8, u + w * 0.8, b], [u + w * 0.7, a + (b - a) * 0.6, u + w * 0.9, a + (b - a) * 0.3, u + w + 8, a]]); l([[u - w * 0.8, b], [u + w * 0.9, b]], 2.6, B) } }
    l([[118, 56], [172, 88]], 4, B); l([[170, 86], [80, 168]], 1.6, B); l([[-118, 74], [-78, 176]], 1.6, B); Tales.flag(ctx, P, o, 4, 224, 28, 16, C, true); l([[4, 208], [4, 226]], 2.4, B)
    f(A, [[-134, 84], [-126, 40, -112, 14, -96, 4], [90, 4], [112, 18, 126, 40, 136, 66], [100, 52, 40, 44, -60, 48], [-66, 62], [-98, 66], [-104, 84]]); f(B, [[-118, 26], [-110, 12, -104, 8, -96, 4], [90, 4], [104, 12, 112, 22, 118, 32], [60, 22, -60, 20, -118, 26]]); for (let u = -84; u < 100; u += 22) f(D, [[u, 30], [u, 38], [u + 9, 38], [u + 9, 30]]); for (const u of [-126, -114]) f(N > 0.05 ? mix(D, [150, 240, 170], N) : D, [[u, 64], [u, 74], [u + 8, 74], [u + 8, 64]]); if (N > 0.05) { glow(ctx, ...P(-118, 70), 44 * s, [130, 230, 160], 0.7 * N); glow(ctx, ...P(136, 72), 34 * s, [130, 230, 160], 0.7 * N) }
    const R = mix(mix(Tales.tint(o, [206, 92, 58]), o.lit, 0.1), o.hz, 0.12), r2 = mix(R, o.dark, 0.35), crabs = [[], []]; ctx.strokeStyle = rgb(r2); ctx.lineWidth = 1.3 * s
    for (let i = 0; i < 90; i++) {      // hundreds of them, all agreed on where to go
        const u = (hash(i) * 2 - 1) * 128, X = x + (u + 3 * Math.sin(t * 5 + i)) * s, Y = g(X) + (-13 + 17 * hash(i + 200) + 1.4 * Math.abs(Math.sin(t * 9 + i * 2))) * s, z = (4.2 + 2 * hash(i + 300)) * s; ctx.beginPath(); for (const d of [-1, 1]) for (const q of [0.6, 1.2]) { ctx.moveTo(X, Y); ctx.lineTo(X + d * z * 1.7, Y - z * 0.5 * q); ctx.lineTo(X + d * z * (2.1 + 0.3 * Math.sin(t * 14 + i + q)), Y + z * 0.9) } ctx.stroke(); crabs[i % 3 ? 0 : 1].push([X, Y, 1.3 * z, 0.8 * z]) }
    ovals(ctx, r2, crabs[1]); ovals(ctx, R, crabs[0])
}
// ---- somebody has to keep watch: all of them do ----
function paintMeerkats(ctx, S, o, t) {
    const k = S.k, C = mix(Tales.tint(o, [196, 156, 108]), o.lit, 0.1), D = mix(C, o.dark, 0.4), dash = 24.5
    ;[[-118, 1, 0.9], [-78, 3.2, 1.06], [-44, 2.2, 0.94], [0, 0, 1.16], [36, 4, 0.7], [62, 4.6, 0.66], [112, 2.8, 1]].forEach(([u, late, z], i) => {
        const up = ease(t, late + 1, late + 1.7) * (1 - ease(t, dash + 0.06 * i, dash + 0.3 + 0.06 * i)); if (up <= 0) return
        const X = S.x + u * k, y = crest(S.field, X, [2, 3]) + 2 * k, d = t > 21 ? -1 : Math.sin(Math.floor(t / 2.6) * 1.9 + (i % 3 ? 0 : 1)) > 0 ? 1 : -1, q = k * z, P = (a, b) => [X + d * a * q, y - (b - 46 * (1 - up)) * q], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }
        ctx.save(); ctx.beginPath(); ctx.rect(X - 40 * q, y - 80 * q, 80 * q, 80 * q); ctx.clip(); Tales.stroke(ctx, P, [[-5, 4], [-14, 2], [-22, 5]], 3.2 * q, D); f(C, [[-7, 0], [-10, 14, -8, 28, -5, 38], [5, 38], [9, 26, 9, 12, 7, 0]]); f(D, [[-7, 0], [-10, 14, -8, 28, -5, 38], [-1, 38], [-4, 20, -3, 8, -2, 0]])
        Tales.stroke(ctx, P, [[4, 32], [9, 24], [5, 19]], 3.4 * q, D); f(C, [[-6, 38], [-7, 50, 0, 53, 5, 50], [9, 47, 13, 45, 15, 43], [13, 39, 6, 38, 4, 36]]); Tales.disc(ctx, P, -4, 50, 2.4 * q, D); Tales.disc(ctx, P, 5, 46, 2.4 * q, mix([40, 28, 24], o.dark, 0.3)); Tales.disc(ctx, P, 15, 43, 1.5 * q, o.dark); ctx.restore()
        f(mix(o.lit, o.shade, 0.35), [[-15, -3], [-10, 5, 10, 5, 15, -3]])      // the edge of the burrow
    })
}
function paintJerboas(ctx, S, o, t) {
    const k = S.k, C = mix(Tales.tint(o, [206, 164, 118]), o.lit, 0.15), D = mix(C, o.dark, 0.35), W = mix(C, [255, 246, 226], 0.4)
    ;[[0, 1], [-74, 0.86], [-128, 0.94], [-210, 0.8]].forEach(([d, z], i) => {
        const u = S.u - 60 + d, a = S.wait >= 0 ? 0 : (u / 74 + i * 0.37) % 1, h = S.wait >= 0 ? 0 : 30 * Math.sin(Math.PI * ((a + 1) % 1)), X = u * k; if (X < -60 * k || X > S.W + 60 * k) return
        const y = crest(S.field, X, [2, 3]), q = k * z * 1.15, r = S.wait >= 0 ? 0.25 : 0.5 * Math.cos(Math.PI * a), dir = S.wait > 2 + i * 0.4 && S.wait < 4.4 ? -1 : 1, P = (m, n) => [X + dir * (m * Math.cos(r) - n * Math.sin(r)) * q, y - (h + 9 + m * Math.sin(r) + n * Math.cos(r)) * q], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, G = (m, n) => [X + dir * m * q, y - n * q]
        Tales.stroke(ctx, P, [[-8, 3], [-24, 6], [-38, 16 + 3 * Math.sin(t * 9 + i)]], 2.2 * q, D); Tales.disc(ctx, P, -40, 18, 3.6 * q, W); if (h < 4) Tales.stroke(ctx, G, [[-3, 10], [-9, 5], [2, 1]], 3 * q, D); else Tales.stroke(ctx, P, [[-4, 2], [-12, -5], [-20, -9]], 3 * q, D)
        f(C, [[-11, 1], [-12, 13, -2, 18, 8, 15], [18, 14, 21, 8, 18, 5], [10, 0, -4, -4, -11, 1]]); f(W, [[-6, -1], [2, -2, 10, 1, 15, 4], [8, 5, 0, 4, -6, -1]]); for (const e of [6, 10]) Tales.limb(ctx, P, [[e, 14], [e - 2, 22], [e - 5, 28]], 4.4, 3, q, e === 6 ? D : C); Tales.disc(ctx, P, 14, 10.5, 1.9 * q, o.dark)
    })
}
// ---- pink, for as long as they like ----
function paintFlamingos(ctx, S, o, t) {
    const s = S.s, C = mix(mix(Tales.tint(o, [236, 150, 138]), o.lit, 0.08), o.hz, 0.08), D = mix(C, o.dark, 0.3), R = mix(Tales.tint(o, [206, 84, 72]), o.hz, 0.08)
    for (let i = 0; i < 13; i++) {
        const z = 0.62 + 0.22 * hash(i + 5), late = i * 0.32, tx = (-150 + i * 25 + 12 * hash(i)) * s, land = clamp((t - late) / 6.5, 0, 1), go = clamp((t - 31 - late * 0.7) / 8, 0, 1), dy = (i % 3) * 5 * s, l = 1 - Math.pow(1 - land, 1.7), x = S.x + tx - 470 * s * (1 - l) + 520 * s * Math.pow(go, 1.6), alt = (260 * Math.pow(1 - land, 1.5) + 300 * Math.pow(go, 1.7)) * s, air = land < 1 ? 1 - ease(land, 0.86, 1) : ease(go, 0, 0.06), y = S.y + dy - alt, k = s * z
        if ((land <= 0 || go >= 1)) continue
        const P = (a, b) => [x + a * k, y - b * k], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, l2 = (p, w, c) => Tales.stroke(ctx, P, p, w * k, c), eat = (1 - air) * ease(Math.sin(t * 0.7 + i * 1.9), -0.1, 0.5), b = 44
        if (air < 0.5) { l2([[-2, b], [-3, 20], [-2, 0]], 2.6, D); if (i % 4) l2([[3, b], [4 + 3 * Math.sin(t + i), 20], [4, 0]], 2.6, R); else l2([[3, b], [9, 30], [0, 26]], 2.6, R); ctx.globalAlpha = 0.25; f(C, [[-9, -2], [-6, -18], [8, -18], [9, -2]]); ctx.globalAlpha = 1 } else l2([[-12, b], [-46, b - 4]], 3, R)
        f(C, [[-24, b + 1], [-14, b + 14, 6, b + 15, 14, b + 6], [12, b - 6, -8, b - 8, -24, b + 1]]); const n = air > 0.5 ? [[12, b + 4], [30, b + 9], [48, b + 9]] : eat > 0.5 ? [[11, b + 5], [24, b + 6], [24, 20], [22, 7]] : [[11, b + 5], [22, b + 16], [14, b + 30], [21, b + 42]]; Tales.limb(ctx, P, n, 6, 4.6, k, C); const h = n[n.length - 1]; Tales.disc(ctx, P, h[0], h[1], 4.2 * k, C); l2([[h[0] + 2, h[1]], [h[0] + 8, h[1] - 3], [h[0] + 7, h[1] - 8]], 3.2, mix([44, 34, 36], o.dark, 0.3))
        if (air > 0.02) { const w = Math.sin(t * 8 + i * 1.3) * air; f(R, [[-14, b + 6], [-10, b + 6 + 34 * w, -16, b + 6 + 44 * w, -30, b + 4 + 54 * w], [-22, b + 26 * w, -2, b + 20 * w, 6, b + 8]]); l2([[-28, b + 4 + 50 * w], [-17, b + 2 + 26 * w]], 3, o.dark) }
    }
}
// ---- as every morning for five thousand years ----
function paintBaboons(ctx, S, o, t) {
    const k = S.k, C = mix(Tales.tint(o, [128, 108, 92]), o.lit, 0.08), D = mix(C, o.dark, 0.4), M = mix(C, [230, 214, 190], 0.22), F = Tales.tint(o, [178, 104, 92]), sun = o.lightX > S.x ? 1 : -1
    ;[[-140, 1], [-84, 1.12], [-26, 0.96], [30, 1.06], [78, 0.62], [128, 1]].forEach(([u, z], i) => {
        const X = S.x + u * k, y = crest(S.field, X, [2, 3]) + 2 * k, a = clamp(Math.sin(t * 1.15 - i * 0.55), 0, 1) * ease(t, 5, 7) * (1 - ease(t, 22, 24)), q = k * z, vis = Math.min(ease(t, i * 0.4, i * 0.4 + 1.2), 1 - ease(t, 28 + i * 0.1, 29.2 + i * 0.1)), P = (m, n) => [X + sun * m * q, y - (n - 72 * (1 - vis)) * q], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }
        if (vis <= 0) return; ctx.save(); ctx.beginPath(); ctx.rect(X - 60 * q, y - 130 * q, 120 * q, 130 * q); ctx.clip()      // they come up from the other side of the crest
        Tales.stroke(ctx, P, [[-14, 6], [-30, 4], [-40, 12]], 3.6 * q, D); Tales.limb(ctx, P, [[4, 40], [14, 28 + 32 * a], [22, 10 + 66 * a]], 7, 5, q, D); f(C, [[-18, 0], [-22, 18, -16, 36, -8, 46], [8, 48], [14, 34, 14, 14, 18, 0]]); f(D, [[-2, 0], [2, 12, 12, 16, 20, 2], [20, 0]]); f(M, [[-14, 30], [-18, 50, -8, 64, 4, 63], [14, 60, 14, 44, 8, 32], [0, 28, -8, 28, -14, 30]])
        const n = 6 * a; f(C, [[0, 50 + n], [0, 62 + n, 8, 66 + n, 14, 62 + n], [20, 58 + n, 28, 55 + n, 30, 51 + n], [28, 46 + n, 16, 46 + n, 8, 45 + n]]); f(F, [[14, 60 + n], [22, 57 + n, 29, 54 + n, 30, 51 + n], [24, 49 + n, 16, 52 + n, 14, 60 + n]]); Tales.disc(ctx, P, 14, 58 + n, 1.8 * q, o.dark); Tales.limb(ctx, P, [[0, 42], [12, 24 + 36 * a], [20, 6 + 74 * a]], 7.6, 5.4, q, C); ctx.restore()
    })
}
function paintBats(ctx, S, o, t) {
    const s = S.s, C = mix([20, 16, 22], o.lit, 0.55 * clamp((o.dim - 0.3) / 0.25, 0, 1)), B = mix(C, o.hz, 0.25)      // darker than a bright sky, paler than a dark one
    for (let i = 0; i < 130; i++) {
        const u = t - i * 0.12; if (u <= 0 || u > 8.6) continue; const q = u / 8.6, a = i * 2.4 + u * 1.7, w = 20 + 110 * q, x = S.x + (760 * Math.pow(q, 1.35) + w * Math.cos(a) * Math.min(1, u)) * s, y = S.y - (330 * Math.pow(q, 0.85) + 0.55 * w * Math.sin(a * 1.3) * Math.min(1, u)) * s, z = (4.5 + 5 * Math.sin(Math.PI * Math.min(1, q + 0.25)) + 3 * hash(i)) * s, f = Math.sin(t * 19 + i * 2)
        ctx.fillStyle = rgb(i % 3 ? C : B, Math.min(1, (1 - q) * 5)); ctx.beginPath(); ctx.moveTo(x, y - 0.25 * z); ctx.lineTo(x + 0.7 * z, y - (0.3 + 0.6 * f) * z); ctx.lineTo(x + 1.7 * z, y + (0.1 - 0.7 * f) * z); ctx.lineTo(x + 0.8 * z, y + (0.35 - 0.3 * f) * z); ctx.lineTo(x, y + 0.5 * z); ctx.lineTo(x - 0.8 * z, y + (0.35 - 0.3 * f) * z); ctx.lineTo(x - 1.7 * z, y + (0.1 - 0.7 * f) * z); ctx.lineTo(x - 0.7 * z, y - (0.3 + 0.6 * f) * z); ctx.closePath(); ctx.fill()
    }
}
// ---- what is essential is invisible to the eye ----
function paintPrince(ctx, S, o, t) {
    const k = S.k, on = ease(t, 0, 3) * (1 - ease(t, 36, 39.5)), y = S.y, x = S.x, P = (u, v) => [x + u * k, y - v * k], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, l = (p, w, c) => Tales.stroke(ctx, P, p, w * k, c), tw = 0.75 + 0.25 * Math.sin(t * 2.3), laugh = t > 17 && t < 31 ? ease(t, 17, 18) * (1 - ease(t, 30, 31)) : 0, star = P(112, 300), G = [255, 226, 150]
    glow(ctx, star[0], star[1], (54 + 34 * laugh * tw) * k, G, on * (0.55 + 0.35 * tw)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.1, r = (i % 2 ? 8 : 20 + 7 * laugh * tw) * k; ctx.strokeStyle = rgb([255, 244, 214], on); ctx.lineWidth = 2.2 * k; ctx.beginPath(); ctx.moveTo(star[0] - r * Math.cos(a), star[1] - r * Math.sin(a)); ctx.lineTo(star[0] + r * Math.cos(a), star[1] + r * Math.sin(a)); ctx.stroke() }
    for (let i = 0; i < 7; i++) { const q = (t * 0.22 + i / 7) % 1, p = P(112 - 30 * q - 8 * Math.sin(i * 2 + t), 284 - 180 * q); ctx.fillStyle = rgb(G, 0.8 * laugh * Math.sin(Math.PI * q)); ctx.beginPath(); ctx.arc(p[0], p[1], 2.4 * k, 0, 6.3); ctx.fill() }      // five hundred million little bells
    ctx.save(); ctx.beginPath(); ctx.rect(x - 90 * k, y - 170 * k, 220 * k, 173 * k); ctx.clip(); ctx.translate(0, 112 * k * (1 - on)); const A = mix(Tales.tint(o, [92, 150, 128]), [140, 190, 170], 0.25), a2 = mix(A, o.dark, 0.35), H = mix(Tales.tint(o, [236, 190, 90]), [255, 220, 130], 0.3), K = mix(Tales.tint(o, [232, 184, 148]), [255, 220, 190], 0.15), w = 5 * Math.sin(t * 2.6), R = mix(Tales.tint(o, [240, 176, 70]), [255, 200, 90], 0.3), wave = laugh * 7 * Math.sin(t * 6)
    f(a2, [[-14, 0], [-13, 34], [-1, 34], [-1, 0]]); f(A, [[1, 0], [0, 34], [12, 34], [13, 0]]); f(A, [[-12, 30], [-14, 50, -10, 62, -6, 65], [6, 65], [10, 60, 13, 48, 12, 30]]); l([[-7, 60], [-14, 46], [-10, 34]], 6, a2); if (laugh) l([[6, 60], [17, 68], [22 + wave, 84]], 6, A); else l([[6, 60], [13, 46], [9, 34]], 6, A); for (const [u, v, n] of [[-6, 63, 0], [-6, 58, 1]]) f(R, [[u, v + 4], [-24, 70 - n * 4, -36, 62 + w, -52, 68 + w - n * 9], [-38, 56 + w - n * 6, -24, 60 - n * 6, u, v - 3]]); l([[-7, 64], [8, 64]], 7, R)
    Tales.disc(ctx, P, 1, 77, 10 * k, K); f(H, [[11, 80], [14, 94, 2, 98, -4, 94], [-14, 94, -15, 80, -10, 72], [-7, 80, 2, 84, 11, 80]]); for (const [u, v] of [[-10, 94], [-1, 99], [9, 95], [-15, 85]]) f(H, [[u - 4, v - 6], [u + (u < 0 ? -4 : 3), v + 5], [u + 5, v - 5]])
    const X = Tales.tint(o, [206, 112, 56]), x2 = mix(X, o.dark, 0.35), up = 3 * laugh; f(X, [[36, 0], [32, 18, 38, 34, 48, 38], [58, 36, 62, 18, 62, 0]]); f(x2, [[36, 4], [20, 0, 16, 14, 24, 26], [30, 24, 28, 12, 40, 10]]); f(X, [[42, 34 + up], [42, 48 + up, 52, 52 + up, 58, 48 + up], [64, 44 + up, 72, 42 + up, 75, 40 + up], [70, 34 + up, 58, 33 + up, 50, 32 + up]]); f(X, [[43, 46 + up], [42, 62 + up], [51, 51 + up]]); f(x2, [[51, 49 + up], [54, 62 + up], [58, 48 + up]]); Tales.disc(ctx, P, 60, 43.5 + up, 1.8 * k, o.dark); Tales.disc(ctx, P, 75, 40 + up, 2 * k, o.dark); ctx.restore()
}
// ---- something very old, and perfectly straight ----
function paintMonolith(ctx, S, o, t) {
    const k = S.k, x = S.x, y = S.y, on = ease(t, 0, 5) * (1 - ease(t, 33, 37.5)), P = (u, v) => [x + u * k, y - v * k], B = [12, 11, 16]; ctx.save(); ctx.beginPath(); ctx.rect(x - 150 * k, y - 320 * k, 300 * k, 323 * k); ctx.clip(); ctx.translate(0, 180 * k * (1 - on)); glow(ctx, ...P(0, 176), 120 * k, [255, 236, 200], 0.5 * ease(t, 10, 14) * (1 - ease(t, 30, 33))); poly(ctx, rgb(B), [P(-27, -4), P(-27, 172), P(27, 172), P(27, -4)]); poly(ctx, rgb(mix(B, o.rim, 0.28)), [P(27, -4), P(27, 172), P(33, 169), P(33, -1)]); ctx.restore()      // out of the sand, and back
    const D = mix([58, 42, 40], o.dark, 0.35), d2 = mix(D, o.dark, 0.5);
    [[-250, 1, 0], [-190, 1, 1], [250, -1, 2], [190, -1, 3]].forEach(([u0, dir, i]) => {      // they have not seen anything of the kind
        const near = 62 + (i % 2 ? 0 : 58), come = ease(t, 3 + i * 0.5, 11 + i * 0.6), leave = ease(t, 31 + i * 0.2, 36.5), u = -dir * (near + (Math.abs(u0) + 60 - near) * (1 - come * (1 - leave))), vis = Math.min(ease(t, 2.4, 5), 1 - ease(t, 34.5, 36.5)); if (vis <= 0) return      // up from behind the dune
        const mov = Math.max(0, Math.sin(Math.PI * clamp((t - 3 - i * 0.5) / 8, 0, 1))) + (t > 31 && t < 36.5 ? 1 : 0), hop = Math.abs(Math.sin(t * (4 + i * 0.3) + i)) * (t > 13 && t < 21 ? 13 : 0) + 3 * mov * Math.abs(Math.sin(t * 7 + i)), touch = i === 1 ? ease(t, 12, 13.5) * (1 - ease(t, 20, 21)) : 0, X = x + u * k, g = crest(S.field, X, [2, 3]), throwing = i === 0 ? ease(t, 21.4, 22) * (1 - ease(t, 24, 25)) : 0, arm = t > 13 && t < 21 && i !== 1 ? 0.5 + 0.5 * Math.sin(t * 8 + i * 2) : Math.max(touch * 0.7, throwing), Q = (m, n) => [X + (t > 31.5 ? -dir : dir) * m * k, g - (n + hop - 72 * (1 - vis)) * k], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, Q, p) }, st = 6 * mov * Math.sin(t * 7 + i)
        ctx.save(); ctx.beginPath(); ctx.rect(X - 60 * k, g - 200 * k, 120 * k, 204 * k); ctx.clip(); Tales.limb(ctx, Q, [[-10, 22], [-14 - st, 12], [-10 - st, 0]], 9, 6, k, d2); Tales.limb(ctx, Q, [[-6, 22], [-2 + st, 12], [-4 + st, 0]], 10, 6.4, k, D); Tales.limb(ctx, Q, [[8, 44], [16, 26 + 26 * arm], [18 + 6 * arm, 6 + 62 * arm]], 7, 5, k, d2); f(D, [[-16, 18], [-20, 36, -8, 54, 8, 54], [18, 50, 14, 34, 4, 22], [-2, 14, -12, 12, -16, 18]]); f(D, [[4, 48], [2, 62, 12, 68, 20, 63], [28, 58, 30, 50, 24, 47], [16, 44, 8, 44, 4, 48]]); f(mix(D, [220, 170, 140], 0.3), [[19, 60], [27, 57, 29, 51, 24, 48], [18, 50, 17, 55, 19, 60]]); Tales.limb(ctx, Q, [[6, 46], [18, 30 + 24 * arm], [24 + 8 * arm, 4 + 60 * arm]], 7.6, 5.4, k, D); ctx.restore()
    })
    if (t > 21.8 && t < 32) { const q = (t - 21.8) / 10.2, p = P(-118 + 180 * q, 80 + 560 * q * (1.5 - 0.5 * q)), a = t * (7 - 5 * q); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a); ctx.globalAlpha = 1 - ease(q, 0.86, 1); const c = mix([238, 228, 206], o.dark, 0.4 * o.dim), r = 15 * k * (1 - 0.35 * q); ctx.strokeStyle = ctx.fillStyle = rgb(c); ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke(); for (const d of [-1, 1]) for (const e of [-1, 1]) { ctx.beginPath(); ctx.arc(d * r, e * 2.6 * k, 3.4 * k, 0, 6.3); ctx.fill() } ctx.restore() }      // and four million years go by
}
// ---- larger than it looks ----
function paintBox(ctx, S, o, t) {
    const k = S.k, x = S.x, y = S.y, busy = t < 6 || t > 23 ? 1 : 0, P = (u, v) => [x + u * k, y - v * k], box = (c, u0, u1, v0, v1) => { ctx.fillStyle = rgb(c); const p = P(u0, v1); ctx.fillRect(p[0], p[1], (u1 - u0) * k, (v1 - v0) * k) }, B = mix(Tales.tint(o, [38, 78, 140]), [50, 96, 170], 0.35), b2 = mix(B, o.dark, 0.4), L = mix([250, 240, 206], o.dark, 0.05), lamp = busy ? 0.5 + 0.5 * Math.sin(t * 6.2832 / 2 * 1.0) : 0.15, open = ease(t, 8, 9) * (1 - ease(t, 20, 21)), lx = o.lightX > x ? 1 : -1
    ctx.save(); ctx.translate(...P(0, 60)); ctx.rotate(S.tilt); ctx.translate(-x, 60 * k - y); box(b2, -34, 34, -5, 4); box(B, -30, 30, 2, 118); box(b2, lx > 0 ? -30 : 24, lx > 0 ? -24 : 30, 2, 118); box(b2, -34, 34, 108, 120); box(L, -24, 24, 111, 117); box(B, -30, 30, 120, 125); box(B, -24, 24, 125, 130); box(b2, -4, 4, 130, 134); box(mix(L, [255, 255, 255], lamp), -3, 3, 134, 142); glow(ctx, ...P(0, 139), 62 * k, [214, 234, 255], 0.9 * lamp)
    for (const u of [-21, 3]) { box(L, u, u + 18, 84, 102); box(B, u + 5.2, u + 6.8, 84, 102); box(B, u + 11.2, u + 12.8, 84, 102); box(B, u, u + 18, 92, 94); for (const v of [10, 35, 60]) box(b2, u, u + 18, v, v + 19) } box(b2, -1, 1, 4, 106)
    if (open > 0) { box([255, 226, 160], 1, 1 + 22 * open, 4, 106); glow(ctx, ...P(12, 50), 110 * k, [255, 214, 140], 0.6 * open); box(b2, 1 + 22 * open, 1 + 22 * open + 6 * open, 2, 107) } ctx.restore()
    if (t > 9 && t < 20) {      // a look around, wrong planet, wrong century
        const out = 40 * ease(t, 9.2, 11.4) * (1 - ease(t, 17, 19.4)), dir = t > 17 || t > 13 && t < 15 ? -1 : 1, X = x + (14 + out) * k, g = y - 3 * k * (1 - out / 40), st = (t < 11.4 || t > 17) ? 6 * Math.sin(t * 7) : 0, Q = (m, n) => [X + dir * m * k * 0.96, g - n * k * 0.96], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, Q, p) }, l = (p, w, c) => Tales.stroke(ctx, Q, p, w * k, c), C = Tales.tint(o, [112, 72, 48]), c2 = mix(C, o.dark, 0.4), sk = Tales.tint(o, [214, 164, 130]), al = Math.min(ease(t, 9, 9.6), 1 - ease(t, 19.2, 20)); ctx.globalAlpha = al
        l([[-3, 24], [-4 - st, 2]], 6.4, o.dark); l([[4, 24], [4 + st, 2]], 6.4, o.dark); f(c2, [[-7, 64], [-14, 40, -14, 24, -15, 12], [0, 12], [2, 50]]); f(C, [[-6, 68], [-9, 48, -9, 28, -10, 12], [11, 12], [10, 32, 9, 54, 6, 68]]); l([[2, 62], [12, 50], [t > 11.4 && t < 17 ? 18 : 12, t > 11.4 && t < 17 ? 66 : 38]], 5.4, C); l([[1, 66], [2, 73]], 5, sk); Tales.disc(ctx, Q, 2.4, 78, 6.4 * k, sk); f(mix([84, 56, 40], o.dark, 0.2), [[9, 82], [8, 93, -10, 92, -10, 78], [-9, 70, -5, 70, -3, 76], [0, 82, 4, 83, 9, 82]]); const H = [[190, 70, 48], [220, 170, 80], [120, 130, 90]]; [[-6, 66], [8, 66], [9, 52], [8, 38], [10, 24], [8, 12]].forEach((p, i, L) => { if (i) l([L[i - 1], p], 5, Tales.tint(o, H[i % 3])) }); ctx.globalAlpha = 1      // it is a very long scarf
    }
}

// ---- the landscapes answer whoever passes by. o.to: the side on which they are, -1 or 1 ----
function paintLizard(ctx, S, o, t) {      // the sand is hot: two feet at a time
    const k = S.k * 1.25, on = ease(t, 0, 0.8) * (1 - ease(t, 15, 15.7)), b = Math.floor(t * 1.7) % 2, d = o.to, C = mix(Tales.tint(o, [190, 140, 78]), o.lit, 0.1), D = mix(C, o.dark, 0.45), P = (u, v) => [S.x + d * u * k, S.y - v * k], l = (p, w, c) => Tales.stroke(ctx, P, p, w * k, c)
    behind(ctx, S.x, S.y, 45 * k, 26 * k, on); l([[-9, 7], [-22, 4], [-34, 7 + 3 * Math.sin(t * 3)]], 3, C); for (const [u, up] of [[-7, b], [8, 1 - b]]) { l([[u, 7], [u + 5, 5 + 7 * up], [u + 7, 1 + 12 * up]], 2.6, D) } Tales.limb(ctx, P, [[-11, 6], [0, 9], [12, 12]], 6.5, 6, k, C); for (const [u, up] of [[-9, 1 - b], [6, b]]) l([[u, 7], [u - 4, 5 + 6 * up], [u - 5, 1 + 11 * up]], 2.8, C); ctx.fillStyle = rgb(C); Tales.lifePath(ctx, P, [[9, 9], [10, 19, 17, 19, 25, 14], [25, 11, 17, 8, 9, 9]]); Tales.disc(ctx, P, 16, 15.5, 1.4 * k, o.dark); ctx.restore()
}
function paintCat(ctx, S, o, t) {      // it was sacred once, and has not forgotten
    const k = S.k, C = mix([34, 28, 34], o.dark, 0.3), walk = t < 5 ? 1 : t > 18 ? 1 : 0, u = t < 5 ? -90 + 18 * t : t > 18 ? 18 * (t - 18) * 1.2 : 0, X = S.x + u * k, y = crest(S.field, X, [2, 3]) + 1.5 * k, on = ease(t, 0, 1) * (1 - ease(t, 22.6, 23.8)), P = (a, b) => [X + a * k, y - b * k], f = (c, p) => { ctx.fillStyle = rgb(c); Tales.lifePath(ctx, P, p) }, l = (p, w) => Tales.stroke(ctx, P, p, w * k, C), G = Tales.tint(o, [226, 176, 80]); behind(ctx, X, y, 40 * k, 56 * k, on)
    let h = [18, 26], d = 1
    if (walk) { const a = t * 7; for (const [m, q] of [[-10, 0], [-7, 3.1], [9, 1.6], [12, 4.7]]) l([[m, 14], [m + 5 * Math.sin(a + q), 1]], 3.4); f(C, [[-14, 12], [-14, 23, 6, 21, 14, 23], [18, 18, 14, 12, 10, 11], [0, 9, -8, 10, -14, 12]]); l([[-13, 20], [-22, 28], [-20, 38 + 2 * Math.sin(t * 3)]], 3) }
    else { d = o.to; h = [5, 37]; f(C, [[-10, 0], [-13, 14, -4, 26, 0, 32], [8, 32], [10, 20, 10, 8, 10, 0]]); l([[-8, 2], [-20, 2], [-25, 8 + 5 * Math.max(0, Math.sin(t * 2.2))]], 3); Tales.stroke(ctx, P, [[1, 31], [8, 30]], 2.6 * k, G) }
    Tales.disc(ctx, P, h[0], h[1], 6.6 * k, C); for (const e of [-4, 3]) f(C, [[h[0] + e - 2.5, h[1] + 3], [h[0] + e, h[1] + 13], [h[0] + e + 3, h[1] + 3]]); Tales.disc(ctx, P, h[0] + d * 6, h[1] - 1.5, 2.8 * k, C); if (Math.sin(t * 1.3) > -0.9) Tales.disc(ctx, P, h[0] + d * 3, h[1] + 1, 1.5 * k, [214, 226, 110]); ctx.restore()
}
function paintChildren(ctx, S, o, t) {      // from the village, to see who it is
    const L = [[-26, 0.62, [70, 104, 140]], [14, 0.54, [190, 92, 58]], [58, 0.66, [214, 190, 130]], [96, 0.5, [110, 130, 84]]]
    L.forEach(([u, z, c], i) => { const t0 = t - i * 0.35, inn = ease(t0, 0, 3.4), out = ease(t0, 12.5, 16.5), run = t0 < 3.4 || t0 > 12.5, X = S.x + (u - 210 * (1 - inn) - 230 * out) * S.k, al = Math.min(ease(t0, 0, 1), 1 - ease(t0, 15.8, 16.5)), up = run ? 0 : 1; if (al <= 0) return; behind(ctx, X, crest(S.field, X, [2, 3]) + 2 * S.k, 60 * S.k, 90 * S.k, al); const hop = up * 7 * Math.abs(Math.sin(t * 6 + i * 1.3)) * S.k; folk(ctx, X, crest(S.field, X, [2, 3]) - hop, S.k, Object.assign({}, o, { hi: up * ease(t0, 3.4, 4) }), Object.assign(Tales.man(c, [236, 222, 196]), { size: z }), (210 * inn + 230 * out) * S.k, run ? 1 : 0, t0 > 12.5 ? -1 : run ? 1 : o.to, i * 0.31); ctx.restore() })
}
function paintRiddle(ctx, S, o, t) {      // four legs in the morning, two at noon...
    const s = S.s * 1.02, P = (u, v) => [S.x - u * s, S.y + 6 * s - v * s], e = ease(t, 0.5, 2) * (1 - ease(t, 14, 15.5)), q = ease(t, 2, 4.5) * (1 - ease(t, 12.5, 15)), eye = P(76, 106); glow(ctx, eye[0], eye[1], 24 * s, [255, 206, 110], e); ctx.fillStyle = rgb([255, 236, 180], e); ctx.beginPath(); ctx.arc(eye[0], eye[1], 2.4 * s, 0, 6.3); ctx.fill()
    const pts = []; for (let i = 0; i < 46; i++) { const a = i / 45; if (a < 0.72) { const b = Math.PI * (1.05 - 1.45 * a / 0.72); pts.push([70 - 24 * Math.cos(b), 222 + 24 * Math.sin(b)]) } else if (a < 0.9) { const b = (a - 0.72) / 0.18; pts.push([70 - 22 * (1 - b) * 0.45, 206 - 20 * b]) } else pts.push([70 + 1.5 * Math.sin(i * 9), 172 + 1.5 * Math.cos(i * 9)]) }
    pts.forEach(([u, v], i) => { const w = (1 - q) * 60, p = P(u + w * Math.sin(i * 2.4), v - w * 0.9 * hash(i) + 2 * Math.sin(t * 2 + i)); ctx.fillStyle = rgb(mix(o.lit, o.rim, 0.5), 0.85 * q); ctx.beginPath(); ctx.arc(p[0], p[1], (2.6 + 1.8 * hash(i + 9)) * s, 0, 6.3); ctx.fill() })
}
function paintSong(ctx, S, o, t) {      // at dawn, the Greeks said. Lately at any time
    const s = S.s; for (let i = 0; i < 9; i++) { const u = t - i * 1.7; if (u < 0 || u > 5) continue; const q = u / 5, side = i % 2 ? 26 : -26, x = S.x + (side + 60 * q + 9 * Math.sin(u * 2 + i)) * s, y = S.y - (78 + 112 * q) * s, a = Math.sin(Math.PI * q), c = mix(Tales.tint(o, [236, 190, 96]), [255, 214, 130], 0.5), z = (1 + 0.3 * hash(i)) * s; ctx.strokeStyle = ctx.fillStyle = rgb(c, a); ctx.lineWidth = 1.8 * z; ctx.beginPath(); ctx.arc(x, y, 3.8 * z, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 3 * z, y); ctx.lineTo(x + 3 * z, y - 16 * z); ctx.lineTo(x + 10 * z, y - (i % 3 ? 11 : 17) * z); ctx.stroke(); if (i % 3 === 0) { ctx.beginPath(); ctx.arc(x + 7 * z, y - z, 3.8 * z, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 10 * z, y - z); ctx.lineTo(x + 10 * z, y - 17 * z); ctx.stroke() } }
    for (const d of [-26, 26]) glow(ctx, S.x + d * s, S.y - 62 * s, 20 * s, [255, 220, 150], 0.35 * Math.max(0, Math.sin(t * 1.85 + d)) * ease(t, 0, 1) * (1 - ease(t, 14, 16)))
}
function paintWrong(ctx, S, o, t) {      // nobody there
    const { x, y, k } = S.a, P = (u, v) => [x + u * k, y - v * k], [u, v, R] = Lands.ring(), on = t < 9 ? Math.min(4, Math.floor(t / 1.5)) : 0, c = P(u, v), f = t > 7.4 && t < 9 ? Math.abs(Math.sin(t * 23)) * (9 - t) / 1.6 : 0; Lands.ringAt(ctx, P, k, o, t < 7.4 ? 0.35 * Math.sin(t * 2.1) : 0.35 * Math.sin(7.4 * 2.1) * (1 - ease(t, 9, 11.4)), t < 7.4 ? on : f > 0.4 ? 4 : 0); if (f > 0) { glow(ctx, c[0], c[1], R * 1.1 * k, [130, 190, 240], 0.7 * f); for (let i = 0; i < 9; i++) { const a = hash(i + Math.floor(t * 12)) * 6.3; ctx.strokeStyle = rgb([210, 236, 255], f); ctx.lineWidth = 1.8 * k; ctx.beginPath(); ctx.moveTo(c[0] + Math.cos(a) * 70 * k, c[1] + Math.sin(a) * 70 * k); ctx.lineTo(c[0] + Math.cos(a + 0.12) * 52 * k, c[1] + Math.sin(a + 0.12) * 52 * k); ctx.lineTo(c[0] + Math.cos(a) * 34 * k, c[1] + Math.sin(a) * 34 * k); ctx.stroke() } }
}
function paintJackal(ctx, S, o, t) {      // it only looks
    const { x, y, k } = S.a0, e = [x - 242 * k, y - 126 * k], a = ease(t, 0.5, 2.5) * (1 - ease(t, 12, 14.5)), c = [255, 92, 50], b = Math.sin(t * 1.9) > -0.93 ? 1 : 0; glow(ctx, e[0], e[1], 26 * k, c, 0.95 * a * b); ctx.fillStyle = rgb([255, 214, 150], a * b); ctx.beginPath(); ctx.arc(e[0] + o.to * 1.4 * k, e[1], 2.6 * k, 0, 6.3); ctx.fill()
    const g = ctx.createLinearGradient(e[0], 0, e[0] + o.to * 78 * k, 0); g.addColorStop(0, rgb(c, 0.4 * a * b)); g.addColorStop(1, rgb(c, 0)); poly(ctx, g, [[e[0], e[1] - 1.5 * k], [e[0] + o.to * 78 * k, e[1] - 4 * k], [e[0] + o.to * 78 * k, e[1] + 30 * k], [e[0], e[1] + 1.5 * k]])
}
function paintIbexes(ctx, S, o, t) {      // where there is no path at all
    const { x, y, k } = S.a0, C = mix(mix(Tales.tint(o, [120, 84, 60]), o.lit, 0.08), o.hz, 0.06), D = mix(C, o.dark, 0.4), W = [[180, 74], [216, 104], [256, 92], [300, 122], [344, 108], [390, 140], [436, 126], [500, 160]]
    for (let i = 0; i < 3; i++) { const u = (t - 1 - i * 1.7) / 2.1; if (u < 0 || u >= W.length - 1) continue; const n = Math.floor(u), f = clamp((u - n - 0.55) / 0.45, 0, 1), A = W[n], B = W[n + 1], m = A[0] + (B[0] - A[0]) * f, h = A[1] + (B[1] - A[1]) * f + 26 * Math.sin(Math.PI * f), r = 0.5 * Math.cos(Math.PI * f) * (f > 0 && f < 1 ? 1 : 0), z = k * [0.72, 0.6, 0.44][i], al = Math.min(ease(u, 0, 0.3), 1 - ease(u, W.length - 1.4, W.length - 1.05)), P = (a, b) => [x + m * k + (a * Math.cos(r) - b * Math.sin(r)) * z, y - h * k - (a * Math.sin(r) + b * Math.cos(r)) * z]
        ctx.globalAlpha = al; const g = f > 0 && f < 1 ? 9 : 0; for (const [a, d, c] of [[-13, -1, D], [12, 1, D], [-16, -1, C], [15, 1, C]]) Tales.stroke(ctx, P, [[a, 20], [a + d * g * 0.6, 10 + g * 0.3], [a + d * g * 1.5, g * 0.6]], 3.6 * z, c); ctx.fillStyle = rgb(C); Tales.lifePath(ctx, P, [[-20, 22], [-22, 36, -6, 36, 8, 35], [14, 38, 18, 46, 20, 50], [24, 54, 32, 50, 36, 45], [34, 41, 28, 42, 25, 40], [22, 30, 20, 22, 14, 18], [2, 16, -12, 16, -20, 22]]); if (i < 2) Tales.stroke(ctx, P, [[24, 50], [18, 64], [6, 68], [-4, 62]], 3.6 * z, D); else Tales.stroke(ctx, P, [[24, 50], [22, 56]], 2.6 * z, D)
        if (f > 0.9 || f < 0.02 && u - n < 0.3) for (let j = 0; j < 4; j++) { const q = (u - n) / 0.3; ctx.fillStyle = rgb(D, 0.7 * (1 - clamp(q, 0, 1))); ctx.beginPath(); ctx.arc(x + (m + (j - 2) * 4) * k, y - (h - 26 * q * hash(j + 1)) * k, 1.6 * k, 0, 6.3); ctx.fill() } ctx.globalAlpha = 1 }
}
function paintBoy(ctx, S, o, t) {      // nothing ever happens here
    const { x, y, k } = S.a, out = ease(t, 1, 5), back = ease(t, 15.5, 19.5), u = 74 * (out - back), walk = t < 5 || t > 15.5, hi = ease(t, 6, 6.8) * (1 - ease(t, 12.5, 13.5)), al = Math.min(ease(t, 0.8, 1.4), 1 - ease(t, 19.2, 20)); if (al <= 0) return; ctx.globalAlpha = al; folk(ctx, x + u * k, y + 3 * k, k * 0.52, Object.assign({}, o, { hi: hi }), Object.assign(Tales.man([238, 230, 210], [214, 176, 110]), { size: 0.9 }), 74 * (out + back) * k, walk ? 1 : 0, t > 15.5 ? -1 : walk ? 1 : o.to, 0); ctx.globalAlpha = 1
}
function paintHorn(ctx, S, o, t) {      // there has been no steam in it since 1931
    const { x, y, k } = S.a, P = (u, v) => [x + u * k, y - v * k], L = [[-150, 224], [-196, 196], [-110, 186], [-40, 208], [-214, 170], [-60, 190], [96, 188]]
    for (const [a, b] of [[1.2, 2.6], [3.4, 6]]) for (let i = 0; i < 12; i++) { const u = t - a - (b - a) * i / 12; if (u < 0 || u > 4.4) continue; const q = u / 4.4, p = P(-152 - 62 * q + 8 * Math.sin(i * 2 + u), 244 + 74 * Math.sqrt(q)); ctx.fillStyle = rgb(mix(mix([240, 236, 228], o.hz, 0.25 + 0.4 * q), o.dark, 0.45 * o.dim), 0.55 * (1 - q)); ctx.beginPath(); ctx.arc(p[0], p[1], (6 + 20 * q) * k, 0, 6.3); ctx.fill() }
    if (t > 1.2 && t < 6 && !(t > 2.6 && t < 3.4)) for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1, c = P(-150, 236); ctx.strokeStyle = rgb(mix(o.lit, [255, 255, 255], 0.4), 0.5 * (1 - q)); ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(c[0], c[1], (16 + 46 * q) * k, -0.7, 0.5); ctx.stroke() }
    const W = mix([246, 242, 234], o.dark, 0.1 + 0.45 * o.dim), D = mix(W, o.dark, 0.55); L.forEach(([u, v], i) => { const f = clamp((t - 1.3 - i * 0.12) / 9, 0, 1), dir = i % 2 ? 1 : -1, px = u + dir * 150 * Math.sin(Math.PI * f), py = v + 9 + 130 * Math.sin(Math.PI * f) * (0.7 + 0.5 * hash(i)), a = Math.min(ease(t, 0, 0.8), 1 - ease(t, 13, 14.6)), w = f > 0 && f < 1 ? Math.sin(t * 9 + i) : -0.9, p = (m, n) => [P(px, py)[0] + m * k, P(px, py)[1] - n * k]; ctx.globalAlpha = a; Tales.stroke(ctx, p, [[-6, 0], [5, 1]], 5 * k, W); if (f > 0 && f < 1) { Tales.stroke(ctx, p, [[0, 1], [-8, 6 + 5 * w], [-17, 2 + 10 * w]], 2.6 * k, W); Tales.stroke(ctx, p, [[0, 1], [8, 6 + 5 * w], [17, 2 + 10 * w]], 2.6 * k, D) } else Tales.stroke(ctx, p, [[-7, 0], [-10, -1]], 2.6 * k, D); ctx.globalAlpha = 1 })      // the gulls had got used to the quiet
}
