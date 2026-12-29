// node tests/test.mjs : the parts that can be checked without a desktop
import fs from "fs"; import assert from "assert"
const ui = new URL("../package/contents/ui/", import.meta.url)
const read = f => fs.readFileSync(new URL("lib/" + f, ui), "utf8").replace(".pragma library", "")
const names = s => s.split("\n").filter(l => /^(function|const) /.test(l)).flatMap(l => [l.match(/^\w+ (\w+)/)[1], ...(l.startsWith("const") ? [...l.matchAll(/, ([A-Z]+) = /g)].map(m => m[1]) : [])])
const whole = f => read(f).replace(/^\.import "(.*)" as (\w+)$/gm, (_, g, as) => `const ${as} = (() => { ${whole(g)}; return { ${names(read(g))} } })()`)
const lib = (f, want) => new Function(whole(f) + `;return {${want}}`)()
const C = lib("config.js", "defaults,crowd,parse,dayMonth,coords,wants,CARAVANS,ENCOUNTERS,RARE"), T = lib("caravans.js", "groups,scenes,oasisStart,magiNight,feast,BEASTS,cast,sheetFrame,merchants,poseOf,begin,run,gone,bounds,swing,LOADS,accents,sized,halt,close,called"), S = lib("sky.js", "eclipse,sun,facing,bearing"), D = lib("dunes.js", "makeDunes,findBasin,poolPlane,planes,planeNamed,pickPlane,strips")
const example = C.parse(fs.readFileSync(new URL("../config.example.yaml", import.meta.url), "utf8"))
assert.deepEqual(example.notes, []); assert.deepEqual(example.cfg, C.defaults(), "the example file shows the defaults")
const r = C.parse('birthday: 1990-05-14   # me\nplace: "Lucca"\nrare:\n  duel: no\nfrequency:\n  encounter_every: 0\n  rare_every_hours: 1.5\nnonsense: 3\nrest:\n  on_battery: fast\nbroken line\n')
assert.equal(r.cfg.birthday, "1990-05-14"); assert.equal(r.cfg.place, "Lucca"); assert.equal(C.wants(r.cfg, "duel"), false); assert.equal(C.wants(r.cfg, "forty_thieves"), true)
assert.equal(r.cfg.frequency.encounter_every, 7); assert.equal(r.cfg.frequency.rare_every_hours, 1.5); assert.equal(r.cfg.rest.on_battery, "saver"); assert.equal(r.notes.length, 4)
for (const m of ["full", "slow", "saver", "still"]) assert.equal(C.parse("rest:\n  on_battery: " + m + "\n").cfg.rest.on_battery, m)
assert.deepEqual(C.dayMonth("1990-05-14"), [14, 5]); assert.deepEqual(C.dayMonth("3/2"), [3, 2]); assert.equal(C.dayMonth("31/02"), null)
assert.deepEqual(C.coords("-33.9, 151.2"), [-33.9, 151.2]); assert.equal(C.coords("Lucca"), null)
// every caravan and scene has a switch, and every switch has its scene
assert.deepEqual([...C.CARAVANS].sort(), T.groups().map(g => g.id).sort())
assert.deepEqual([...C.ENCOUNTERS, ...C.RARE].sort(), T.scenes().map(e => e.id).sort())
// every animal in a group is one that can be drawn
const units = c => c && c.units ? c.units : []
for (const u of [...T.groups(), T.feast("magi"), T.feast("birthday"), ...T.scenes().flatMap(e => e.start(1600).map(a => a.c))].flatMap(units)) if (u.t === "beast") assert(T.BEASTS[u.kind], "no such animal: " + u.kind)
// sheets: every member has one, twins share it, a pose is always on the sheet, and no texture is too large for a small graphics chip
for (const g of [...T.groups(), T.feast("birthday"), T.feast("halloween")]) { const c = T.cast(g, 27 * g.speed); assert.equal(c.units.length, g.units.length)
    for (const s of c.sheets) { assert(s.frames % s.cols === 0 && s.cols * s.w * 1.56 < 4096, g.id + ": sheet"); for (let x = 0; x < 4000; x += 7.3) { const f = T.sheetFrame(s, 0.4, x, 0.5); assert(f >= 0 && f < s.frames) } } }
for (let n = 3; n < 7; n++) assert.equal(T.merchants(n).units.filter(u => u.t === "camel").length, n)
// actors of a scene: few sheets, and gestures are noticed
for (const e of T.scenes()) { for (const x of e.start(1600)) if (x.c) assert(T.cast(x.c, 27, 0.75).sheets.length <= 14, e.id + ": too many sheets") }
{ const g = T.scenes().find(e => e.id === "forty_thieves").start(1600).find(a => a.c); assert.equal(g.c.units.length, 40); assert.equal(T.cast(g.c, 120, 0.75).sheets.length, 6) }
assert.equal(T.poseOf({ dir: 1 }, 0, {}), null); assert.equal(T.poseOf({ dir: 1, wave: true }, 1, {}), null); assert.deepEqual(T.poseOf({ dir: 1, wave: true }, 0, {}), { wave: true })
assert.deepEqual(T.poseOf({ dir: 1, pose: i => ({ dir: 1, neck: 0.5 * i, kneel: 0 }) }, 1, {}), { neck: 0.5 }); assert.deepEqual(T.poseOf({ dir: 1, all: { dir: -1 } }, 0, {}), { dir: -1 })
// the lake: always a place for it, with sand behind all of it, and it never hops while the dunes creep
for (const [W, H] of [[1366, 768], [1920, 1080], [2560, 1440]]) for (let m = 0, was = null, hops = 0; m < 12; m += 0.1) {
    const f = D.makeDunes(W, H, m, m), k = H * 0.00036, b = D.findBasin(W, f, k, was); assert(b && b.r >= 150, "no room for the lake")
    for (let u = -1; u <= 1; u += 0.1) { const X = b.x + u * b.r * k; assert(Math.min(f.layers[2].crestAt(X), f.layers[3].crestAt(X)) < b.y - 2, "the lake stands against the sky") }
    if (was !== null && Math.abs(b.x - was) > W * 0.05) assert(++hops <= 3, "the lake hops"); was = b.x }
// whatever the width: no actor ever jumps, appears or vanishes in sight, no gesture snaps, and in the end everyone has left
const HALTS = T.groups().filter(g => !g.dry).map(g => Object.assign(T.halt(g, D.planes()[1].haste), { id: "halt " + g.id }))
const HAUL = T.called("pilot").scene(T.called("pilot"))
for (const e of T.scenes().concat(HALTS, HAUL)) for (const [left, right] of [[-300, 1900], [-900, 4000], [-2900, 2000]]) { const A = T.begin(e, 1600, left, right), dt = 0.05, was = new Map(); let t = A.from; const cast = A.length
    const seen = a => !a.hide && a.x > left - 60 && a.x < right + 60, say = (m, a) => `${e.id}, ${left}..${right}: ${a?.c?.id ?? ""} ${m} at ${t.toFixed(1)}`
    A.forEach(a => assert(!(a.c || a.walks) || !seen(a), say("starts in sight", a)))
    for (; !(t > e.long && T.gone(A)); t += dt) { assert(t < e.long + 400, say("never ends"))
        const p = A.map(a => [a.x, seen(a)]); T.run(e, A, t, dt, 1600); const b = T.bounds(A); assert(!b || isFinite(b[0] + b[1]), say("props nowhere"))
        A.forEach((a, i) => { if (!a.c && !a.walks) return; assert(isFinite(a.x), say("is nowhere", a))
            if (p[i][1] !== seen(a) && !(a.x < left + 60 || a.x > right - 60)) assert(A.some(o => o !== a && o.cover > 0.97 && Math.abs(o.x - a.x) < 45) || A.some((o, j) => j !== i && o.c && p[j][1] !== seen(o) && Math.abs(o.x - a.x) < 30) || a.walks, say("appears or vanishes", a))
            if (p[i][1] && seen(a) && !(e.id === "raiders" && A.flee === t)) assert(Math.abs(a.x - p[i][0]) < 14, say("jumps", a))
            if (a.c) a.c.units.forEach((u, n) => { const q = T.poseOf(a, n, u) || {}, k = i + "/" + n, o = was.get(k); was.set(k, seen(a) ? q : undefined); if (o && seen(a)) for (const m of ["kneel", "lie", "sit", "bow", "neck"]) assert(Math.abs((q[m] || 0) - (o[m] || 0)) < 0.3, say(m + " snaps", a)) }) }) }
    // then the sand covers what lies there: nothing is left, and nothing goes before it is covered
    let n = 0; for (let was = A.slice(0, cast).map(a => !!a.hide); T.close(A, n); n += dt) { assert(n < 30); A.slice(0, cast).forEach((a, i) => { if (a.hide && !was[i]) assert(a.prop === "vulture" ? a.away > 300 : A.some(d => d.under && d.under.includes(a) && d.k > 0.97), say("goes in sight", a)); was[i] = !!a.hide }) }
    assert(!A.some(a => !a.hide && (a.all && a.all.lie > 0.9 || a.prop === "vulture")), say("is left behind")) }
// the visitors' ship glides: no jump, no sudden change of speed, and it hangs still while the beam is on
for (const id of ["visitors", "impostor"]) for (const right of [1900, 4000]) { const e = T.scenes().find(e => e.id === id), A = T.begin(e, 1600, 1600 - right, right), s = A.find(a => a.prop === "saucer"), dt = 0.05; let was = null, v = null
    for (let t = A.from; t < e.long; t += dt) { T.run(e, A, t, dt, 1600); if (s.hide) { was = v = null; continue } const now = [s.x, s.y, s.tilt * 10]; if (was) { const w = now.map((q, i) => (q - was[i]) / dt); if (v) w.forEach((q, i) => assert(Math.abs(q - v[i]) < 25, `${id}: the ship jerks at ${t.toFixed(1)} (${i})`)); v = w }
        was = now; if (s.beam) assert(Math.abs(s.x - s.over) < 0.5, "the beam moves") } }
{ let y = 1, n = 0; const u = { t: "person" }; while (y !== -1) { const q = T.swing(y, -1, u, 0.05); assert(q < y); y = q; n++ } assert(n > 8 && n < 14); assert.equal(T.swing(1, -1, { t: "beast", kind: "fennec" }, 0.05), -1) }
const DAY = 864e5, o = T.oasisStart
assert.equal(o([[2 * DAY, 16], [9 * DAY, 40]], 0, 15), 9 * DAY); assert.equal(o([[DAY, 3]], 0, 15), 0); assert.equal(o([[30 * DAY, 20]], DAY, 15), DAY); assert.equal(o([[57 * DAY, 20], [60 * DAY, 30]], DAY, 15), 57 * DAY)
const M = s => T.magiNight(new Date(s + "Z"))
assert.equal(M("2026-12-24T11:00"), null); assert.equal(M("2026-12-24T17:00"), 0); assert(M("2026-12-25T03:00") > 0.7); assert(M("2027-01-01T20:00") > 8 && M("2027-01-01T20:00") < 9); assert(M("2027-01-06T23:00") >= 13); assert.equal(M("2027-01-07T13:00"), null)
// known lunar eclipses: greatest eclipse (UTC) and umbral magnitude
for (const [when, mag] of [["2025-03-14T06:59", 1.18], ["2025-09-07T18:12", 1.36], ["2026-03-03T11:34", 1.15], ["2026-08-28T04:13", 0.93]]) {
    const t0 = Date.parse(when + "Z"); let best = -9, at = 0
    for (let m = -180; m <= 180; m++) { const e = S.eclipse(new Date(t0 + m * 6e4)); if (e) { const g = (e.umbra + 1 - Math.hypot(e.x, e.y)) / 2; if (g > best) { best = g; at = m } } }
    assert(Math.abs(at) < 12 && Math.abs(best - mag) < 0.06, `eclipse ${when}: ${at} min off, magnitude ${best.toFixed(2)}`)
}
assert.equal(S.eclipse(new Date("2026-12-24T01:28Z")), null)      // a full moon without an eclipse
// wherever you live the scene looks towards the sun: on screen (110 degrees to each side) for most of every day, and it turns only at midnight
for (const [lat, lon, way] of [[41.9, 12.5, 180], [59.9, 10.7, 180], [-33.9, 151.2, 0], [-34.6, -58.4, 0], [-54.8, -68.3, 0], [1.35, 103.8], [-12, -77], [19, 72.8]])
    for (let d = 0; d < 365; d += 5) { const noon = Date.UTC(2026, 0, 1 + d, 12) - lon * 240000, f = S.facing(new Date(noon), lat, lon); let up = 0, seen = 0; if (way !== undefined) assert.equal(f, way)
        for (let h = -11.9; h < 12; h += 0.2) { const t = new Date(noon + h * 36e5), s = S.sun(t, lat, lon); assert.equal(S.facing(t, lat, lon), f, "the view turns by day"); if (s.elevation > 0) { up++; if (Math.abs(S.bearing(s.azimuth, f)) < 110) seen++ } }
        assert(seen >= up * 0.7, `the sun is out of sight at ${lat}, ${lon}, day ${d}`) }
assert.equal(S.bearing(270, 180), 90); assert.equal(S.bearing(270, 0), -90); assert.equal(S.bearing(0, 0), 0); assert.equal(S.bearing(450, 180), -90)      // west is on the right looking south, on the left looking north
// docs/DRAWING.md: whoever travels has one accent (two at most, a feast may have more), and nobody walks at even distances
for (const c of T.groups()) {
    const n = c.units.reduce((a, u) => a + T.accents(u), 0), people = c.units.some(u => ["person", "cart"].includes(u.t) || u.load && u.load.who || u.top && u.top.who), light = c.units.some(u => u.load === T.LOADS.salt || u.e && (u.e.lamp || u.e.idol || u.e.blue))
    if (people && !light) assert.ok(n >= 1, c.id + " has no accent"); if (!["wedding", "royal_procession"].includes(c.id)) assert.ok(n <= 2, c.id + " has " + n + " accents")
    const gaps = c.units.slice(1).map(u => u.gap); if (gaps.length > 3) assert.ok(new Set(gaps).size > 2, c.id + " walks at even distances")
}
// the pilot: he goes back to his prisoner and returns step by step, kicks it only from close by, and never while he walks
for (const right of [1900, 3900]) { const A = T.begin(HAUL, 1600, -900, right); let was = null, kicks = 0, up = false
    for (let t = 0; !(t > HAUL.long && T.gone(A)); t += 0.05) { T.run(HAUL, A, t, 0.05, 1600); const m = A[0].me, it = A[0].it
        if (was) { assert(Math.abs(m.dx - was.dx) < 3.9 && Math.abs(m.pull - was.pull) < 0.25 && Math.abs(m.stride - was.stride) < 0.4 && Math.abs(m.leg - was.leg) < 1.1 && Math.abs((m.shout || 0) - (was.shout || 0)) < 0.35, "the pilot jumps at " + t) }
        if (Math.abs(m.leg) > 0.1) assert(m.dx < -53 && m.dir === -1 && m.stride < 0.35, "a kick from afar"); if (it.jolt > 0.5 && !up) kicks++; up = it.jolt > 0.5; was = m }
    assert.equal(kicks, 3, "two kicks, and one on second thoughts") }
assert.equal(T.called("medjay_shield").id, "medjay_shield"); assert(T.called("medjay_shield").eagle); assert.notEqual(T.called("medjay_shield").units[0], T.called("medjay").units[0]); assert.equal(T.called("nobody"), undefined)
// at the water everyone who can drink does, whoever they are
for (const e of HALTS) { const A = T.begin(e, 1600, -1800, 3100), U = A[1].c.units, drank = new Set(); let t = A.from
    for (; !(t > e.long && T.gone(A)); t += 0.05) { T.run(e, A, t, 0.05, 1600); U.forEach((u, i) => { const q = T.poseOf(A[1], i, u) || {}; if ((q.neck || 0) > 0.6 || (q.kneel || 0) > 0.9) drank.add(i) }) }
    assert.equal(drank.size, U.filter(u => !["cart", "other"].includes(u.t)).length, e.id + ": somebody goes thirsty"); assert(t < 700, e.id + " takes " + t) }
// four planes, larger the nearer they are; the odds decide how often each is used
assert(D.planes().every((p, i, P) => !i || p.size > P[i - 1].size && p.layer > P[i - 1].layer)); assert.equal(D.planeNamed("front"), 3); assert.equal(D.planeNamed("moon"), -1)
assert.deepEqual([0, 0.3, 0.7, 0.95, 0.99999].map(r => D.pickPlane(r, [2.5, 4, 2.5, 1])), [0, 1, 2, 3, 3]); assert.equal(D.pickPlane(0.5, [0, 1, 0]), 1)
// the oasis: a hollow on each of the three planes, always; the front dune has none; and the planes take turns
for (const [W, H] of [[2560, 1440], [1920, 1080]]) for (let m = 0; m < 6; m += 1.7) { const f = D.makeDunes(W, H, m, m); for (const p of [0, 1, 2]) { const b = D.findBasin(W, f, H * 0.00036 * D.planes()[p].size, null, p); assert(b && b.r >= 150, "no water on plane " + p) } assert.equal(D.findBasin(W, f, H * 0.00083, null, 3), null) }
{ const n = [0, 0, 0]; for (let i = 0; i < 300; i++) n[D.poolPlane(1797764400000 + i * 55 * 86400000)]++; assert(Math.min(...n) > 60, "planes of the oasis: " + n) }
// nothing that is built stands in the water: huts, ruins and the camp, wherever the pool may be
{ const L = lib("life.js", "campSpot,lifeScale"), dry = lib("dunes.js", "dryPlace").dryPlace
    for (const [W, H] of [[2560, 1440], [1920, 1080], [1366, 768], [3440, 1440]]) { const k = L.lifeScale(H), half = 370 * 1.6 * k * D.planes()[2].size, f = D.makeDunes(W, H, 0, 0), ground = x => Math.min(f.layers[2].crestAt(x), f.layers[3].crestAt(x))
        for (let pool = W * 0.16; pool < W * 0.86; pool += W * 0.05) {
            for (const at of [0.15, 0.3, 0.44, 0.58, 0.77, 0.8]) { const r = half + 500 * k, x = dry(W * at, pool, r, W); assert(Math.abs(x - pool) >= r - 1 && x > 0 && x < W, `in the water: ${at} ${pool} ${W}`) }
            assert(Math.abs(L.campSpot(ground, W * 0.12, W * 0.85, k, pool, half + 340 * k) - pool) >= half + 340 * k, "the camp is in the water") } }
    assert.equal(dry(100, null, 650, 1920), 100) }
// more or fewer of them: always the leader and the accents, nobody on top of another, no new sheets
for (const g of T.groups().concat(T.feast("birthday"))) for (const q of [0.4, 0.65, 1, 1.35, 1.6]) { const c = T.sized(g, q), n = u => u.reduce((a, u) => a + T.accents(u), 0)
    assert.equal(c.units[0], g.units[0]); assert.equal(n(c.units), n(g.units), g.id + " loses its accent"); assert(c.units.every(u => u.gap >= 0 && u.gap < 260)); assert(c.units.length <= 30)
    assert(q < 1 ? c.units.length <= g.units.length : c.units.length >= g.units.length); if (q === 1) assert.deepEqual(c.units, g.units); assert(T.cast(c, 27).sheets.length <= T.cast(g, 27).sheets.length)
    c.units.forEach((u, i) => { if (u.t === "cart") assert.equal(c.units[i - 1].kind === "horse" || c.units[i - 1].kind === "grey", true) }) }
assert(T.sized(T.groups().find(g => g.id === "army"), 1.4).units.length > T.sized(T.groups().find(g => g.id === "army"), 0.6).units.length + 4)
assert.equal(C.parse("rest:\n  see_through: \"konsole, kitty\"\n").cfg.rest.see_through, "konsole, kitty")
assert.equal(C.crowd(C.defaults(), "full"), 1); assert(C.crowd(C.defaults(), "saver") < 0.7); assert(C.crowd(C.parse("caravan_size: large\n").cfg, "full") > 1.3); assert.equal(C.parse("caravan_size: huge\n").cfg.caravan_size, "normal")
// the canvases of the dunes begin just above them (Scene.qml: 0.5 and 0.6; the maps: 0.53 and 0.62), and every chain has a strip for its cloud shadows
for (const [W, H] of [[2560, 1440], [1366, 768]]) for (let m = -9; m < 30; m += 1.3) { const f = D.makeDunes(W, H, m, Math.abs(m)), t = f.layers.map(l => Math.min(...l.ys) / H)
    assert(Math.min(...t.slice(0, 4)) > 0.53 && t[4] > 0.62, "a dune is cut at the top"); for (const [a, b] of D.strips(f, H)) assert(b > a && b - a < 0.6, "strip") }
// small lives: nobody appears in sight, nobody stays for ever, and the fennec keeps away from people
// the boy with the sign: only a newer, well-formed version calls him; he never jumps, holds what he says he holds, and starts and ends out of sight
{ const N = lib("herald.js", "VERSION,published,newer,plan,pose,hands"), meta = v => JSON.stringify({ KPlugin: { Version: v } })
    assert.equal(N.published(fs.readFileSync(new URL("../package/metadata.json", import.meta.url), "utf8")), N.VERSION, "herald.js and metadata.json disagree on the version")
    assert(N.newer("1.10", "1.9") && N.newer("2", "1.9.9") && N.newer("1.1.1", "1.1")); assert(!N.newer("1.9", "1.10") && !N.newer("1.1", "1.1.0") && !N.newer("", "1.1") && !N.newer("x", "1.1") && !N.newer("9", ""))
    for (const bad of ["", "404: Not Found", "null", "[]", "{}", meta(2), meta(null), meta(["2"]), meta("2.0-rc1"), meta("v2"), meta("2..1"), meta("2.0\n"), meta(" 2"), meta("99999"), meta("1.2.3.4.5"), meta("<b>2</b>")]) assert.equal(N.published(bad), "", bad)
    const p = N.plan(-160, 900, 2293), dt = 0.02; let was = null; assert(N.pose(p, 0).x < -150 && N.pose(p, p.long).x > 2290 && Math.abs(N.pose(p, p.halt).x - 900) < 1e-6)
    for (let t = 0; t <= p.long; t += dt) { const o = N.pose(p, t), h = N.hands(o); assert(o.x >= (was?.o.x ?? -200) - 1e-9, "goes back")
        for (const [n, w] of [["a", o.aw], ["b", o.bw]]) if (w === 1) { const q = h[n === "a" ? 0 : 1]; assert(Math.hypot(q[0] - 23 * Math.sin(o.lean * Math.PI / 180), q[1] - 63 + o.crouch * (1 - o.run)) < 30.5, `hand ${n} off the pole at ${(t - p.halt).toFixed(2)}`) }
        if (was) { assert(o.x - was.o.x < 4 && Math.abs(o.cu - was.o.cu) < 3 && Math.abs(o.cv - was.o.cv) < 8 && Math.abs(o.hop - was.o.hop) < 4.5, "jumps at " + t); h.forEach((q, i) => assert(Math.hypot(q[0] - was.h[i][0], q[1] - was.h[i][1]) < 9, `hand ${i} jumps at ${(t - p.halt).toFixed(2)}`)) } was = { o: o, h: h } } }
{ const N = lib("wild.js", "bugPath,bugAt,bugNew,bugStep,foxNew,foxStep,dive"), A = lib("caravans.js", "actor,little,pace"); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, W = 2560, H = 1440
    for (let i = 0; i < 40; i++) for (const kind of ["scarab", "ants", "scorpion", "hopper"]) { const p = N.bugPath(W, H, () => H * 0.75, rnd), b = N.bugNew(kind, p, 1.15, rnd); assert(N.bugAt(p, 0)[1] > H && N.bugAt(p, p.len)[1] > H, "an insect appears in sight"); let t = 0; while (N.bugStep(b, 0.08, i % 3 ? 1e9 : 60, rnd)) { assert((t += 0.08) < 900, kind + " never leaves"); assert(N.bugAt(p, b.s)[1] > H * 0.75) } }
    assert.equal(N.bugPath(W, H, () => H * 0.99, rnd), null)
    for (let i = 0; i < 60; i++) { const R = 4900, f = N.foxNew(0, R, rnd), a = { c: A.little(), x: f.x, dir: f.dir, walked: 0, v: 40, go: 1, quick: 5 }; assert(a.x < -60 || a.x > R + 60); let t = 0, man = i % 2 ? -200 : -1e6, was = a.x
        while (N.foxStep(f, a, 0.05, [man], 0, R, A.pace(), A.actor, rnd)) { man += A.pace() * 0.05; assert((t += 0.05) < 900, "the fennec never leaves"); assert(Math.abs(a.x - was) < 14); was = a.x; if (i % 2 && a.x > 0) assert(Math.abs(a.x - man) > 60, "walks into people") } }
    assert.deepEqual(N.dive([0, 0], [10, 20], 0), [0, 0]); assert.deepEqual(N.dive([0, 0], [10, 20], 1), [10, 20]) }
// a comet comes for eight nights in a row, is up at midnight, does not move within the night, and its tail points away from the sun
{ const S = lib("stars.js", "comet,tail,altAz,lst"), N = []; for (let d = 0; d < 400; d++) { const at = h => new Date(Date.UTC(2026, 0, 1 + d, h)), c = S.comet(at(23), 12); N.push(c ? 1 : 0); if (!c) continue
        assert.deepEqual(c, S.comet(at(28), 12)); const [alt, az] = S.altAz(c.ra, c.dec, S.lst(at(23), 12), 42); assert(alt > 25 && az > 90 && az < 270, "the comet is not in sight") }
    const runs = N.join("").split("0").filter(x => x).map(x => x.length); assert(runs.length > 7 && runs.slice(1, -1).every(n => n % 8 === 0), "nights of the comet " + runs); assert(S.comet(new Date(), 12, true))
    assert(Math.abs(S.tail(30, 180, -20, 180) + Math.PI / 2) < 1e-6, "sun below: tail up"); assert(Math.abs(S.tail(5, 180, 0, 260)) > 2.5, "sun on the right: tail to the left") }
// who notices whom: everybody's gestures begin and end at rest, nobody stops for ever, and the dog comes back to its place and into step
{ const N = lib("notice.js", "SIGHTS,DOES,mind,notice,pace,gesture,sort,hound,houndStep"), A = lib("caravans.js", "groups,unitSeed,stepping,pace,actor")
    assert.deepEqual(Object.keys(N.DOES).sort(), Object.keys(N.SIGHTS).sort())
    for (const kind in N.SIGHTS) for (const at of [-300, 900, 2300]) for (const g of A.groups()) { const m = N.mind(), sees = [{ kind, x: at, n: 1 }]; let t = 0, was = g.units.map(() => ({})), stood = 0
        for (; t < N.SIGHTS[kind].rest - 1 || m.kind; t += 0.05) { N.notice(m, sees, 1400, 700, 0.5, 0.05); assert(t < 400); if (N.pace(m) === 0) stood += 0.05
            was = g.units.map((u, i) => { const p = N.gesture(m, u, A.unitSeed(u, i), 1000); for (const n in { ...p, ...was[i] }) if (!["dir", "aim"].includes(n)) { const d = Math.abs((p[n] || 0) - (was[i][n] || 0)); assert(d < 0.45, kind + ": " + n + " jumps by " + d + " for " + g.id) } return p }) }
        assert(stood < 10, "they stand there for ever"); for (const p of was) assert(Object.values(p).every(v => Math.abs(v) < 0.01)) }
    { const m = N.mind(); N.notice(m, [{ kind: "fennec", x: 100, n: 1 }, { kind: "worm", x: 0, n: 1 }], 1400, 700, 0.5, 0.05); assert.equal(m.kind, "worm") }
    for (const prey of [300, -300, NaN]) for (const v of [27, 0]) { const h = N.hound(1000), len = 41; let w = 1000, t = 0, far = 0, was = 0; while (N.houndStep(h, 0.05, prey, v, w, A.pace(), len, A.stepping)) { w += v * 0.05; assert((t += 0.05) < 40, "the dog never comes back"); far = Math.max(far, Math.abs(h.step)); assert(Math.abs(h.step - was) < 9); was = h.step }
        assert(Math.abs(h.step) < 1.5); assert(isNaN(prey) || far > 150); const d = Math.abs((h.gait - w) % len); assert(Math.min(d, len - d) < 2, "out of step") }
    const W = lib("wild.js", "foxNew,foxStep,bugNew,bugStep,bugPath,aside"); let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < 20; i++) { const f = W.foxNew(0, 4900, rnd), a = { x: f.x, dir: f.dir, walked: 0, v: 40, go: 1, quick: 5 }; let t = 0, got = false; while (W.foxStep(f, a, 0.05, [], 0, 4900, A.pace(), A.actor, rnd)) { got = got || Math.abs(a.x - 2600) < 100; f.prey = got ? NaN : 2600; assert((t += 0.05) < 600, "the fennec stays with the storks") } assert(got, "never reaches the storks") }
    { const p = W.bugPath(2560, 1440, () => 1080, rnd), b = W.bugNew("scarab", p, 1.15, rnd); b.foe = true; b.s = 60; let t = 0; while (W.bugStep(b, 0.08, 50, rnd)) assert((t += 0.08) < 60, "the beetle backs for ever") }
    assert(Math.abs(W.aside([0, 0], [0, 0], 1)) > 20 && Math.abs(W.aside([200, 0], [0, 0], 1)) < 0.1) }
// every gesture of every group reaches the canvas as real numbers (an arm that is not a number is not drawn, and nobody says so)
{ const N = lib("notice.js", "SIGHTS,gesture,mind"), A = lib("caravans.js", "groups,cast,unitSeed,poseOf,paintPose"); let bad = ""
    const ctx = new Proxy({}, { get: (t, m) => m in t ? t[m] : (...a) => { if (a.some(v => typeof v === "number" && isNaN(v))) bad = m; return { addColorStop() {} } }, set: (t, m, v) => { t[m] = v; return true } })
    const look = { k: 0.5, wind: 11, t: 3, sun: 1, dark: [40, 22, 16], haze: [232, 213, 183], rim: [255, 240, 210], rimK: 0.5, lightX: 100, light: [244, 232, 212], beak: [168, 78, 48], sand: [220, 180, 130], crest: [230, 190, 140], glow: 0, dim: 0, ground: () => 0 }
    for (const kind in N.SIGHTS) for (const g of A.groups()) { const m = Object.assign(N.mind(), { kind, x: 2000, t: 2.2 }), a = { c: g, dir: 1, walked: 300, go: 1, pose: (i, u) => N.gesture(m, u, A.unitSeed(u, i), 1000) }
        g.units.forEach((u, i) => { bad = ""; A.paintPose(ctx, Object.assign({}, look, A.poseOf(a, i, u) || {}, { dir: 1, yaw: 1 }), a, u, A.unitSeed(u, i), 0, 0); assert.equal(bad, "", `${g.id}: member ${i} noticing "${kind}" is drawn with ${bad} at no place`) }) } }
// by night every group has a light, on the sheets of whoever carries it, and it is painted at a real place
{ const A = lib("caravans.js", "groups,feast,called,lamps,cast,sized,paintUnit,paintPose"); let bad = ""
    let deep = 0, halos = []
    const ctx = new Proxy({}, { get: (t, m) => m in t ? t[m] : (...a) => { if (a.some(v => typeof v === "number" && isNaN(v))) bad = m; if (m === "save") deep++; if (m === "restore") deep--; if (m === "fillRect" && !deep) halos.push(a); return { addColorStop() {} } }, set: (t, m, v) => { t[m] = v; return true } })
    const o = { k: 0.5, wind: 11, t: 0, loop: 0.3, secs: 2, walked: 200, dir: 1, dark: [40, 22, 16], haze: [60, 48, 60], rim: [150, 140, 170], rimK: 0.3, lightX: 100, sand: [70, 54, 58], crest: [70, 54, 58], glow: 1, dim: 0.62, ground: () => 0 }
    assert.equal(C.defaults().caravans_at_night, false); assert.equal(C.parse("caravans_at_night: true\n").cfg.caravans_at_night, true)
    for (const g of A.groups().concat(A.called("medjay_shield"), A.feast("birthday"), A.feast("halloween"))) for (const q of [0.5, 1, 1.6]) { const c = A.lamps(A.sized(g, q))
        assert(c.units.some(u => u.light || u.e && u.e.lamp), g.id + " walks in the dark"); assert(!g.units.some(u => u.light), "the lamps stay on by day")
        assert.equal(A.cast(c, 1).units.length, c.units.length)
        const K = A.cast(c, 1); c.units.forEach((u, i) => { bad = ""; halos = []; const s = K.sheets[K.units[i].sheet]; assert.deepEqual(s.u.light, u.light); A.paintUnit(ctx, 0, o, u, 0); assert.equal(bad, "", `${g.id}: the light of member ${i} is at no place`)
            for (const yaw of [-0.5, 0.1, 0.4]) { A.paintPose(ctx, Object.assign({}, o, { sun: 1, dir: yaw < 0 ? -1 : 1, yaw }), { walked: 200, go: 1 }, u, 0, 0, 0); assert.equal(bad, "", `${g.id}: member ${i} turns round and is at no place`) }
            A.paintUnit(ctx, 0, o, u, (halos = [], 0)); if (u.light) for (const [x, y, w, h] of halos) assert(x >= -s.fx * o.k && x + w <= (s.w - s.fx) * o.k && y >= -s.fy * o.k && y + h <= (s.h - s.fy) * o.k, `${g.id}: the halo of member ${i} is cut by the edge of its sheet`) }) } }
// the command finds the position only when the settings name no place: an empty "place:" is not the line below it
{ const { execFileSync } = await import("child_process"), py = `import importlib.machinery as m, importlib.util as u, sys, json
sys.dont_write_bytecode = True
l = m.SourceFileLoader("d", sys.argv[1]); d = u.module_from_spec(u.spec_from_loader("d", l)); l.exec_module(d); print(json.dumps([d.chosen(x) for x in json.loads(sys.argv[2])]))`
    const texts = ["place:\ncaravan_size: normal\n", "place: auto   # found\n", 'place: "auto"\n', "", "place: # none\n", 'place: "Lucca"  # home\n', "x: 1\nplace: 43.84, 10.50\n"]
    assert.deepEqual(JSON.parse(execFileSync("python3", ["-c", py, new URL("../bin/dessert", import.meta.url).pathname, JSON.stringify(texts)])), ["", "", "", "", "", "Lucca", "43.84, 10.50"]) }
// outside Plasma host.py keeps what Plasma keeps: a setting it does not know is forgotten at every login
{ const host = new URL("../gnome/host.py", import.meta.url), keys = [...fs.readFileSync(new URL("../config/main.xml", ui), "utf8").matchAll(/entry name="(\w+)"/g)].map(m => m[1])
    if (fs.existsSync(host)) for (const k of keys) assert(fs.readFileSync(host, "utf8").includes(`"${k}":`), `gnome/host.py forgets ${k}`) }
// every caravan and scene has its film, and every film is shown
{ const at = p => new URL("../" + p, import.meta.url), films = Object.keys(JSON.parse(fs.readFileSync(at("tools/films.json"), "utf8"))), pages = ["caravans", "night", "scenes"].map(p => fs.readFileSync(at(`docs/gallery/${p}.md`), "utf8")).join()
    for (const id of [...C.CARAVANS, ...C.ENCOUNTERS, ...C.RARE, ...lib("doings.js", "all").all().map(d => d.id)]) assert(films.includes(id), id + " has no film")
    for (const f of films) assert(fs.existsSync(at(`docs/gallery/${f}.webp`)) && pages.includes(`src="${f}.webp"`), `the film of ${f} is missing, or on no page`) }
// the comet's tail never runs before it, whichever way it goes, and is left alone when it is behind already
{ const { trail } = lib("stars.js", "trail"); for (let a = -3; a <= 3; a += 0.25) for (let b = 0; b < 6.3; b += 0.3) { const x = Math.cos(b), y = Math.sin(b), q = trail(a, x, y), d = r => Math.cos(r) * x + Math.sin(r) * y; assert(d(q) < 1e-9, "tail ahead"); if (d(a) <= 0) assert.equal(q, a) } }
// eclipses of the Sun as they will be (checked against ephem), planets, and the days of the calendar
{ const K = lib("sky.js", "sunEclipse"), N = lib("stars.js", "planets"), most = (day, la, lo) => { let m = 0; for (let i = 0; i < 1440; i += 2) { const e = K.sunEclipse(new Date(Date.parse(day) + i * 60000), la, lo); if (e) m = Math.max(m, e.cover) } return m }
    assert(most("2027-08-02", 25.7, 32.64) >= 0.999, "Luxor 2027"); assert(most("2026-08-12", 43.36, -5.85) >= 0.999, "Oviedo 2026"); const rome = most("2027-08-02", 41.9, 12.5); assert(rome > 0.7 && rome < 0.8, "Rome 2027: " + rome); assert.equal(most("2027-08-03", 25.7, 32.64), 0)
    const P = Object.fromEntries(N.planets(new Date("2028-11-20T04:00Z")).map(p => [p.name, p])); assert.equal(Object.keys(P).length, 5); assert(P.venus.mag < P.jupiter.mag && P.jupiter.mag < 0); assert(Math.hypot((P.venus.ra - P.jupiter.ra) * 15, P.venus.dec - P.jupiter.dec) < 12, "Venus and Jupiter are together that month")
    const D = lib("caravans.js", "newYear,halloween,ruinAt,ruins"), at = s => new Date(s + "Z"); assert.equal(D.newYear(at("2027-01-01T00:00:10")), 10); assert.equal(D.newYear(at("2026-12-31T23:59:30")), -30); for (const s of ["2026-12-31T23:50", "2027-01-01T00:16", "2027-07-01T00:00"]) assert.equal(D.newYear(at(s)), null)
    assert(D.halloween(at("2026-10-31T22:00")) && D.halloween(at("2026-11-01T04:00")) && !D.halloween(at("2026-10-31T04:00")) && !D.halloween(at("2026-11-01T22:00")))
    let seen = new Set(), n = 0; for (let a = 0; a < 700; a += 0.5) { const q = D.ruinAt(a), r = D.ruinAt(a + 0.05); if (q) { n++; seen.add(q.kind); assert(q.out > 0 && q.out <= 1) } assert(Math.abs((q?.out ?? 0) - (r?.out ?? 0)) < 0.1, "a ruin jumps out of the sand") } assert.equal(seen.size, D.ruins().length); assert(n > 500 && n < 1200)
    const B = lib("dunes.js", "bloomLife").bloomLife; assert.equal(B(2), 0); assert.equal(B(12), 1); assert.equal(B(25), 0) }
// what happens and who passes know each other: a companion lives in the same landscape, every place answers, everybody has something to do about it
{ const D = lib("doings.js", "all,named,stage").all(), N = lib("notice.js", "SIGHTS,DOES"), G = lib("caravans.js", "called"), lands = lib("lands.js", "lands").lands(), F = lib("dunes.js", "makeDunes").makeDunes(1920, 1080, 0, 0, false), S = lib("doings.js", "stage")
    for (const d of D) { assert(N.SIGHTS[d.id] && N.DOES[d.id], d.id + ": nobody notices"); if (d.mate) assert(d.land.includes(G.called(d.mate).land), `${d.id} and ${d.mate} never meet`)
        const s = S.stage(d.id, 1920, 1080, F, S.stage(d.id, 1920, 1080, F, 0, 1, d.land[0]).secs / 2, 1, d.land[0]); assert(Number.isFinite(s.at) && s.at > -400 && s.at < 2400, d.id + ": where is it?"); if (d.shy) assert(s.calm < s.flee && s.flee < s.secs, d.id + ": cannot run") }
    for (const l of lands) assert.equal(D.filter(d => d.hail && d.land.includes(l)).length, 1, l + " does not answer") }
// landscapes: one for each virtual desktop, and the settings know the same names
{ const L = lib("lands.js", "landOf,lands,hasRiver"), P = s => C.parse(s); assert.deepEqual([...L.lands(), 0].map((_, n) => L.landOf(C.defaults().scenery, n)), [...L.lands(), "desert"]); assert.equal(L.landOf("Nile", 6), "nile"); assert.equal(L.landOf("", 2), "desert")
    assert.equal(P("scenery: nile, desert").cfg.scenery, "nile, desert"); for (const s of ["moon", "nile, moon", ""]) assert.equal(P("scenery: " + s).notes.length, 1); for (const l of L.lands()) assert.equal(P("scenery: " + l).notes.length, 0)
    // in each landscape something happens, and each but the desert has a caravan of its own; everything that happens stays in sight, ends, and is known to "dessert show"
    const D = lib("doings.js", "all,stage"), U = lib("dunes.js", "makeDunes"), sh = fs.readFileSync(new URL("../bin/dessert", import.meta.url), "utf8"); for (const l of L.lands()) { assert.equal(T.groups().filter(g => g.land === l).length, l === "desert" ? 0 : 1, l); assert(D.all().some(d => d.land.includes(l)), l) } assert(sh.includes(`LANDS = (${L.lands().map(l => `"${l}"`).join(", ")})`) && sh.includes(`DOINGS = (${D.all().map(d => `"${d.id}"`).join(", ")})`))
    for (const [W, H] of [[1920, 1080], [2560, 1440], [1080, 1920], [3440, 1440]]) for (const d of D.all()) { const f = U.makeDunes(W, H, 0, 0, L.hasRiver(d.land[0])), n = D.stage(d.id, W, H, f, 0, H / 1080, d.land[0]).secs; assert(n > 10 && n < 400, d.id + " lasts " + n); let seen = 0; for (let t = 0; t <= n; t += 0.5) { const b = D.stage(d.id, W, H, f, t, H / 1080, d.land[0]).box; assert(b.every(Number.isFinite), d.id); if (b[0] < W && b[0] + b[2] > 0) seen++ } assert(seen > n, `${d.id} is hardly seen at ${W}x${H}`) } }
// KWin says nothing when it cannot read its script
new Function(fs.readFileSync(new URL("watch/desks.js", ui), "utf8"))
console.log("ok")
