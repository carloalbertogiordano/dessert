// Every figure on one sheet, large, and at the size it has on a 1440p screen.  with the Qt 6 tool: qml6 tools/model-sheet.qml   writes model-sheet.png in the current folder
import QtQuick
import "../package/contents/ui/lib/caravans.js" as T
Window { width: 100; height: 100; visible: true
    Canvas { width: 2000; height: 2240; renderStrategy: Canvas.Immediate
        onPaint: {
            const ctx = getContext("2d"), G = T.groups(), unit = q => G.find(g => g.id === q[0]).units[q[1]]
            ctx.fillStyle = "#c98f55"; ctx.fillRect(0, 0, width, height)
            const o = { dark: [48, 28, 22], rim: [255, 214, 150], rimK: 0.7, lightX: 4000, dim: 0.12, glow: 0.25, wind: 12, t: 1.3, dir: 1, walked: 900 }
            const rows = [[["merchants", 0], ["merchants", 1], ["merchants", 2], ["merchants", 4], ["nomads", 2], ["salt", 1]], [["nomads", 5], ["royal_procession", 2], ["manuscripts", 1], ["lanterns", 1], ["army", 15], ["camel_herd", 0]],
                [["horsemen", 0], ["horsemen", 1], ["falconer", 2], ["pilgrims", 5], ["water_carriers", 1], ["oryx", 0], ["oryx", 3]], [["nomads", 0], ["nomads", 7], ["nomads", 8], ["gazelles", 0], ["fennecs", 0], ["ostriches", 0], ["ostriches", 1], ["army", 2], ["pilgrims", 1], ["water_carriers", 3]],
                [["elephants", 1], ["elephants", 4], ["chariots", 1], ["wedding", 1], ["wedding", 3], ["shepherd", 0]]]
            rows.forEach((r, j) => { const y = (j + 1) * 420
                ctx.fillStyle = "#a86f42"; ctx.fillRect(0, y, width, 5)
                r.forEach((q, i) => T.paintUnit(ctx, (i + 0.45) * width / r.length, Object.assign({}, o, { k: 1.65, ground: () => y }), unit(q), 0.2)) })
            ctx.fillStyle = "#a86f42"; ctx.fillRect(0, 2190, width, 3); let x = 40
            for (const r of rows) for (const q of r) { T.paintUnit(ctx, x, Object.assign({}, o, { k: 0.52, ground: () => 2190 }), unit(q), 0.2); x += 57 }
        }
        onPainted: grabToImage(r => { r.saveToFile("model-sheet.png"); Qt.quit() })
    }
}
