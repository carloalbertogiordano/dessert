import QtQuick
import "../lib/dunes.js" as Dunes
import "../lib/lands.js" as Lands

// Flat map of the faces of some chains, from "share" of the height down: what the living skin of the dunes (living.frag) reads. It changes only when the dunes move
Baked {
    property int from: 0
    property int to: 0
    y: Math.round(root.height * share); width: root.width; height: root.height - y
    property real share: 0
    property bool wet: false                       // the dunes beside a river
    readonly property var field: wet ? root.wetField : root.dryField
    key: field
    paint: ctx => { ctx.translate(0, -y); Dunes.paintDunes(ctx, root.width, root.height, field, { map: true }, from, to, i => { if (wet && i === 1) ctx.clearRect(0, Lands.banks(root.height)[0], root.width, root.height) }) }      // water is not sand
    readonly property var ridge: field.layers.length > 4 ? field.layers[4] : null
    y0: y / Math.max(1, root.height)
    span: height / Math.max(1, root.height)
    crest: ridge ? Qt.vector3d(ridge.summit[0] / root.width, ridge.summit[1] / root.height, ridge.leftY / root.height) : Qt.vector3d(1, 1, 1)
}
