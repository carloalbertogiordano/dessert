import QtQuick
import "../lib/dunes.js" as Dunes
import "../lib/caravans.js" as Tales
import "../lib/config.js" as Conf
import "../lib/lands.js" as Lands

Item {
    id: show
    parent: root.standOn(plane, true); anchors.fill: parent
    property int plane: 1                          // Dunes.planes()
    property var ev: null
    property var acts: null
    property real t: 0
    property real at: 0                            // screen x of the scene's origin
    property real k: root.lifeK
    property real y0: 0
    property real spot: 0                          // where the ground is levelled, for the cave or the pool
    property real flat: 0
    property real r: 0
    readonly property bool on: ev !== null
    readonly property bool flight: on && !!acts?.some(a => a.prop === "saucer")      // something large that glides: it wants more beats
    readonly property real span: 1600              // scene units the scripts reckon with
    readonly property var cave: acts ? acts.find(a => a.rise !== undefined) || null : null
    property real rise: 0
    property real open: 0
    property real glow: 0
    property real pour: 0
    property real storm: 0
    property var cast: []                          // the actors that are not props
    property rect board: Qt.rect(0, 0, 0, 0)       // the part of the screen the props need, beat by beat
    // the scripts are written at a true pace: played a little faster, to go with the caravans. The halt has its haste already
    readonly property real tempo: !ev || ev.id === "halt" || ev.id === "flying_carpet" ? 1 : plane === 2 ? 1.2 : 1.4
    property bool basin: false                     // whoever plays stands beside water (parts/Pool.qml)
    property var pond: null                        // the life of a lake that is there only for the scene
    property bool soft: false                      // there is no lake here: one rises for the scene, and dries up after it
    property var seen: { try { return JSON.parse(root.wall.configuration.Seen || "{}") } catch (e) { return {} } }
    opacity: 0
    function look(dx, dy, p) { return Object.assign(light(dx, dy, p), { t: root.clock }) }
    // the same without the clock: a property that asks for this one is not worked out again at every beat
    function light(dx, dy, p) {
        p = p ?? 1; const c = root.lifeOn(p), h = Tales.hourLight(root.elev), st = Dunes.lightState(root.duneOpts()), hz = root.duneOpts().horizon
        return Object.assign({ k: root.lifeK * root.sizeOn(p), wind: root.wind, sand: Dunes.duneMix(st.lit, hz, 0.12), crest: Dunes.crestSand(root.duneOpts(), Dunes.planes()[p].layer), ground: X => root.skyline(X + dx, p) - dy }, c, h, { lightX: c.lightX - dx })
    }
    function sky() { return [0, 3].map(i => { const c = root.skyColor(i); return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)] }) }
    // the ground made level around x: it takes the lowest height there, so that nothing floats
    function level(x, r, p) { if (!(r > 0)) return root.skyline(x, p); let m = 0; for (let i = -8; i <= 8; i++) m = Math.max(m, root.skyline(x + i / 8 * r * 1.05 * root.lifeK * root.sizeOn(p ?? 1), p)); return m }
    // where the water lies on plane p; near: where it was before
    function hollow(p, near) { const b = Dunes.findBasin(root.width, root.field, root.lifeK * root.sizeOn(p), near, p); if (b) return b; const x = place(0, undefined, p); return { x: x, y: level(x, 240, p), r: 240 } }
    function levelled(X, x, y, r, p) { const q = Tales.lifeStep(Math.abs(X - x) / (root.lifeK * root.sizeOn(p ?? 1)), r * 1.1, r * 1.8), g = root.skyline(X, p); return q >= 1 ? g : y + (g - y) * q }
    // the flattest stretch in sight, clear of the front dune and of the camp; chance > 0 lets other good places win now and then; to: no further right than this
    function place(chance, to, p) {
        p = p ?? 1; const L = root.field.layers, k = root.lifeK * root.sizeOn(p), over = p === 1 ? 3 : Dunes.planes()[p].layer + 1; let best = root.width / 2, cost = 1e9
        for (let x = root.width * 0.24; x < root.width * (to || 0.78); x += 20) {
            let lo = 1e9, hi = 0, c = 0
            for (let i = -10; i <= 10; i++) { const X = x + i * 48 * k, y = root.skyline(X, p); lo = Math.min(lo, y); hi = Math.max(hi, y)
                for (let j = over; j < L.length; j++) { const e = L[j].crestAt(Math.round(X / 2) * 2); if (e < y - 2) c += 40 + (y - e) / k; else if (e > y + 2) c += 3 * Math.max(0, y + 90 * k - e) } }
            c += (hi - lo) * 6; if (camp.visible) c += Math.max(0, 900 * k - Math.abs(x - camp.spot)); if (oasis.there && chance > 0) c += Math.max(0, 800 * k - Math.abs(x - oasis.spot)); if (ruin.visible && ruin.plane === p) c += Math.max(0, 600 * k - Math.abs(x - ruin.spot))
            c *= 1 + chance * Math.random(); if (c < cost) { cost = c; best = x }
        }
        return best
    }
    // ---- which one: the hard and the fabulous ones spaced as the settings say ----
    readonly property var rare: Conf.rare()
    function fits(id) {
        if (!Conf.wants(root.cfg, id)) return false
        const day = root.sunHigh > 4 && !(root.sunBite && root.sunBite.cover > 0.5), pool = oasis.there && oasis.life.water > 0.3 && root.land === "desert"
        if (id === "flying_carpet") return root.nightness > 0.6 && moonItem.visible && root.cloud < 0.7
        if (id === "forty_thieves" || id === "cave_of_wonders") return day || root.sunHigh < -8
        if (id === "visitors" || id === "impostor") return root.sunHigh < -10 && root.cloud < 0.85
        if (id === "sunbather") return root.elev > 10 && root.cloud < 0.6 && !root.rain
        if (id === "sandstorm") return day && root.wind > 22
        if (id === "mirage" || id === "camel_knows") return shimmer.heat > 0 && root.cloud < 0.25 && (id === "mirage" || pool)
        if (id === "watering") return day && pool
        return day
    }
    function choose() {
        const now = Date.now(), D = 86400000, L = Tales.scenes().map(e => e.id).filter(fits)
        const R = now - (seen.last || 0) >= root.cfg.frequency.rare_every_hours * D / 24 ? L.filter(id => rare.includes(id) && now - (seen[id] || 0) >= root.cfg.frequency.same_rare_after_days * D) : []
        const C = R.length ? R : L.filter(id => !rare.includes(id) && id !== seen.common)
        return C.length ? C[Math.floor(Math.random() * C.length)] : ""
    }
    // p: the plane. Cave and carpet have a place of their own, whoever drinks goes where the water is; in the front row nobody plays, it is too close
    function play(id, p) {
        const e = typeof id === "string" ? Tales.scenes().find(e => e.id === id) : id; if (!e || on || !root.field.layers.length) return false
        id = e.id; let A = e.start(span); const pool = A.find(a => a.prop === "pool"), hole = A.find(a => a.rise !== undefined)
        plane = pool ? (oasis.there ? oasis.plane : Math.floor(Math.random() * 3)) : hole || id === "flying_carpet" || id === "mirage" ? 1 : p >= 0 && p < 3 ? p : Dunes.pickPlane(Math.random(), [1, 4, 3]); const C = root.lifeK * root.sizeOn(plane)
        let tall = 0; k = C; r = 0; y0 = 0; at = 0
        if (id === "flying_carpet") {                    // round the real moon, at its size
            const up = moonItem.visible, mx = up ? moonItem.x + moonItem.width / 2 : root.width * 0.6, my = up ? moonItem.y + moonItem.height / 2 : root.height * 0.2
            k = moonItem.r / 46; at = mx - span * 0.55 * k; y0 = Math.round(my - 98 * k)
        } else {
            const bed = pool ? (oasis.there ? oasis.bed : hollow(plane, null)) : null; r = pool ? bed?.r ?? 300 : hole ? 300 : 0
            const mid = pool ? pool.x : hole ? hole.x : span / 2; spot = bed ? bed.x : place(0.5, 0.55, plane); at = spot - mid * C; flat = bed ? bed.y : level(spot, r, plane)
            let top = flat - (hole ? 440 : 250) * C, low = flat + 120 * C
            for (let X = 0; X <= root.width; X += 40) { const y = root.skyline(X, plane); top = Math.min(top, y - 190 * C); low = Math.max(low, y + 20 * C) }
            y0 = Math.round(top); tall = Math.ceil(low - top)
        }
        if (id === "flying_carpet") tall = Math.ceil(330 * k)
        A = Tales.begin(e, span, -at / k, (root.width - at) / k); soft = false
        if (id === "flying_carpet") A[0].hide = true
        if (pool) { const w = A.find(a => a.prop === "pool"); w.r = r; w.life = oasis.there ? oasis.life : Tales.standing(0); soft = !oasis.there; pond = w.life }
        basin = !!pool
        board = Qt.rect(0, y0, 0, tall)
        const s = Object.assign({}, seen), now = Date.now(); if (rare.includes(id)) s[id] = s.last = now; else if (id !== "halt") s.common = id
        seen = s; root.keep("Seen", JSON.stringify(s))
        t = A.from; storm = 0; acts = A; ev = e; cast = A.filter(a => !a.prop); opacity = 1; frame(); console.warn("dessert: scene", id, id === "halt" ? cast[0].c.id : "", Dunes.planes()[plane].name); return true
    }
    // the props' canvases go where the props are
    function frame() {
        const b = Tales.bounds(acts); let x = 0, w = 0
        if (b) { x = Math.floor(at + b[0] * k); w = Math.ceil((b[1] - b[0]) * k / 128) * 128; if (w >= root.width) { x = 0; w = root.width } else if (x > root.width || x + w < 0) w = 0 }
        board = Qt.rect(x, board.y, w, board.height); back.stir(); front.stir()
    }
    // one step of the script; the scene is over when everyone has left the screen. False: it has just ended
    function advance(dt) {
        const A = acts; t += dt; if (A.ended === undefined) Tales.run(ev, A, t, dt, span)
        if (A.ended === undefined && (t > ev.long && Tales.gone(A) || t > ev.long + 900)) A.ended = t
        const s = A.ended === undefined ? 0 : t - A.ended
        if (soft) pond = A.find(a => a.prop === "pool").life = Tales.standing(Tales.lifeStep((t - A.from) / 8, 0, 1) * (1 - Tales.lifeStep(s / 8, 0, 1)))
        if (A.ended === undefined || Tales.close(A, s) || soft && s < 8) return true
        finish(); return false
    }
    function finish() {
        const c = acts.find(a => (a.prop === "cairn" || a.prop === "bones") && !a.hide)
        if (c && (c.k === undefined || c.k > 0.5)) root.keep("Relic", [c.prop, ((at + c.x * k) / root.width).toFixed(4), Date.now(), plane, root.land].join("|"))
        ev = null; acts = null; cast = []; storm = 0; basin = soft = false; pond = null; opacity = 0
        if (caravan.walking) return      // the scene was asked for while they were crossing: they are still on their way
        caravan.trod = false; caravan.who = null; caravan.wait = 150 + Math.random() * 300; caravan.walked = root.width + caravan.len + 1
    }
    // at night there are no caravans to count: now and then a tale, when one is due
    Timer { running: root.motion && !root.calm && root.sunHigh < -8; repeat: true; interval: 30000; onTriggered: if (!root.taken && Math.random() < 0.03) { const id = show.choose(); if (show.rare.includes(id)) show.play(id) } }
    // "forty_thieves", "ambush:near", "caravan:elephants:front" or "oasis:12": seen at once (dessert show)
    readonly property string ask: root.wall.configuration.ShowEvent ?? ""
    onAskChanged: later.restart()
    Timer {
        id: later; interval: 1500; running: true
        onTriggered: {
            if (root.twin || show.ask === "" || show.ask[0] === "-") return
            const [a, b, c] = show.ask.split(":"); root.keep("ShowEvent", "-" + Date.now())      // always a new value: one equal to what was loaded is not written, and the scene would play again at the next login
            if ((a === "oasis" || a === "magi") && b && b !== "off" && root.land !== "desert") root.landTry = "desert"      // nowhere else
            if (a === "oasis") { root.oasisTry = b === undefined || b === "" ? -1 : Number(b); root.oasisPlane = root.oasisTry < 0 ? Dunes.poolPlane(root.oasisSince) : c === undefined ? Math.floor(Math.random() * 3) : Math.max(0, Dunes.planeNamed(c)); return }
            if (a === "magi") { root.magiTry = b === undefined || b === "" ? -1 : Number(b); return }
            if (a === "storks") { if (!storks.flying) storks.start(true); return }
            if (a === "meteor") { meteor.launch(); return }
            if (a === "comet") { comet.asked = b !== "off"; return }
            if (a === "worm") { worm.start(); return }
            if (a === "eclipse") { if (root.sunHigh < 12) root.pretend(12.5, 52); root.eclipseTry = 0; return }
            if (a === "storm") { lightning.asked = true; lightning.strike(); return }
            if (a === "rainbow") { if (root.sunHigh < 4) root.pretend(16.5, 58); rainbow.asked = true; return }
            if (a === "fireworks") { if (root.nightness < 1) root.pretend(0, 70); fireworks.start(60); return }
            if (a === "flowers") { root.bloomTry = b === "off" ? -1 : 1; return }
            if (doings.start(a)) return
            if (a === "scenery") { root.landTry = Lands.lands().includes(b) ? b : ""; return }
            if (a === "ruins") { root.ruinTry = b === "off" ? -1 : b === undefined ? (root.ruinTry + 1) % Tales.ruins().length : Math.max(0, Tales.ruins().indexOf(b)); return }
            if (a === "update") { root.asked = true; herald.start(); return }
            if (a === "ship") { ships.start(b); return }
            if (a === "insects") { bugs.start(); bugs.start(); return }
            if (a === "fennec") { fennec.start(b === undefined ? undefined : Math.min(2, Math.max(0, Dunes.planeNamed(b)))); return }
            root.asked = true; if (show.on) show.finish()      // what was asked for takes the place of what is there
            if (a === "caravan") { const g = Tales.called(b); if (b === "halloween" && root.sunHigh > -8) root.pretend(23, 200); if (g?.land && !root.landTry && root.land !== g.land) { root.landTry = g.land; caravan.guest = true }      // where they belong
                if (g) caravan.depart(b === "merchants" ? null : g, Math.max(0, c === undefined ? (caravan.wet ? oasis.plane : 1) : Dunes.planeNamed(c))); return }
            show.play(a, b === undefined ? 1 : Dunes.planeNamed(b))
        }
    }
    Connections {
        target: root; enabled: show.on
        function onBeat(dt) {
            dt *= show.tempo; if (!show.advance(dt)) return
            const A = show.acts
            const c = show.cave; if (c) { show.rise = c.rise; show.open = c.open; show.glow = c.glow * (0.86 + 0.14 * Math.sin(root.clock * 5) * Math.sin(root.clock * 3.1)); show.pour = c.pour }
            show.storm = A.storm || 0
            for (let i = 0; i < troops.count; i++) troops.itemAt(i).follow(show.cast[i], show.at, dt)
            show.frame()
        }
    }
    Image { id: caveTex; source: show.cave ? "../images/cave.png" : ""; visible: false; smooth: true }
    Cave {}
    Saucer {}
    Pool { id: lake; visible: show.soft; plane: show.plane; life: show.soft ? show.pond : null; spot: show.spot; flat: show.flat; r: show.r; changing: life !== null && life.water < 1 }
    Board { id: back; plane: show.cast.length ? "back" : "" }
    Repeater {
        id: troops
        model: show.cast.length
        Troop {
            plane: show.plane; pool: !show.basin ? null : show.soft ? lake : oasis
            required property int index
            crew: show.cast[index]?.c ?? null; sheeted: false; steady: false; visible: false
            ground: X => show.r > 0 ? show.levelled(X, show.spot, show.flat, show.r, show.plane) : root.skyline(X, show.plane)
            wind: root.wind + 45 * show.storm
        }
    }
    Saucer { part: 1 }
    Board { id: front; plane: "front"; idle: !show.cast.length }
    Cave { front: 1 }
}
