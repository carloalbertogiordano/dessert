import QtQuick
import "../lib/life.js" as Life
import "../lib/caravans.js" as Tales
import "../lib/config.js" as Conf

// Caravan: crosses at a true walking pace (~4 min), then the next one sets out after 5-12 minutes; by day only
Item {
    id: caravan
    anchors.fill: parent
    opacity: dusk ? 1 : root.clamp((root.elev + 4) / 2, 0, 1)
    visible: opacity > 0
    property var who: null                         // null: the merchants; else one of Tales.groups()
    readonly property var crew: who || Tales.merchants(n)
    readonly property bool dusk: !!(who && who.dusk)
    property int toEvent: 3                        // passages before the next encounter
    readonly property real k: root.lifeK
    property real size: 1                          // more or fewer of them, decided when they set out
    readonly property int n: count(size)
    function count(q) { return Math.max(3, Math.min(8, Math.round(Life.caravanCount(root.width, root.height) * q))) }
    readonly property real len: Tales.caravanUnits(crew) * k
    readonly property real speed: Life.caravanSpeed(k) * (who ? who.speed : 1)
    property real walked: root.width * 0.62        // the leader's x; keeps counting while the tracks fade
    property real paces: walked                    // what the legs go by: they rest while a window covers the screen
    property real wait: 480                        // seconds before the next one
    readonly property real over: (walked - root.width - len) / speed      // seconds since it left the screen
    readonly property bool walking: over < 0
    function advance(dt) {
        walked += speed * dt; if (root.asleep) return      // nothing new sets out unseen
        paces = walked
        if (over <= wait || root.birds || show.on || root.elev < -8 && !root.birthday) return
        if (root.battery === "still") return
        if (root.elev > 0 && !root.calm && --toEvent < 0) { toEvent = Math.round(root.cfg.frequency.encounter_every * (0.8 + 0.4 * Math.random())) - 1; if (show.play(show.choose())) return }
        const g = pickGroup(); if (g !== undefined) depart(g)
    }
    function depart(g) {
        const q = Conf.crowd(root.cfg, root.battery) * (0.8 + 0.4 * Math.random()), c = g ? Tales.sized(g, q) : Tales.merchants(count(q))
        if (oasis.there && oasis.life.water > 0.3 && show.play(Tales.halt(c))) return      // nobody walks past water
        size = q; who = g ? c : null; walked = 0; wait = 300 + Math.random() * 420
    }
    property bool party: false                     // on the birthday, every other passage is the feast
    function pickGroup() {
        if (root.birthday && (party = !party)) return Tales.feast("birthday")
        if (root.calm) return root.elev > -1 && Conf.wants(root.cfg, "merchants") ? null : undefined
        const L = Tales.groups().filter(g => Conf.wants(root.cfg, g.id)).filter(g => g.dusk ? root.elev < 5 : root.elev > -1)
        let x = Math.random() * L.reduce((a, g) => a + g.often, 0)
        for (const g of L) if ((x -= g.often) < 0) return g.id === "merchants" ? null : g
        return undefined
    }
    Connections { target: root; enabled: caravan.visible && caravan.walking; function onBeat(dt) { caravan.advance(dt) } }
    Timer { running: root.motion && !show.on && !(caravan.visible && caravan.walking); repeat: true; interval: 2000; onTriggered: caravan.advance(2) }
    function opts(dx, dy) {
        return Object.assign({ x: walked - dx, walked: walked + 1000, k: k, n: n, dir: 1, wind: root.wind, t: walked / speed,
                               ground: x => root.skyline(x + dx) - dy }, root.lifeC, { lightX: root.lifeC.lightX - dx })
    }
    Canvas {   // footprints: the wind shortens the trail
        id: tracks
        y: root.height * 0.45; width: root.width; height: root.height * 0.25
        opacity: root.clamp(1 - caravan.over / caravan.wait, 0, 1)
        Timer { running: root.motion && caravan.visible && tracks.opacity > 0; repeat: true; triggeredOnStart: true; interval: 4000; onTriggered: tracks.requestPaint() }
        onWidthChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); Life.paintTracks(ctx, caravan.opts(0, y)) }
    }
    Troop { crew: caravan.walking ? caravan.crew : null; lead: caravan.walked; walked: caravan.paces; pace: ({ v: caravan.speed / caravan.k, run: undefined }) }
}
