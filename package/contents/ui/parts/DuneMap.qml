import QtQuick
import "../lib/dunes.js" as Dunes

// the living skin of the dunes: cloud shadows, creeping ripples, sand slides (living.frag), read from a flat map of the faces
ShaderEffectSource {
    property int from: 0
    property int to: 0
    width: root.width; height: root.height; visible: false; hideSource: true
    sourceItem: Canvas {
        parent: root; width: root.width; height: root.height
        readonly property var field: root.field
        onFieldChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); Dunes.paintDunes(ctx, width, height, root.field, { map: true }, from, to) }
    }
}
