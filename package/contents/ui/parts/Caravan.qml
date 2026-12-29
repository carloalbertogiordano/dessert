import QtQuick
import "../lib/life.js" as Life
import "../lib/caravans.js" as Tales
import "../lib/config.js" as Conf
import "../lib/dunes.js" as Dunes
import "../lib/notice.js" as Notice

// Caravan: crosses in two or three minutes, then the next one sets out after 5-12 minutes; by day, or by night too if the settings say so (caravans_at_night): half as many, counting the time they take to cross
Item {
    id: caravan
    parent: root.standOn(plane); anchors.fill: parent
    property int plane: 1                          // how far away they pass, decided when they set out
    property bool trod: true                       // the footprints are theirs
    visible: out || root.sunHigh > -4 || nights || who?.id === "halloween"
    readonly property bool nights: root.cfg.caravans_at_night || root.halloween
    readonly property bool dark: nights && root.sunHigh < 2      // time to light the lamps
    property bool out: false                       // seen on their way: they finish it, even if night falls
    property var who: null                         // null: the merchants; else one of Tales.groups()
    readonly property var crew: who || equip(Tales.merchants(n))
    function equip(c) { return dark || c.id === "halloween" ? Tales.lamps(c) : c }
    property int toEvent: 3                        // passages before the next encounter
    readonly property real k: root.lifeK * root.sizeOn(plane)
    property real size: 1                          // more or fewer of them, decided when they set out
    readonly property int n: count(size)
    function count(q) { return Math.max(3, Math.min(8, Math.round(Life.caravanCount(root.width, root.height) * q))) }
    readonly property real len: Tales.caravanUnits(crew) * k
    readonly property real speed: Life.caravanSpeed(k) * ((who ? who.speed : 1) + Dunes.planes()[plane].haste)
    property real walked: root.width * 0.62        // the leader's x; keeps counting while the tracks fade
    property real paces: walked                    // what the legs go by: they rest while a window covers the screen
    property real gait: 1                          // 0: they have stopped to look; above 1: in a hurry to get away
    property var mind: Notice.mind()               // what they have noticed (lib/notice.js)
    readonly property int dog: crew.units.findIndex(u => u.kind === "dog")
    property var hound: null                       // the dog, while it is away from its place
    property real leash: 0                         // seconds before it runs off again
    property real wait: 480                        // seconds before the next one
    readonly property real over: (walked - root.width - len) / speed      // seconds since it left the screen
    readonly property bool walking: over < 0
    function advance(dt) {
        if (visible) out = true
        if (root.asleep) { if (troop.act) { hound = null; mind = Notice.mind(); gait = 1; troop.gesture(null) } }
        else { Notice.notice(mind, Notice.rushed(who) ? [] : root.sights(), walked, walked - len, root.lifeK, dt); gait += (Notice.pace(mind) - gait) * Math.min(1, dt * 2) }
        walked += speed * gait * dt; if (root.asleep) return      // nothing new sets out unseen
        paces = walked; if (walking) react(dt)
        if (over <= wait * (dark && !root.halloween ? 2.3 : 1) || show.on || root.sunHigh < -8 && !root.birthday && !nights) return
        if (root.battery === "still") return
        if (root.sunHigh > 0 && !root.calm && --toEvent < 0) { toEvent = Math.round(root.cfg.frequency.encounter_every * (0.8 + 0.4 * Math.random())) - 1; if (show.play(show.choose())) return }
        const g = pickGroup(); if (g !== undefined) depart(g, Dunes.pickPlane(Math.random(), g?.dry ? odds.map((o, i) => wet && i === oasis.plane ? 0 : o) : odds))
    }
    function react(dt) {
        const at = i => { let x = walked; for (let j = 0; j <= i; j++) x -= crew.units[j].gap * k; return x }
        leash -= dt
        if (dog >= 0 && !hound && leash < 0 && fennec.on && fennec.plane === plane && Math.abs(fennec.px - at(dog)) < 420 * k && fennec.px > 0 && fennec.px < root.width) { hound = Notice.hound(walked / k); leash = 60 }
        if (hound && !Notice.houndStep(hound, dt, fennec.on && fennec.plane === plane ? (fennec.px - at(dog)) / k : NaN, speed * gait / k, walked / k, Tales.pace(), troop.cast.sheets[troop.cast.units[dog].sheet].len, Tales.stepping)) hound = null
        if (!mind.kind && !hound && Math.abs(gait - Math.max(1, gait)) < 0.03) { if (troop.act) troop.gesture(null); return }
        const run = crew.run || 0, X = crew.units.map((u, i) => at(i))
        troop.gesture({ c: crew, x: walked / k, dir: 1, walked: paces / k, v: speed / k, run: run, r: run, go: Math.min(1, gait),
            pose: (i, u) => hound && i === dog ? { hound: hound, neck: -0.17 * (hound.bark || 0), dir: hound.dir } : Notice.gesture(mind, u, Tales.unitSeed(u, i), X[i]) }, dt)
    }
    readonly property bool wet: oasis.there && oasis.life.water > 0.3
    readonly property var odds: [2.5, 4, 2.5, 1].map((o, i) => dark && i === 1 ? 0 : wet && i === oasis.plane ? 9 : wet ? o / 2 : o)      // water draws them; after dark not through the camp, or the three kings
    function depart(g, p) {
        recent = recent.concat(g ? g.id : "merchants").slice(-8)
        if (g?.other && Math.random() < 0.5) g = Object.assign({}, g, g.other)      // the same one, dressed differently
        if (g?.scene && show.play(g.scene(equip(g)), p)) return      // they do more than walk: parts/Show.qml plays them
        const q = Conf.crowd(root.cfg, root.battery) * (0.8 + 0.4 * Math.random()), c = equip(g ? Tales.sized(g, q) : Tales.merchants(count(q)))
        if (wet && p === oasis.plane && !g?.dry && show.play(Tales.halt(c, Dunes.planes()[p].haste))) return      // nobody walks past water, but those who never drink (they keep to the other planes)
        plane = p; trod = true; size = q; who = g || nights ? c : null; walked = 0; mind = Notice.mind(); hound = null; gait = 1; troop.gesture(null); wait = 300 + Math.random() * 420
        console.warn("dessert: caravan", g ? g.id : "merchants", Dunes.planes()[p].name)
    }
    // on another desktop: whoever noticed something forgets it; and one that has not been seen yet has somebody on the way soon
    function calm() { mind = Notice.mind(); hound = null; gait = 1; guest = false; troop.gesture(null); paces = walked }
    function newcomer() { who = null; trod = false; out = false; wait = 20 + 100 * Math.random(); walked = paces = root.width + len + 1 }
    readonly property bool settled: troop.settled
    property bool guest: false                     // asked for by "dessert show", in the landscape they belong to: it goes when they have gone
    onWalkingChanged: if (!walking && guest) { guest = false; root.landTry = "" }
    property var recent: []                        // who passed lately: nobody comes twice in a row
    property bool party: false                     // on the birthday, every other passage is the feast
    // where on the screen those between x = a and b have their feet
    function under(a, b) { let x = walked; return crew.units.map((u, i) => (x -= u.gap * k) + (hound && i === dog ? hound.step * k : 0)).filter(x => x > a && x < b) }
    function pickGroup() {
        if (root.birthday && (party = !party)) return Tales.feast("birthday")
        if (root.halloween && (!root.cfg.caravans_at_night || (party = !party))) return Tales.feast("halloween")      // that night the others stay at home, or take turns with them
        if (root.calm) return (root.sunHigh > -1 || nights) && Conf.wants(root.cfg, "merchants") ? null : undefined
        let L = Tales.groups().filter(g => Conf.wants(root.cfg, g.id) && (!g.land || g.land === root.land)).filter(g => g.dusk ? root.sunHigh < 5 : root.sunHigh > -1 || nights), fresh = L.filter(g => !recent.includes(g.id)); if (fresh.length) L = fresh
        let x = Math.random() * L.reduce((a, g) => a + g.often, 0)
        for (const g of L) if ((x -= g.often) < 0) return g.id === "merchants" ? null : g
        return undefined
    }
    Connections { target: root; enabled: caravan.visible && caravan.walking; function onBeat(dt) { caravan.advance(dt) } }
    Timer { running: root.motion && !root.held && !show.on && !(caravan.visible && caravan.walking); repeat: true; interval: 2000; onTriggered: caravan.advance(2) }
    function opts(dx, dy) {
        return Object.assign({ x: walked - dx, walked: walked + 1000, k: k, n: n, dir: 1, wind: root.wind, t: walked / speed,
                               ground: x => root.skyline(x + dx, plane) - dy }, root.lifeOn(plane), { lightX: root.lifeC.lightX - dx })
    }
    Canvas {   // footprints: the wind shortens the trail
        id: tracks
        y: root.height * 0.45; width: root.width; height: root.height * (caravan.plane === 3 ? 0.5 : 0.3); visible: caravan.trod
        opacity: root.clamp(1 - caravan.over / caravan.wait, 0, 1)
        Timer { running: (root.motion || root.twin) && !root.held && caravan.visible && tracks.opacity > 0; repeat: true; triggeredOnStart: true; interval: 4000; onTriggered: tracks.requestPaint() }
        onWidthChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); Life.paintTracks(ctx, caravan.opts(0, y)) }
    }
    Troop { id: troop; plane: caravan.plane; crew: caravan.walking ? caravan.crew : null; lead: caravan.walked; walked: caravan.paces; pace: ({ v: caravan.speed / caravan.k, run: undefined }) }
}
