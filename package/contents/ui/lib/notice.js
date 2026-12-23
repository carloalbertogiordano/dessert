.pragma library
// Who notices whom. The scene says what there is to be seen (root.sights in Scene.qml: [{ kind, x in px, n: which one }]); here is who cares, how, and for how long.
// A new sight: a line in SIGHTS, a line in DOES, and somebody who reports it

function step(t, a, b) { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
// the most striking first. reach: how near the group, in units; secs: how long they mind it; stop: they halt; hurry: how fast they go on afterwards; rest: seconds before the same kind moves them again; aim: how high they point
const SIGHTS = {
    worm: { reach: 1e9, secs: 9, stop: true, hurry: 1.7, rest: 60, aim: 0.25 },
    flyer: { reach: 420, secs: 6, stop: true, rest: 30, aim: 0.75 },
    star: { reach: 1e9, secs: 4.5, stop: true, rest: 90, aim: 1 },
    flush: { reach: 1100, secs: 4.5, rest: 120, aim: 0.5 },          // storks taking off from the water
    fennec: { reach: 480, secs: 6, rest: 90, aim: 0 },
    devil: { reach: 1500, secs: 6, stop: true, rest: 300, aim: 0.1 },
    ship: { reach: 800, secs: 4.5, rest: 60, aim: 0.8 },
    vulture: { reach: 500, secs: 4.5, rest: 240, aim: 0.9 },
    gust: { reach: 1e9, secs: 5, rest: 15, aim: 0 }
}
const KINDS = Object.keys(SIGHTS)
// what each does; where nothing is written: goes on as before. rider: whoever sits on the animal
const DOES = {
    worm: { person: "point", child: "point", rider: "shade", deep: "crouch", camel: "toss", beast: "toss", dog: "bark", elephant: "trunk" },
    flyer: { person: "shade", child: "point", rider: "shade", deep: "crouch", camel: "up", beast: "up", dog: "bark", elephant: "trunk" },
    star: { person: "point", child: "point", rider: "point", camel: "up" },
    flush: { person: "shade", child: "point", rider: "point", dog: "bark" },
    fennec: { person: "point", child: "hi", rider: "shade", camel: "up" },
    devil: { person: "shade", child: "point", rider: "shade", camel: "up", beast: "up" },
    ship: { person: "shade", child: "hi", rider: "shade", camel: "up" },
    vulture: { person: "shade", rider: "shade", beast: "up" },
    gust: { person: "hood", child: "hood", rider: "hood", camel: "low", beast: "low" }
}
function mind() { return { kind: "", n: 0, x: 0, t: 0, after: 0, hurry: 1, rest: {} } }
// m: what the group from tail to lead (px) has in mind; k: px in a unit
function notice(m, sights, lead, tail, k, dt) {
    for (const i in m.rest) m.rest[i] -= dt
    m.after -= dt
    if (m.kind) {
        const s = sights.find(s => s.kind === m.kind && s.n === m.n); if (s) m.x = s.x
        if ((m.t += dt) > SIGHTS[m.kind].secs) { const S = SIGHTS[m.kind]; m.rest[m.kind] = S.rest; m.hurry = S.hurry || 1; m.after = S.hurry ? 7 : 0; m.kind = "" }
        return
    }
    let best = null; for (const s of sights) if (!(m.rest[s.kind] > 0) && Math.max(tail - s.x, s.x - lead, 0) < SIGHTS[s.kind].reach * k && (!best || KINDS.indexOf(s.kind) < KINDS.indexOf(best.kind))) best = s
    if (best) { m.kind = best.kind; m.n = best.n; m.x = best.x; m.t = 0 }
}
function pace(m) { const S = SIGHTS[m.kind]; return S ? (S.stop && m.t < S.secs - 0.8 ? 0 : 1) : m.after > 0 ? m.hurry : 1 }
function busy(e) { return !!(e.jar || e.parasol || e.banner || e.tambourine || e.flute || e.lamp || e.spear) }      // no free hand
function sort(u) { return u.t === "person" ? (u.e.blue ? "deep" : u.e.paint ? "" : u.e.size < 0.8 ? "child" : "person") : u.t === "beast" ? (u.kind === "dog" ? "dog" : "beast") : u.t }
function act(what, q, t, aim) {
    switch (what) {
    case "point": return { look: 0.35 * q + 0.65 * q * aim, point: q, aim: aim }
    case "shade": return { look: q * (0.2 + 0.6 * aim), shade: q }
    case "look": return { look: q * (0.2 + 0.8 * aim) }
    case "hi": return { hi: q }
    case "hood": return { hood: q, bow: 0.3 * q }
    case "crouch": return { kneel: 0.9 * q }
    case "up": return { neck: -0.13 * q }
    case "toss": return { neck: q * (-0.13 - 0.09 * Math.sin(t * 4.5)) }
    case "low": return { neck: 0.16 * q }
    case "trunk": return { neck: -3.6 * q }
    case "bark": return { neck: -0.17 * q * Math.abs(Math.sin(t * 6)) }
    }
    return {}
}
// the pose of one member, at x px and facing right; seed: 0-1, its own: they do not all start together
function gesture(m, u, seed, x) {
    const S = SIGHTS[m.kind], D = DOES[m.kind]; if (!S) return {}
    const who = sort(u), t = m.t - 0.9 * ((seed * 7.3) % 1), q = step(t, 0, 0.7) * (1 - step(t, S.secs - 2.2, S.secs - 1.4)), behind = m.x < x - 20, rider = u.t === "camel" ? u.load && u.load.who : u.top && u.top.who
    // on foot they turn round to see what is behind them, if they have stopped; else they do not bother
    const turned = behind && S.stop && u.t === "person" && who !== "deep", blind = behind && !turned && m.kind !== "gust"
    let what = D[who]; if (u.t === "person" && what && who !== "deep") { if (busy(u.e)) what = m.kind === "gust" ? "" : "look"; else if (what === "point" && who === "person" && (seed * 3.7) % 1 > 0.55) what = "shade" }      // not a chorus
    const out = blind && u.t === "person" && who !== "deep" ? {} : act(what, q, t, S.aim)
    if (rider && !blind && D.rider && !rider.lance && !rider.banner) Object.assign(out, act(D.rider, q, t, S.aim))
    if (turned && t > 0.9 && t < S.secs - 1.9) out.dir = -1
    return out
}
// ---- the dog of a caravan leaves its place, runs at the fennec, barks at it and comes back ----
// h: { step: units ahead of its place, w: speed over the ground, gait, run, go, dir }; len: its stride at a walk
function hound(walked) { return { step: 0, w: 0, gait: walked, run: 0, go: 1, dir: 1, t: 0, phase: "out", first: true } }
// prey: where the fennec is, in units from the dog's place (NaN: gone); v: speed of the caravan; false: back in its place, in step
function houndStep(h, dt, prey, v, walked, pace, len, gaitStep) {
    if (h.first) { h.w = v; h.first = false }
    h.t += dt; let to = 0, run = 0
    if (h.phase === "out") { to = (prey > h.step ? 1 : -1) * pace * 5; run = 1; if (isNaN(prey) || Math.abs(h.step) > 230 || h.t > 4) { h.phase = "bark"; h.t = 0 } }
    if (h.phase === "bark") { to = 0; run = 0; h.bark = step(h.t, 0.3, 0.6) * (1 - step(h.t, 1.9, 2.3)) * Math.abs(Math.sin(h.t * 7)); if (h.t > 2.4) { h.phase = "back"; h.t = h.bark = 0 } }
    if (h.phase === "back") { to = v + Math.max(-pace * 4, Math.min(pace * 4, -h.step * 1.6)); run = Math.abs(to - v) > pace ? 0.8 : 0 }
    h.w += (to - h.w) * Math.min(1, dt * 5); h.run += (run - h.run) * Math.min(1, dt * 5); h.step += (h.w - v) * dt; h.gait += gaitStep(Math.abs(h.w) * dt, h.run)
    if (Math.abs(h.w) > 6) h.dir = h.w > 0 ? 1 : -1
    else if (h.phase === "back" && Math.abs(h.step) < 1.5) h.dir = 1
    h.go = Math.min(1, Math.abs(h.w) / (pace * 0.6))
    if (h.phase !== "back" || Math.abs(h.step) > 1.5 || h.dir < 0) return true
    let d = (walked - h.gait) % len; if (d > len / 2) d -= len; if (d < -len / 2) d += len      // its legs fall in with the step it would have had
    h.gait += Math.max(-14 * dt, Math.min(14 * dt, d)); h.step *= Math.max(0, 1 - dt * 3)
    return Math.abs(d) > 0.6 || h.run > 0.03
}
