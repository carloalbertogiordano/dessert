import QtQuick
import "../lib/caravans.js" as Tales
import "../lib/wild.js" as Wild

// A fennec on its own business, on a clock of its own: it runs from the caravans, and from the eagle
Item {
    id: fennec
    readonly property bool ok: root.cfg.animations.fennec && root.motion && !root.calm && root.battery === "full"
    readonly property bool on: act !== null
    property int plane: 1
    property var act: null
    property var mind: null
    property real next: 60
    property real fright: 0                        // seconds left of being scared by the worm
    property real hunter: NaN                      // px: the eagle that is after it
    readonly property real k: root.lifeK * root.sizeOn(plane)
    readonly property real px: { troop.tick; return act ? act.x * k : NaN }
    parent: root.standOn(plane, true); anchors.fill: parent
    function start(p) {
        if (on || !root.field.layers.length) return
        plane = p ?? (storks.phase === "drink" ? storks.plane : caravan.walking && caravan.visible && caravan.plane < 3 && Math.random() < 0.6 ? caravan.plane : Math.floor(Math.random() * 3)); mind = Wild.foxNew(0, root.width / k, Math.random); hunter = NaN
        const a = Object.assign({}, { c: Tales.little(), x: mind.x, dir: mind.dir, walked: 900, v: 40, go: 1, quick: 5 }); act = a; troop.follow(a, 0, 0.05)
    }
    function taken() { act = null; mind = null }
    Timer { running: fennec.ok && !fennec.on; repeat: true; interval: 2000; onTriggered: if ((fennec.next -= 2) < 0) { fennec.next = 90 + 200 * Math.random(); fennec.start(eagle.out ? eagle.plane : undefined) } }
    Troop { id: troop; plane: fennec.plane; crew: fennec.act?.c ?? null; sheeted: false; steady: false; visible: false }
    onActChanged: if (!act) troop.visible = false
    Connections {
        target: root; enabled: fennec.on
        function onBeat(dt) {
            if (fennec.fright > 0) { fennec.fright -= dt; fennec.mind.scared = 1.2 }
            fennec.mind.prey = storks.phase === "drink" && storks.plane === fennec.plane ? oasis.spot / fennec.k : NaN; fennec.mind.trail = caravan.trod && caravan.plane === fennec.plane && caravan.over > 0 && caravan.over < caravan.wait * 0.6
            const f = fennec, folk = root.folk(f.plane).concat(isNaN(f.hunter) ? [] : [f.hunter]).map(x => x / f.k)
            if (Wild.foxStep(f.mind, f.act, dt, folk, 0, root.width / f.k, Tales.pace(), Tales.actor, Math.random)) troop.follow(f.act, 0, dt); else f.taken()
        }
    }
}
