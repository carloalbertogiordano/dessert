// node tests/test.mjs : the parts that can be checked without a desktop
import fs from "fs"; import assert from "assert"
const ui = new URL("../package/contents/ui/", import.meta.url)
const read = f => fs.readFileSync(new URL("lib/" + f, ui), "utf8").replace(".pragma library", "")
const names = s => [...s.matchAll(/^(?:function|const) (\w+)/gm)].map(m => m[1]).concat([...s.matchAll(/, ([A-Z]+) = /g)].map(m => m[1]))
const lib = (f, want) => new Function(read(f).replace(/^\.import "(.*)" as (\w+)$/gm, (_, g, as) => `const ${as} = (() => { ${read(g)}; return { ${names(read(g))} } })()`) + `;return {${want}}`)()
const C = lib("config.js", "defaults,parse,dayMonth,coords,wants,CARAVANS,ENCOUNTERS,RARE"), T = lib("caravans.js", "groups,scenes,oasisStart,magiNight,feast,BEASTS,cast,sheetFrame,merchants,poseOf,begin,run,gone,bounds,swing,LOADS,HOT,SALT"), S = lib("sky.js", "eclipse"), D = lib("dunes.js", "makeDunes,findBasin")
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
for (const g of [...T.groups(), T.feast("birthday")]) { const c = T.cast(g, 27 * g.speed); assert.equal(c.units.length, g.units.length)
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
for (const e of T.scenes()) for (const [left, right] of [[-300, 1900], [-900, 4000], [-2900, 2000]]) { const A = T.begin(e, 1600, left, right), dt = 0.05, was = new Map(); let t = A.from, dark = 0
    const seen = a => !a.hide && a.x > left - 60 && a.x < right + 60, say = (m, a) => `${e.id}, ${left}..${right}: ${a?.c?.id ?? ""} ${m} at ${t.toFixed(1)}`
    A.forEach(a => assert(!(a.c || a.walks) || !seen(a), say("starts in sight", a)))
    for (; !(t > e.long && T.gone(A)); t += dt) { assert(t < e.long + 400, say("never ends"))
        const p = A.map(a => [a.x, seen(a)]); T.run(e, A, t, dt, 1600); dark = (A.veil || 0) > 0.95 ? 1 : Math.max(0, dark - dt); const b = T.bounds(A); assert(!b || isFinite(b[0] + b[1]), say("props nowhere"))
        A.forEach((a, i) => { if (!a.c && !a.walks) return; assert(isFinite(a.x), say("is nowhere", a))
            if (p[i][1] !== seen(a) && !dark && !(a.x < left + 60 || a.x > right - 60)) assert(A.some((o, j) => j !== i && o.c && p[j][1] !== seen(o) && Math.abs(o.x - a.x) < 30) || a.walks, say("appears or vanishes", a))
            if (p[i][1] && seen(a) && !dark && !(e.id === "raiders" && A.flee === t)) assert(Math.abs(a.x - p[i][0]) < 14, say("jumps", a))
            if (a.c) a.c.units.forEach((u, n) => { const q = T.poseOf(a, n, u) || {}, k = i + "/" + n, o = was.get(k); was.set(k, seen(a) ? q : undefined); if (o && seen(a) && !dark) for (const m of ["kneel", "lie", "sit", "bow", "neck"]) assert(Math.abs((q[m] || 0) - (o[m] || 0)) < 0.3, say(m + " snaps", a)) }) }) } }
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
// docs/DRAWING.md: whoever travels has one accent (two at most, a feast may have more), and nobody walks at even distances
const same = (a, b) => Array.isArray(a) && a.join() === b.join(), hot = e => !!e && Object.values(e).some(v => same(v, T.HOT))
const accents = u => [u.e, u.load && u.load.who, u.top && u.top.who].filter(hot).length + [u.load, u.top, u.e && u.e.top].filter(l => l && (l.hot || [T.LOADS.litter, T.LOADS.rugs].includes(l))).length
for (const c of T.groups()) {
    const n = c.units.reduce((a, u) => a + accents(u), 0), people = c.units.some(u => ["person", "cart"].includes(u.t) || u.load && u.load.who || u.top && u.top.who), light = c.units.some(u => u.load === T.LOADS.salt || u.e && u.e.lamp)
    if (people && !light) assert.ok(n >= 1, c.id + " has no accent"); if (!["wedding", "royal_procession"].includes(c.id)) assert.ok(n <= 2, c.id + " has " + n + " accents")
    const gaps = c.units.slice(1).map(u => u.gap); if (gaps.length > 3) assert.ok(new Set(gaps).size > 2, c.id + " walks at even distances")
}
console.log("ok")
