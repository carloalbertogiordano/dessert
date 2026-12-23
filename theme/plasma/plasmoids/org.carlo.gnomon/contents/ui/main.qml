/*
    Meridiana: in the panel, the sun or the moon of the moment.
    On hover, a horizontal sundial for the location with the real shadow.
*/
import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.components as PlasmaComponents
import org.kde.kirigami as Kirigami
import org.kde.plasma.plasma5support as P5
import "sky.js" as Sky

PlasmoidItem {
    id: root
    readonly property bool italian: Qt.locale().name.startsWith("it")
    property real lat: 41.9     // until "dessert locate" has found the real position
    property real lon: 12.5
    P5.DataSource {
        id: sh
        engine: "executable"
        onNewData: (source, data) => {
            disconnectSource(source)
            const p = data.stdout.trim().split(" ").map(Number)
            if (p.length === 2 && p.every(isFinite)) { root.lat = p[0]; root.lon = p[1] }
        }
    }
    Timer { interval: 600000; running: true; repeat: true; triggeredOnStart: true; onTriggered: sh.connectSource('cat "${XDG_CACHE_HOME:-$HOME/.cache}/dessert-location"') }
    readonly property var colors: ({ plate: "#2C1810", rim: "#B8753A", line: "#C8A87A", ink: "#E8D5B7", gold: "#E3B25A", shadow: "#120A06" })

    property date now: new Date()
    Timer { interval: 30000; running: true; repeat: true; triggeredOnStart: true; onTriggered: root.now = new Date() }

    readonly property real elev: Sky.sun(now, lat, lon).elevation
    readonly property var moon: Sky.moon(now)
    readonly property var day: bounds(now)

    // apparent solar time in hours: mean local time + equation of time
    readonly property real solar: {
        const n = (now - new Date(now.getFullYear(), 0, 0)) / 86400000
        const B = 2 * Math.PI * (n - 81) / 364
        const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)
        const utc = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600
        return ((utc + lon / 15 + eot / 60) % 24 + 24) % 24
    }
    function bounds(d) {
        const t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
        let rise = null, set = null, prev = Sky.sun(new Date(t0), lat, lon).elevation
        for (let m = 2; m <= 1440; m += 2) {
            const e = Sky.sun(new Date(t0 + m * 60000), lat, lon).elevation
            if (prev < -0.83 && e >= -0.83) rise = new Date(t0 + m * 60000)
            if (prev >= -0.83 && e < -0.83) set = new Date(t0 + m * 60000)
            prev = e
        }
        return { rise: rise, set: set }
    }
    function hm(d) { return d ? Qt.formatTime(d, "hh:mm") : "--:--" }
    // angle of an hour line on a horizontal dial, radians from the noon line (west = negative)
    function hourAngle(h) {
        const H = (h - 12) * 15 * Math.PI / 180
        return Math.atan2(Math.sin(lat * Math.PI / 180) * Math.sin(H), Math.cos(H))
    }

    preferredRepresentation: compactRepresentation
    toolTipMainText: ""
    toolTipItem: dialView
    fullRepresentation: Item {
        Layout.preferredWidth: Kirigami.Units.gridUnit * 18
        Layout.preferredHeight: Kirigami.Units.gridUnit * 15
        Loader { anchors.centerIn: parent; sourceComponent: dialComponent }
    }

    compactRepresentation: MouseArea {
        id: compact
        Layout.minimumWidth: height
        Layout.preferredWidth: height
        hoverEnabled: true
        onClicked: root.expanded = !root.expanded
        Canvas {
            id: glyph
            anchors.centerIn: parent
            width: Math.min(parent.width, parent.height) * 0.62; height: width
            readonly property real e: root.elev
            readonly property real illum: root.moon.illumination
            onEChanged: requestPaint()
            onIllumChanged: requestPaint()
            onPaint: {
                const ctx = getContext("2d"); ctx.reset()
                const c = width / 2, r = width * 0.3
                if (e > -0.83) {
                    // sun: disc and eight short rays, rays shorten near the horizon
                    ctx.fillStyle = root.colors.gold; ctx.strokeStyle = root.colors.gold
                    ctx.lineWidth = Math.max(1, width / 14); ctx.lineCap = "round"
                    ctx.beginPath(); ctx.arc(c, c, r, 0, 2 * Math.PI); ctx.fill()
                    const ray = Math.max(0.25, Math.min(1, e / 15)) * (c - r - 1.5)
                    ctx.beginPath()
                    for (let i = 0; i < 8; i++) {
                        const a = i * Math.PI / 4
                        ctx.moveTo(c + Math.cos(a) * (r + 2), c + Math.sin(a) * (r + 2))
                        ctx.lineTo(c + Math.cos(a) * (r + 2 + ray), c + Math.sin(a) * (r + 2 + ray))
                    }
                    ctx.stroke()
                } else {
                    // moon with its real phase
                    const R = c * 0.82, side = root.moon.waxing ? 1 : -1, k = 1 - 2 * illum
                    ctx.fillStyle = Qt.rgba(232 / 255, 213 / 255, 183 / 255, 0.18)
                    ctx.beginPath(); ctx.arc(c, c, R, 0, 2 * Math.PI); ctx.fill()
                    ctx.fillStyle = root.colors.ink
                    ctx.beginPath()
                    for (let a = -90; a <= 90; a += 6) {
                        const t = a * Math.PI / 180
                        ctx.lineTo(c + side * R * Math.cos(t), c + R * Math.sin(t))
                    }
                    for (let a = 90; a >= -90; a -= 6) {
                        const t = a * Math.PI / 180
                        ctx.lineTo(c + side * k * R * Math.cos(t), c + R * Math.sin(t))
                    }
                    ctx.closePath(); ctx.fill()
                }
            }
        }
    }

    property Item dialView: Loader { sourceComponent: dialComponent }

    Component {
        id: dialComponent
        ColumnLayout {
            spacing: Kirigami.Units.smallSpacing
            Canvas {
                id: dial
                Layout.preferredWidth: Kirigami.Units.gridUnit * 16
                Layout.preferredHeight: Kirigami.Units.gridUnit * 10
                readonly property real t: root.solar
                onTChanged: requestPaint()
                onPaint: {
                    const ctx = getContext("2d"); ctx.reset()
                    const P = root.colors, W = width, H = height
                    const cx = W / 2, cy = H * 0.9, R = Math.min(W * 0.46, H * 0.84)
                    // plate: a half disc of dark stone with a copper rim
                    ctx.fillStyle = P.plate
                    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 2 * Math.PI); ctx.closePath(); ctx.fill()
                    ctx.strokeStyle = P.rim; ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 2 * Math.PI); ctx.stroke()
                    ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, Math.PI, 2 * Math.PI); ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1
                    // shadow of the style, under the hour lines' numerals
                    if (root.elev > -0.83) {
                        const a = root.hourAngle(t)
                        const dx = Math.sin(a), dy = -Math.cos(a)
                        const g = ctx.createLinearGradient(cx, cy, cx + dx * R * 0.78, cy + dy * R * 0.78)
                        g.addColorStop(0, "rgba(18,10,6,0.95)"); g.addColorStop(1, "rgba(18,10,6,0.15)")
                        ctx.fillStyle = g
                        const nx = -dy * 4, ny = dx * 4
                        ctx.beginPath()
                        ctx.moveTo(cx + nx, cy + ny); ctx.lineTo(cx + dx * R * 0.78, cy + dy * R * 0.78); ctx.lineTo(cx - nx, cy - ny)
                        ctx.closePath(); ctx.fill()
                    }
                    // hour lines VI..VI with half hours
                    const roman = ["VI", "VII", "VIII", "IX", "X", "XI", "XII", "I", "II", "III", "IV", "V", "VI"]
                    ctx.strokeStyle = P.line; ctx.fillStyle = P.ink
                    ctx.font = "600 " + Math.round(R * 0.1) + "px 'Crimson'"
                    ctx.textAlign = "center"; ctx.textBaseline = "middle"
                    for (let h = 6; h <= 18; h += 0.5) {
                        const a = root.hourAngle(h), dx = Math.sin(a), dy = -Math.cos(a)
                        const whole = h % 1 === 0
                        ctx.globalAlpha = whole ? 0.75 : 0.35; ctx.lineWidth = whole ? 1.2 : 0.8
                        ctx.beginPath()
                        ctx.moveTo(cx + dx * R * (whole ? 0.62 : 0.7), cy + dy * R * (whole ? 0.62 : 0.7))
                        ctx.lineTo(cx + dx * R * 0.8, cy + dy * R * 0.8); ctx.stroke()
                        if (whole) { ctx.globalAlpha = 0.9; ctx.fillText(roman[h - 6], cx + dx * R * 0.9, cy + dy * R * 0.9) }
                    }
                    ctx.globalAlpha = 1
                    // gnomon seen from above: a thin copper blade along the noon line
                    ctx.fillStyle = P.rim
                    ctx.beginPath(); ctx.moveTo(cx - 3, cy); ctx.lineTo(cx, cy - R * 0.55); ctx.lineTo(cx + 3, cy); ctx.closePath(); ctx.fill()
                    if (root.elev <= -0.83) {
                        ctx.fillStyle = P.line; ctx.globalAlpha = 0.8
                        ctx.font = "italic " + Math.round(R * 0.1) + "px 'Crimson'"
                        ctx.fillText(root.italian ? "notte" : "night", cx, cy - R * 0.32)
                    }
                }
            }
            PlasmaComponents.Label {
                Layout.alignment: Qt.AlignHCenter
                font.pixelSize: Kirigami.Units.gridUnit * 1.4
                font.family: "Crimson"
                text: Qt.formatTime(root.now, "hh:mm")
            }
            PlasmaComponents.Label {
                Layout.alignment: Qt.AlignHCenter
                opacity: 0.8
                text: root.elev > -0.83
                    ? (root.italian ? "ora solare " : "solar time ") + Math.floor(root.solar) + ":" + String(Math.floor(root.solar % 1 * 60)).padStart(2, "0")
                    : (root.italian ? "luna al " : "moon ") + Math.round(root.moon.illumination * 100) + "%, " + (root.italian ? (root.moon.waxing ? "crescente" : "calante") : (root.moon.waxing ? "waxing" : "waning"))
            }
            PlasmaComponents.Label {
                Layout.alignment: Qt.AlignHCenter
                Layout.bottomMargin: Kirigami.Units.smallSpacing
                opacity: 0.7
                text: (root.italian ? "alba " : "sunrise ") + root.hm(root.day.rise) + (root.italian ? "  ·  tramonto " : "  ·  sunset ") + root.hm(root.day.set)
            }
        }
    }
}
