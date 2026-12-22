import QtQuick
import "../lib/stars.js" as Stars

// Shooting stars: one every 25-90 s when it is fully night
Item {
    id: meteor
    anchors.fill: parent
    readonly property bool active: root.motion && root.nightness > 0.6 && root.cfg.animations.shooting_stars
    Rectangle {
        id: streak
        width: root.height * 0.13; height: 2; radius: 1
        opacity: 0
        transformOrigin: Item.Right
        gradient: Gradient {
            orientation: Gradient.Horizontal
            GradientStop { position: 0; color: "transparent" }
            GradientStop { position: 1; color: "#F5EDD8" }
        }
    }
    ParallelAnimation {
        id: fall
        property real tx: 0
        property real ty: 0
        NumberAnimation { target: streak; property: "x"; to: fall.tx; duration: 750; easing.type: Easing.InQuad }
        NumberAnimation { target: streak; property: "y"; to: fall.ty; duration: 750; easing.type: Easing.InQuad }
        SequentialAnimation {
            NumberAnimation { target: streak; property: "opacity"; to: 0.9; duration: 150 }
            NumberAnimation { target: streak; property: "opacity"; to: 0; duration: 600 }
        }
    }
    Timer {
        running: meteor.active
        repeat: true
        interval: 40000
        onTriggered: {
            // during a real meteor shower they come more often and fly away from its radiant
            const sh = Stars.shower(root.when())
            interval = (25000 + Math.random() * 65000) / (1 + 8 * (sh ? sh.rate : 0))
            if (root.cloud > 0.8) return
            streak.x = root.width * (0.2 + Math.random() * 0.55)
            streak.y = root.height * (0.05 + Math.random() * 0.3)
            const right = Math.random() < 0.5
            const a = (18 + Math.random() * 20) * Math.PI / 180
            let th = right ? a : Math.PI - a
            if (sh) {
                const [alt, az] = Stars.altAz(sh.ra, sh.dec, Stars.lst(root.when(), root.lon), root.lat)
                const t = Math.atan2(streak.y - root.starY(alt), streak.x - root.skyX(az))
                if (alt > 0 && Math.sin(t) > 0.2) th = t
            }
            streak.rotation = th * 180 / Math.PI
            const len = root.height * (0.18 + Math.random() * 0.12)
            fall.tx = streak.x + Math.cos(th) * len
            fall.ty = streak.y + Math.sin(th) * len
            fall.restart()
        }
    }
}
