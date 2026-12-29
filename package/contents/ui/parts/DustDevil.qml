import QtQuick

// A far dust devil now and then: warm hours, light wind; one every 10-30 minutes, 40-120 s long
Canvas {
    id: devil
    readonly property real s: root.height / 1080
    readonly property bool ok: root.cfg.animations.dust_devil && !root.calm && root.motion && root.wind < 20 && root.elev > 8 && root.localHour > 11 && root.localHour < 16
    property real colH: root.height * 0.08
    property real life: 60
    property real drift: 0
    property real x0: 0
    width: 60 * s; height: colH * 1.3
    y: root.field.layers.length > 1 ? root.field.layers[1].crestAt(x + width / 2) + root.height * 0.004 - height : 0
    opacity: 0
    visible: devilRun.running
    transform: Rotation { id: devilSway; origin.x: devil.width / 2; origin.y: devil.height; angle: 0 }
    onPaint: {
        const ctx = getContext("2d"); ctx.reset()
        const c = root.sandC, cx = width / 2 - root.windDir * colH * 0.09
        for (let k = 0; k < 14; k++) {
            const u = k / 13, yy = height - colH * u, w = s * (5 + 16 * Math.pow(u, 1.4)), xx = cx + root.windDir * colH * 0.18 * u
            const g = ctx.createRadialGradient(xx, yy, 0, xx, yy, w)
            g.addColorStop(0, "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (0.16 * (1 - 0.6 * u)) + ")")
            g.addColorStop(1, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0)")
            ctx.fillStyle = g; ctx.fillRect(xx - w, yy - w, 2 * w, 2 * w)
        }
    }
    function leave() { devilRun.stop(); opacity = 0 }
    ParallelAnimation {
        id: devilRun
        NumberAnimation { target: devil; property: "x"; from: devil.x0; to: devil.x0 + devil.drift; duration: devil.life * 1000 }
        SequentialAnimation {
            NumberAnimation { target: devil; property: "opacity"; to: 1; duration: 5000 }
            PauseAnimation { duration: devil.life * 1000 - 10000 }
            NumberAnimation { target: devil; property: "opacity"; to: 0; duration: 5000 }
        }
        SequentialAnimation {
            loops: Math.ceil(devil.life / 1.4)
            NumberAnimation { target: devilSway; property: "angle"; to: 4; duration: 700; easing.type: Easing.InOutSine }
            NumberAnimation { target: devilSway; property: "angle"; to: -4; duration: 700; easing.type: Easing.InOutSine }
        }
    }
    Timer {
        running: devil.ok && !devilRun.running
        interval: 600000 + Math.random() * 1200000
        onTriggered: {
            devil.life = 40 + Math.random() * 80
            devil.colH = root.height * (0.06 + Math.random() * 0.05)
            devil.x0 = devil.x = root.width * (0.15 + Math.random() * 0.7)
            devil.drift = root.windDir * (2 + root.wind * 0.4) * devil.s * devil.life
            devil.requestPaint()
            devilRun.restart()
            root.tell("devil", devil.x0, 15)
            interval = 600000 + Math.random() * 1200000
        }
    }
}
