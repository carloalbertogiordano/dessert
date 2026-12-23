import QtQuick
import "../lib/dunes.js" as Dunes

// Flat map of the faces of some chains, from "share" of the height down: what the living skin of the dunes (living.frag) reads. It changes only when the dunes move
Baked {
    property int from: 0
    property int to: 0
    y: Math.round(root.height * share); width: root.width; height: root.height - y
    property real share: 0
    key: root.field
    paint: ctx => { ctx.translate(0, -y); Dunes.paintDunes(ctx, root.width, root.height, root.field, { map: true }, from, to) }
    readonly property var ridge: root.field.layers.length > 4 ? root.field.layers[4] : null
    y0: y / Math.max(1, root.height)
    span: height / Math.max(1, root.height)
    crest: ridge ? Qt.vector3d(ridge.summit[0] / root.width, ridge.summit[1] / root.height, ridge.leftY / root.height) : Qt.vector3d(1, 1, 1)
}
