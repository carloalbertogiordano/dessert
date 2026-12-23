.pragma library
// Small lives that keep their own time: insects on the front dune (px), the fennec (scene units). Only what they do; how they look is in caravans.js

// A walk of an insect: it comes up over the lower edge of the screen and goes back under it, so nobody sees it appear. null: no room on the dune
function bugPath(W, H, crest, rnd) {
    const dir = rnd() < 0.5 ? 1 : -1, len = W * (0.22 + 0.24 * rnd()), x0 = dir > 0 ? rnd() * (W - len) : len + rnd() * (W - len); let h = Math.min(H * 0.22, len * 0.3) * (0.55 + 0.45 * rnd())
    for (let i = 1; i < 20; i++) { const u = i / 20; h = Math.min(h, (H * 1.02 - crest(x0 + dir * len * u) - H * 0.035) / Math.sin(Math.PI * u)) }
    return h < H * 0.06 ? null : { x0: x0, dir: dir, len: len, h: h, low: H * 1.02 }
}
// where it is after s px: x, y, slope
function bugAt(p, s) { const u = s / p.len, w = Math.PI * Math.max(-0.1, Math.min(1.1, u)); return [p.x0 + p.dir * s, p.low - p.h * Math.sin(w), Math.atan(-p.h * Math.PI / p.len * Math.cos(w) * p.dir)] }
// ants go round whoever stands in their way: how far to one side the one at p walks because of q, in px
function aside(p, q, k) { const d = (p[0] - q[0]) / (34 * k), e = (p[1] - q[1]) / (40 * k); return -26 * k * Math.exp(-d * d - e * e) }
const BUGS = { scarab: { v: 17, go: [5, 12], rest: [0.6, 2] }, ants: { v: 21, go: [1e6, 1e6], rest: [0, 0] }, scorpion: { v: 30, go: [2, 5], rest: [1, 4] }, hopper: { v: 0, go: [0, 0], rest: [1.2, 5] } }
function bugNew(kind, path, k, rnd) { return { kind: kind, path: path, k: k, s: 0, v: 0, z: 0, left: 1, going: true, alarm: 0, hop: 0, n: kind === "ants" ? 10 + Math.floor(rnd() * 10) : kind === "scarab" ? 2 : 1 } }
// near: distance in px of whoever else is about. False: it has gone
function bugStep(b, dt, near, rnd) {
    const B = BUGS[b.kind], some = r => r[0] + (r[1] - r[0]) * rnd(); b.left -= dt; b.alarm += ((near < 95 * b.k ? 1 : 0) - b.alarm) * Math.min(1, dt * 4)
    if (b.kind === "hopper") {
        if (b.hop > 0) { b.hop -= dt / 0.42; b.s += b.v * dt; b.z = Math.max(0, 4 * b.hop * (1 - b.hop)) * b.v * 0.22; if (b.hop <= 0) { b.z = b.hop = 0; b.left = some(B.rest) } }
        else if (b.left < 0 || near < 90 * b.k) { b.hop = 1; b.v = (150 + 170 * rnd()) * b.k }
    } else {
        if (b.left < 0) { b.going = !b.going; b.left = some(b.going ? B.go : B.rest) }
        b.guard = b.alarm > 0.4 ? (b.guard || 0) + dt : 0; const halt = !b.going || b.kind === "scorpion" && b.guard > 0 && b.guard < 5; if (b.kind === "scarab" && b.foe) b.back = 4      // it drags its ball away backwards
        b.back = (b.back || 0) - dt; b.v += ((b.back > 0 ? -B.v * 1.5 * b.k : halt ? 0 : B.v * b.k) - b.v) * Math.min(1, dt * 5); b.s += b.v * dt
    }
    return b.s > -40 * b.k && b.s < b.path.len + (b.kind === "ants" ? 22 * b.k * b.n : 40 * b.k)
}

// The fennec: trots, stops to look around, and runs from whoever comes near. left, right: the edges of the screen
function foxNew(left, right, rnd) { const dir = rnd() < 0.5 ? 1 : -1; return { x: dir > 0 ? left - 90 : right + 90, dir: dir, left: 5 + 4 * rnd(), going: true, scared: 0 } }
// a: its actor, moved by step(a, v, dt); folk: where the others are; pace: units per second at a walk. False: it has gone
function foxStep(f, a, dt, folk, left, right, pace, step, rnd) {
    let near = 1e9, who = 0; for (const x of folk) if (Math.abs(x - a.x) < near) { near = Math.abs(x - a.x); who = x }
    const seen = a.x > left - 40 && a.x < right + 40
    if (near < (f.scared > 0 ? 420 : 190)) { if (f.scared <= 0) a.dir = who > a.x ? -1 : 1; f.scared = 1.2 } else f.scared -= dt
    // birds drinking: it creeps up on them, then dashes. It has never caught one
    const d = f.prey - a.x, stalk = f.scared <= 0 && seen && Math.abs(d) < 1500; if (stalk && Math.abs(d) > 30) { a.dir = d > 0 ? 1 : -1; f.going = true; f.left = 2 }
    f.left -= dt; if (f.left < 0 && seen) { f.going = !f.going; f.left = f.going ? 3 + 5 * rnd() : 1.5 + 2.5 * rnd(); f.sniff = rnd() < (f.trail ? 0.9 : 0.5) }
    const go = f.scared > 0 || f.going || !seen; step(a, f.scared > 0 || stalk && Math.abs(d) < 330 ? pace * 5 : stalk && Math.abs(d) < 620 ? pace * 0.9 : go ? pace * 1.9 : 0, dt); a.run = f.scared > 0 || stalk && Math.abs(d) < 330 ? 1 : 0
    a.face = !go && !f.sniff && a.v < 4 && f.left < 1.2 ? -1 : 1; f.nose = (f.nose || 0) + ((!go && f.sniff ? 0.8 : f.scared > 0 ? 0 : stalk ? 0.3 : f.trail && f.sniff ? 0.62 : 0) - (f.nose || 0)) * Math.min(1, dt * 5); a.all = { neck: f.nose }
    return a.dir > 0 ? a.x < right + 95 : a.x > left - 95
}

// The eagle's hunt: from p down to q and up again; t 0-1. An arch that ends flat, as it opens its wings
function dive(p, q, t) { const e = t * t * (3 - 2 * t); return [p[0] + (q[0] - p[0]) * (0.35 * t + 0.65 * e), p[1] + (q[1] - p[1]) * Math.pow(e, 1.25)] }
