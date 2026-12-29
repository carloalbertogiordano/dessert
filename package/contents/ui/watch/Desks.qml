import QtQuick
import QtQuick.Window
import org.kde.layershell as Shell
import org.kde.plasma.workspace.dbus as DBus

// Every virtual desktop with a background of its own, at the same time: Plasma has one window for them all, so each of the desktops one is not on gets a window with a picture, that KWin keeps there (desks.js).
// While the desktops slide nothing at all may be painted: a frame lasts 7 ms at 144 Hz, and whatever keeps the graphics chip busy is a jerk. So everything stops, and what slides in is ready beforehand.
// Each desktop has a world (root.pack): it stands still while one is elsewhere. When the slide is over, out of sight, the live scene poses for the picture of the desktop it leaves, takes up the world of the new one,
// and once it looks just like the picture there, that one goes. Pictures get old with the light: another scene, the double, poses for the new ones
Item {
    id: desks
    readonly property int now: windowsWatch.item?.desktop ?? 0
    readonly property int count: windowsWatch.item?.count ?? 1
    property int live: 0                           // the desktop the live scene is on
    property bool on: false                        // the script is there
    property bool held: false
    property var worlds: ({})                      // desktop -> root.pack()
    property var stills: ({})                      // desktop -> its window
    readonly property var stand: understudy.item
    // Whenever the first animation starts, Qt paints every window of Plasma again, also the pictures nobody sees, that would then be painted as they slide in: any widget with a bar that moves does it, once a second.
    // With one that never ends no other is the first; it paints nothing
    property real awake: 0
    NumberAnimation on awake { from: 0; to: 1; duration: 1000; loops: Animation.Infinite; running: desks.on }

    Component.onCompleted: { live = now; load() }
    onOnChanged: { console.warn("dessert: a background for each desktop", on); restart() }
    readonly property string plan: [count, root.cfg.scenery, root.width, root.height].join()
    onPlanChanged: restart()
    Component.onDestruction: clear()
    function clear() { for (const d in stills) stills[d].destroy(); stills = {} }
    function restart() { clear(); worlds = {}; tour.quit(); slide.stop(); held = false; live = now }

    // ---- from one desktop to another ----
    onNowChanged: { if (!on) { live = now; return } held = true; tour.quit(); slide.restart() }
    Timer { id: slide; interval: 1500; onTriggered: desks.leave() }
    function leave() {
        if (now === live) { drop(live); release.restart(); return }
        const old = live; root.hush(); worlds[old] = root.pack()
        if (stills[old]) arrive(); else { posing = true; shoot(root, old, () => { posing = false; if (!slide.running) desks.arrive() }) }
    }
    function arrive() { live = now; root.unpack(worlds[live]); settle.tries = 0; settle.restart() }
    Timer {      // a few frames after everything is there
        id: settle; property int tries: 0; interval: 60; repeat: true
        onTriggered: { if (slide.running) stop(); else if (++tries > 40 || tries > 5 && root.settled) { stop(); desks.drop(desks.live); release.restart() } }
    }
    function drop(d) { if (stills[d]) { stills[d].destroy(); delete stills[d] } }
    Timer { id: release; interval: 100; onTriggered: if (!slide.running) desks.held = false }

    // ---- the pictures ----
    // icons and widgets are in the window of Plasma, that comes when the slide is over: until then they are in the picture too
    readonly property Item things: { const all = root.wall?.parent?.children ?? []; for (let i = 0; i < all.length; i++) if (all[i] !== root.wall && all[i].visible && all[i].width >= root.width / 2 && all[i].height >= root.height / 2) return all[i]; return null }
    component Things: ShaderEffectSource { sourceItem: visible ? desks.things : null; x: desks.things?.x ?? 0; y: desks.things?.y ?? 0; z: 1000; width: desks.things?.width ?? 0; height: desks.things?.height ?? 0 }
    property bool posing: false                    // the live scene, under the picture of where one is now
    Things { visible: desks.posing && desks.things !== null }
    // a window is born with its picture, under the live one; KWin takes it to its desktop when it has been painted, and from then on nobody touches it
    function shoot(item, d, then) {
        const light = sky, s = Screen.devicePixelRatio, plan = desks.plan
        item.grabToImage(r => {
            if (plan === desks.plan && desks.on) {
                const before = stills[d]; stills[d] = picture.createObject(desks, { desk: d, shot: r, light: light }); if (before) before.destroy(2500)
            }
            else r.destroy()
            then()
        }, Qt.size(Math.round(root.width * s), Math.round(root.height * s)))
    }
    Component {
        id: picture
        Window {
            id: still
            property int desk
            property var shot
            property string light
            visible: true; color: "black"; flags: Qt.FramelessWindowHint | Qt.WindowTransparentForInput
            screen: Qt.application.screens.find(s => s.name === root.Screen.name) ?? null; x: root.Screen.virtualX; y: root.Screen.virtualY      // without a place Qt takes it for the first screen
            width: root.width; height: root.height + 4 * (desk + 1)      // this tells KWin which desktop it is for, and that it is not the live one
            Shell.Window.scope: "desktop"
            Shell.Window.layer: Shell.Window.LayerBackground
            Shell.Window.anchors: Shell.Window.AnchorTop | Shell.Window.AnchorLeft
            Shell.Window.exclusionZone: -1
            Shell.Window.keyboardInteractivity: Shell.Window.KeyboardInteractivityNone
            Component.onDestruction: shot?.destroy()
            Image { width: root.width; height: root.height; cache: false; Component.onCompleted: source = still.shot.url }
            Timer { interval: 250; running: true; onTriggered: { still.shot.destroy(); still.shot = null } }      // the image has its own copy
        }
    }

    // ---- the double goes round the desktops, one at a time, where there is no picture or the light has changed ----
    readonly property string sky: [Math.round(root.elev), Math.round(root.moonLight * 10), Math.round(root.cloud * 5), root.storm, root.rain, root.bloom, root.nightness > 0 ? Math.floor(root.now.getTime() / 600000) : 0].join()      // the stars go round
    Loader {
        id: understudy
        parent: root.parent; x: 2 * root.width; width: root.width; height: root.height; asynchronous: true
        visible: tour.posing
        active: desks.on
        onActiveChanged: if (active) setSource(root.me, { wall: root.wall, twin: root })
        Things { visible: understudy.visible && desks.things !== null }
    }
    Timer {
        interval: 700; repeat: true; running: desks.on && desks.stand !== null && !desks.held && !tour.posing
        onTriggered: {
            for (let i = 1; i < desks.count; i++) { const d = (desks.live + i) % desks.count; if (desks.stills[d]?.light !== desks.sky) { tour.go(d); return } }      // the nearest first
        }
    }
    Timer {
        id: tour; property int desk: -1; property int tries: 0; property bool posing: false; interval: 250; repeat: true
        function go(d) { posing = true; desk = d; tries = 0; desks.stand.desk = d; desks.stand.unpack(desks.worlds[d]); desks.worlds[d] = desks.stand.pack(); start() }
        function quit() { stop(); posing = false }
        onTriggered: {
            if (++tries < 4 || tries < 24 && !desks.stand.settled) return
            stop(); if (desk === desks.live) posing = false; else desks.shoot(understudy, desk, () => { tour.posing = tour.running })
        }
    }

    // ---- the script: a new KWin has forgotten it ----
    function ask(member, args, then) {
        DBus.SessionBus.asyncCall({ service: "org.kde.KWin", path: "/Scripting", iface: "org.kde.kwin.Scripting", member: member, arguments: args }, r => then(r.value), () => { desks.on = false })
    }
    function load() {
        ask("isScriptLoaded", ["dessert"], yes => {
            if (yes) { desks.on = true; return }
            desks.on = false
            ask("loadScript", [String(Qt.resolvedUrl("desks.js")).replace("file://", ""), "dessert"], () => ask("start", [], () => { desks.on = true }))
        })
    }
    Timer { interval: 20000; repeat: true; running: true; onTriggered: desks.load() }
}
