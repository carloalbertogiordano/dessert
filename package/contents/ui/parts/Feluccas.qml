import QtQuick
import "../lib/lands.js" as Lands

// Sails on the river: painted once a minute at most, moved by the common clock; behind the near shore
Item {
    id: fleet
    visible: root.river
    property var at: [0.16, 0.5, 0.86]             // of the width
    Repeater {
        model: fleet.visible ? 3 : 0
        Canvas {
            id: boat
            required property int index
            readonly property real s: root.height / 1080 * [0.42, 0.62, 0.5][index]
            readonly property real px: root.width * fleet.at[index]
            readonly property int dir: index === 1 ? -1 : 1
            width: Math.ceil(170 * s); height: Math.ceil(220 * s)
            x: px - width / 2; y: Math.round(root.height * [0.642, 0.66, 0.65][index] - 150 * s)
            transform: Scale { origin.x: boat.width / 2; xScale: boat.dir }
            property bool met: false      // a caravan on the shore: they wave
            property int hail: 0          // -1 or 1 while they do
            Timer { running: boat.met; repeat: true; interval: 260; onTriggered: boat.hail = boat.hail > 0 ? -1 : 1; onRunningChanged: if (!running) boat.hail = 0 }
            readonly property var deps: [root.lifeC, s, hail]
            onDepsChanged: requestPaint()
            onPaint: { const ctx = getContext("2d"), o = root.landLook(); ctx.reset(); if (dir < 0) o.lightX = root.width - o.lightX; Lands.paintFelucca(ctx, width / 2, 150 * s, s, o, index, hail) }
            Connections { target: root; function onBeat(dt) { const w = root.width + 2 * boat.width; const at = fleet.at.slice(); at[boat.index] = (((boat.px + boat.dir * dt * (4 + 0.25 * root.wind) * boat.s + boat.width) % w + w) % w - boat.width) / root.width; fleet.at = at; const m = !root.calm && caravan.visible && caravan.walking && caravan.walked > boat.px - 30 && caravan.walked - caravan.len < boat.px + 30; if (m && !boat.met) root.tell("boat", boat.px, 2); boat.met = m } }
        }
    }
}
