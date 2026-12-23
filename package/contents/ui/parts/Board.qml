import QtQuick
import "../lib/caravans.js" as Tales

// The props of a scene, behind or in front of the actors: only as wide as they need, and only while there are any
Canvas {
    property string plane: ""                      // "back", "front", or "" for both
    property bool idle: false
    property real last: 0
    // a pool alone hardly changes: often only while somebody is reflected in it
    function stir() { if (visible && show.ev.id === "halt" && !Tales.atPool(show.acts) && Math.abs(show.t - last) < 0.6) return
        last = show.t; visible = !idle && width > 0 && Tales.onStage(show.acts, plane); if (visible) requestPaint() }
    visible: false
    x: show.board.x; y: show.board.y; width: show.board.width; height: show.board.height
    onPaint: {
        const ctx = getContext("2d"); ctx.reset(); const A = show.acts; if (!A) return
        const e = show.ev.id, o = show.look(show.at, y, show.plane)
        o.k = show.k; o.left = show.at / show.k; o.wind += 45 * show.storm
        if (show.r > 0) o.ground = X => show.levelled(X + show.at, show.spot, show.flat, show.r, show.plane) - y
        if (e === "cave_of_wonders") o.y0 = (show.flat - y) / show.k - 366
        const storm = A.storm; A.storm = 0      // drawn by the scene itself, over everything
        ctx.save(); ctx.translate(show.at - x, 0); Tales.paintScene(ctx, width, height, A, o, show.sky(), plane); ctx.restore()
        A.storm = storm
        if (e === "flying_carpet" && moonItem.visible && A[1].behind) {      // gone behind the moon
            ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(moonItem.x + moonItem.width / 2 - x, moonItem.y + moonItem.height / 2 - y, moonItem.r, 0, 6.2832); ctx.fill()
        }
    }
}
