import QtQuick
import "../lib/caravans.js" as Tales

// Something that stays where it is for a day, or for a night: painted once a minute at most
Canvas {
    property var props: []                         // what to paint, in scene units from the middle of the canvas
    property real spot: 0
    property int plane: 1
    readonly property real k: root.lifeK * root.sizeOn(plane)
    property real flat: root.field.layers.length > 0 ? show.level(spot, 0, plane) : 0
    width: Math.ceil(1500 * k); height: Math.ceil(520 * k)
    x: Math.round(spot - width / 2); y: Math.round(flat - 390 * k)
    readonly property var deps: [props, spot, flat, k, root.lifeC]
    onDepsChanged: requestPaint()
    onPaint: {
        const ctx = getContext("2d"); ctx.reset(); if (!props.length || !root.field.layers.length) return
        const o = show.look(x, y, plane)
        Tales.paintScene(ctx, width, height, props.map(p => Object.assign({ x: width / 2 / k }, p)), o, show.sky())
    }
}
