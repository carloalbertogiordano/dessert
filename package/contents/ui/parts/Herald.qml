import QtQuick
import "../lib/caravans.js" as Tales
import "../lib/herald.js" as News

// When a newer version is out: somebody runs in along the front dune with a sign, does what he can to be noticed, and runs away.
// It only says so: nothing is downloaded or installed
Item {
    id: herald
    anchors.fill: parent
    readonly property bool wanted: root.cfg.check_updates && !root.twin
    // what this screen remembers: when the server last answered, the version it named, when he last came
    readonly property var memo: { const m = (root.wall.configuration.Update ?? "").split("|"); return { asked: Number(m[0]) || 0, version: m[1] || "", came: Number(m[2]) || 0 } }
    function note(m) { m = Object.assign({}, memo, m); root.keep("Update", [m.asked, m.version, m.came].join("|")) }
    readonly property bool late: News.newer(memo.version, News.VERSION)
    readonly property real day: 86400000
    Timer {      // a few minutes after the start, then every hour: is it a day since the last answer?
        interval: 4 * 60000; repeat: true; running: herald.wanted; onRunningChanged: interval = 4 * 60000
        onTriggered: { interval = 3600000; if (Math.abs(Date.now() - herald.memo.asked) > herald.day) herald.check() }
    }
    function check() {
        const xhr = new XMLHttpRequest()
        xhr.onreadystatechange = function () { if (xhr.readyState === XMLHttpRequest.DONE && xhr.status > 0) herald.note({ asked: Date.now(), version: xhr.status === 200 ? News.published(xhr.responseText) : herald.memo.version }) }
        xhr.open("GET", News.PUBLISHED); xhr.send()
    }
    // twice a day at most, and only if there is somebody to see him
    Timer {
        interval: 60000; repeat: true; running: herald.wanted && herald.late && !herald.on && root.motion && !root.calm && root.battery === "full"
        onTriggered: if (!root.taken && Math.abs(Date.now() - herald.memo.came) > herald.day / 2 && Math.random() < 0.1) { herald.note({ came: Date.now() }); herald.start() }
    }

    property var way: null
    property real t: 0
    property int dir: 1
    property var o: null
    readonly property bool on: way !== null
    readonly property real k: root.lifeK * root.sizeOn(3)
    readonly property real px: o ? (dir > 0 ? o.x * k : root.width - o.x * k) : NaN
    function start() {
        if (on || root.field.layers.length < 5) return
        const W = root.width / k; dir = Math.random() < 0.5 ? 1 : -1; t = 0; way = News.plan(-160, W * (0.35 + 0.3 * Math.random()), W + 160); step(0)
    }
    function step(dt) { t += dt; if (t > way.long) { way = null; o = null; return } o = News.pose(way, t); easel.requestPaint() }
    Canvas {
        id: easel
        visible: herald.on; width: Math.ceil(290 * herald.k); height: Math.ceil(310 * herald.k)
        x: visible ? Math.round(herald.px - width / 2) : 0; y: visible ? Math.round(root.skyline(herald.px, 3) - 278 * herald.k) : 0
        onPaint: { const ctx = getContext("2d"); ctx.reset(); if (!herald.on) return
            Tales.paintHerald(ctx, herald.px - x, Object.assign(show.look(x, y, 3), { dir: herald.dir }), herald.o, News.hands(herald.o), News.onPole(herald.o, 0), News.onPole(herald.o, 110)) }
    }
    Connections { target: root; enabled: herald.on; function onBeat(dt) { herald.step(dt) } }
}
