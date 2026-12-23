import QtQuick
import "../lib/stars.js" as Stars

// Shooting stars: one every 8-30 s on a clear night, fewer through the clouds
Item {
    id: meteor
    anchors.fill: parent
    readonly property bool active: root.motion && root.nightness > 0.6 && root.cfg.animations.shooting_stars
    property int seen: 0                           // goes up by one whenever one falls...
    property real at: 0                            // ...here, in px from the left
    Rectangle {
        id: streak
        property real big: 1
        width: root.height * 0.13 * big; height: 2 * big * root.height / 1440; radius: height / 2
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
    function launch() {
        // during a real meteor shower they fly away from its radiant
        const sh = Stars.shower(root.when())
        streak.big = Math.random() < 0.15 ? 1.9 : 0.8 + 0.5 * Math.random()
        streak.x = root.width * (0.12 + Math.random() * 0.7) - streak.width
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
        const len = root.height * (0.18 + Math.random() * 0.12) * streak.big
        fall.tx = streak.x + Math.cos(th) * len
        fall.ty = streak.y + Math.sin(th) * len
        at = (streak.x + fall.tx) / 2 + streak.width; seen++
        fall.restart()
    }
    Timer {
        running: meteor.active
        repeat: true
        interval: 12000
        onTriggered: {
            const sh = Stars.shower(root.when())
            interval = (8000 + Math.random() * 22000) * (1 + 2 * root.cloud) / (1 + 4 * (sh ? sh.rate : 0))
            if (root.cloud <= 0.8) meteor.launch()
        }
    }
}
