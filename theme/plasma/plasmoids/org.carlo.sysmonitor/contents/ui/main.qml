import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.ksysguard.sensors as Sensors

PlasmoidItem {
    id: root

    // Meatloaf Dark palette
    readonly property color cBg: "#1A0E08"
    readonly property color cCard: "#2C1810"
    readonly property color cLine: "#3D2314"
    readonly property color cTrack: "#3D2314"
    readonly property color cGold: "#B8753A"
    readonly property color cSand: "#C8A87A"
    readonly property color cCream: "#E8D5B7"
    readonly property color cTitle: "#F5EDD8"
    readonly property color cRose: "#A67F8E"
    readonly property color cRed: "#E07A73"
    readonly property string mono: "JetBrainsMono Nerd Font Mono"
    readonly property string serif: "Crimson"
    readonly property int historyLen: 60
    readonly property bool italian: Qt.locale().name.startsWith("it")

    Plasmoid.backgroundHints: PlasmaCore.Types.NoBackground
    preferredRepresentation: fullRepresentation

    // Colour of the CPU temperature, in °C
    function tempColor(t) {
        if (t < 70) return cCream
        if (t < 85) return cGold
        return cRed
    }

    function rate(bytes) {
        const u = ["B/s", "KiB/s", "MiB/s", "GiB/s"]
        let i = 0
        while (bytes >= 1024 && i < u.length - 1) { bytes /= 1024; i++ }
        return (i === 0 ? Math.round(bytes) : bytes.toFixed(1)) + " " + u[i]
    }

    function gib(bytes) { return (bytes / 1073741824).toFixed(1) }

    Sensors.Sensor { id: cpu; sensorId: "cpu/all/usage"; updateRateLimit: 1000 }
    Sensors.Sensor { id: freq; sensorId: "cpu/all/averageFrequency"; updateRateLimit: 2000 }
    Sensors.Sensor { id: temp; sensorId: "cpu/all/maximumTemperature"; updateRateLimit: 2000 }
    Sensors.Sensor { id: memPct; sensorId: "memory/physical/usedPercent"; updateRateLimit: 2000 }
    Sensors.Sensor { id: memUsed; sensorId: "memory/physical/used"; updateRateLimit: 2000 }
    Sensors.Sensor { id: memTotal; sensorId: "memory/physical/total" }
    Sensors.Sensor { id: down; sensorId: "network/all/download"; updateRateLimit: 1000 }
    Sensors.Sensor { id: up; sensorId: "network/all/upload"; updateRateLimit: 1000 }

    property var cpuHist: []
    property var downHist: []
    property var upHist: []

    function push(arr, v) {
        const a = arr.slice(-(historyLen - 1))
        a.push(Number(v) || 0)
        return a
    }

    Timer {
        interval: 1000; running: true; repeat: true
        onTriggered: {
            root.cpuHist = root.push(root.cpuHist, cpu.value)
            root.downHist = root.push(root.downHist, down.value)
            root.upHist = root.push(root.upHist, up.value)
        }
    }

    component Spark: Canvas {
        property var series: []
        property var series2: []
        property color stroke: root.cGold
        property color stroke2: root.cRose
        property real fixedMax: 0
        onSeriesChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d")
            ctx.reset()
            const all = series.concat(series2)
            const max = fixedMax > 0 ? fixedMax : Math.max(1, ...all)
            const draw = (s, col, fill) => {
                if (s.length < 2) return
                const step = width / (root.historyLen - 1)
                const x0 = width - (s.length - 1) * step
                ctx.beginPath()
                s.forEach((v, i) => {
                    const x = x0 + i * step
                    const y = height - 1 - (v / max) * (height - 2)
                    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
                })
                ctx.strokeStyle = col
                ctx.lineWidth = 1.6
                ctx.stroke()
                if (fill) {
                    ctx.lineTo(width, height); ctx.lineTo(x0, height); ctx.closePath()
                    ctx.fillStyle = Qt.rgba(col.r, col.g, col.b, 0.18)
                    ctx.fill()
                }
            }
            draw(series, stroke, true)
            draw(series2, stroke2, false)
        }
    }

    component Bar: Rectangle {
        property real fraction: 0
        property color fill: root.cGold
        height: 6; radius: 3; color: root.cTrack
        Rectangle {
            width: parent.width * Math.max(0, Math.min(1, parent.fraction))
            height: parent.height; radius: 3; color: parent.fill
            Behavior on width { NumberAnimation { duration: 400 } }
        }
    }

    component Label: Text {
        color: root.cSand
        font.family: root.mono
        font.pixelSize: 11
    }

    fullRepresentation: Rectangle {
        Layout.preferredWidth: 300
        Layout.preferredHeight: col.implicitHeight + 32
        Layout.minimumWidth: 240
        color: Qt.rgba(0.102, 0.055, 0.031, 0.88)
        border.color: root.cLine
        border.width: 1
        radius: 14

        ColumnLayout {
            id: col
            anchors.fill: parent
            anchors.margins: 16
            spacing: 12

            // Header
            RowLayout {
                Layout.fillWidth: true
                Text {
                    text: root.italian ? "Sistema" : "System"
                    color: root.cTitle
                    font.family: root.serif
                    font.pixelSize: 22
                }
                Item { Layout.fillWidth: true }
                Label { text: ((freq.value || 0) / 1000).toFixed(2) + " GHz" }
            }

            Rectangle { Layout.fillWidth: true; height: 1; color: root.cLine }

            // CPU
            RowLayout {
                Layout.fillWidth: true
                spacing: 10
                ColumnLayout {
                    spacing: 0
                    Label { text: "CPU" }
                    Text {
                        text: Math.round(cpu.value || 0) + "%"
                        color: root.cCream
                        font.family: root.mono
                        font.pixelSize: 30
                        font.weight: Font.DemiBold
                    }
                }
                Spark {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 42
                    series: root.cpuHist
                    fixedMax: 100
                }
            }

            // Temperature as cooking stage
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 5
                RowLayout {
                    Layout.fillWidth: true
                    Label { text: root.italian ? "Temperatura" : "Temperature" }
                    Item { Layout.fillWidth: true }
                    Label { text: Math.round(temp.value || 0) + " °C"; color: root.tempColor(temp.value || 0) }
                }
                // four-stage scale with a marker
                Item {
                    Layout.fillWidth: true
                    height: 10
                    Row {
                        anchors.verticalCenter: parent.verticalCenter
                        width: parent.width; height: 4
                        Repeater {
                            model: [[70, root.cSand], [15, root.cGold], [15, root.cRed]]
                            Rectangle { width: parent.width * modelData[0] / 100; height: 4; color: modelData[1]; opacity: 0.9 }
                        }
                    }
                    Rectangle {
                        width: 4; height: 10; radius: 2; color: root.cTitle
                        x: Math.max(0, Math.min(parent.width - width, parent.width * (temp.value || 0) / 100 - 2))
                        Behavior on x { NumberAnimation { duration: 600 } }
                    }
                }
            }

            Rectangle { Layout.fillWidth: true; height: 1; color: root.cLine }

            // RAM
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 5
                RowLayout {
                    Layout.fillWidth: true
                    Label { text: "RAM" }
                    Item { Layout.fillWidth: true }
                    Label {
                        text: root.gib(memUsed.value || 0) + " / " + root.gib(memTotal.value || 0) + " GiB"
                        color: root.cCream
                    }
                }
                Bar { Layout.fillWidth: true; fraction: (memPct.value || 0) / 100 }
            }

            Rectangle { Layout.fillWidth: true; height: 1; color: root.cLine }

            // Network
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 5
                RowLayout {
                    Layout.fillWidth: true
                    Label { text: root.italian ? "Rete" : "Network" }
                    Item { Layout.fillWidth: true }
                    Label { text: "↓ " + root.rate(down.value || 0); color: root.cGold }
                    Label { text: "  ↑ " + root.rate(up.value || 0); color: root.cRose }
                }
                Spark {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 36
                    series: root.downHist
                    series2: root.upHist
                }
            }
        }
    }
}
