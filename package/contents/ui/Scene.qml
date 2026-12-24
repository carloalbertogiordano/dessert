/*
    The scene: settings, place, weather, light and the one clock live here; what is seen lives in parts/, painted by lib/.
    The parts use this file's names directly (root, show, caravan, oasis, moonItem...), so they only work inside it.
*/
import QtQuick
import "parts"
import "lib/sky.js" as Sky
import "lib/dunes.js" as Dunes
import "lib/life.js" as Life
import "lib/caravans.js" as Tales
import "lib/config.js" as Conf

Item {
    id: root
    Component.onCompleted: console.warn("dessert: scene loaded, life", root.lifeK, "caravan", caravan.n, "sand", root.sandM.toFixed(2))
    property var wall
    readonly property bool motion: (motionWatch.item?.wanted ?? true) && !asleep && (!frozen || asked)
    // ---- rest: still while a maximised window covers this screen, half the frames on battery ----
    property bool resting: false
    property bool asked: false                     // "dessert show": it is played even under a window, to its end
    readonly property bool asleep: resting && !asked
    Timer { interval: 2000; repeat: true; running: root.asked; onTriggered: root.asked = root.taken }
    readonly property bool covered: cfg.rest.when_covered && !!(windowsWatch.item && windowsWatch.item.covered)
    readonly property bool unplugged: !!(powerWatch.item && powerWatch.item.unplugged)      // never call a property "on...": QML takes it for a signal handler
    readonly property string battery: unplugged ? cfg.rest.on_battery : "full"
    readonly property bool calm: battery === "saver" || battery === "still"      // no scenes, no animals: only what costs little
    property bool frozen: false                                                // "still", once whoever is crossing has gone
    onBatteryChanged: { frozen = false; console.warn("dessert: power", battery) }
    Timer { interval: 2000; repeat: true; running: root.battery === "still" && !root.frozen; onTriggered: root.frozen = !root.taken }
    Loader { id: windowsWatch; anchors.fill: parent; source: "watch/Windows.qml" }      // where a module is missing the scene just never rests
    Binding { target: windowsWatch.item; property: "through"; value: root.cfg.rest.see_through; when: windowsWatch.item?.through !== undefined }
    Loader { id: powerWatch; source: "watch/Power.qml" }
    Loader { id: motionWatch; source: "watch/Motion.qml" }
    onCoveredChanged: if (covered) nap.restart(); else { nap.stop(); resting = false }
    onAsleepChanged: console.warn("dessert:", asleep ? "asleep" : "awake", width + "x" + height)
    Timer { id: nap; interval: 2000; onTriggered: root.resting = root.covered }

    // ---- settings: ~/.config/dessert/config.yaml (lib/config.js) ----
    property var cfg: Conf.defaults()
    property string cfgText: ""
    Loader { id: files; source: "watch/Files.qml" }      // without it: the defaults, and the position in the wallpaper's own settings
    Connections {
        target: files.item
        function onRead(config, position, sky) {
            const r = Conf.parse(config), text = JSON.stringify(r.cfg); for (const n of r.notes) if (text !== root.cfgText) console.warn("dessert: config.yaml,", n)
            root.found = Conf.coords(position); if (text !== root.cfgText) { root.cfgText = text; root.cfg = r.cfg }
            // the last known sky, while the weather service has not answered (or cannot, on the lock screen): ms lat lon utc cloud wind from rain
            const s = sky.split(" ").map(Number)
            if (root.weatherKnown || root.weatherOverride !== "" || s.length !== 8 || s.some(isNaN) || Date.now() - s[0] > 3 * 3600000) return
            if (root.place !== "auto" && !Conf.coords(root.place) && !root.town) root.town = [s[1], s[2]]
            if (Math.abs(root.lat - s[1]) + Math.abs(root.lon - s[2]) < 0.1) { root.utcOffset = s[3]; root.applyWeather(s[4], s[5], s[6], s[7] > 0) }
        }
    }

    // ---- the place: written in the settings, found by "dessert locate", or a town looked up by name ----
    property var found: null
    property var town: null
    property bool lost: false                      // the town has been asked for, and nobody has answered yet
    onLostChanged: if (!lost) move.restart()
    readonly property string place: cfg.place
    readonly property var spotOnEarth: Conf.coords(place) || (place !== "auto" && town) || found || [wall.configuration.Latitude ?? 41.9, wall.configuration.Longitude ?? 12.5]
    readonly property real lat: spotOnEarth[0]
    readonly property real lon: spotOnEarth[1]
    onPlaceChanged: { town = null; findTown() }
    function findTown() {
        lost = place !== "auto" && place !== "" && !Conf.coords(place); if (!lost) return
        const xhr = new XMLHttpRequest(), name = place
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || name !== root.place || xhr.status !== 200) return
            try { const r = JSON.parse(xhr.responseText).results[0]; root.town = [r.latitude, r.longitude]; console.warn("dessert: place", r.name, r.country, r.timezone) }
            catch (e) { console.warn("dessert: no such place:", name) }
            root.lost = false
        }
        xhr.open("GET", "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(name)); xhr.send()
    }
    // local time there: seconds east of UTC, from the weather service (it knows summer time); until then this computer's
    property real utcOffset: -new Date().getTimezoneOffset() * 60
    function there(d) { return new Date(d.getTime() + utcOffset * 1000) }      // read it with getUTC...()
    readonly property real simHour: wall.configuration.SimulatedHour ?? -1
    // "cloud%,wind km/h,wind from deg,rain 0/1" forces the weather for previews; empty = live
    readonly property string weatherOverride: wall.configuration.WeatherOverride ?? ""

    // ---- live weather (Open-Meteo, no key; only the configured coordinates are sent) ----
    property real cloud: 0        // 0..1
    property real wind: 0         // km/h
    property real windFrom: 270   // degrees
    property bool rain: false
    // screen drift of the wind: looking south east is on the left, looking north on the right
    readonly property real windVx: {
        const h = Math.sin(Sky.bearing(windFrom + 180, facing) * Math.PI / 180)
        return (h < 0 ? -1 : 1) * Math.max(Math.abs(h), 0.35) * wind
    }
    function applyWeather(c, w, d, r) { cloud = clamp(c / 100, 0, 1); wind = w; windFrom = d; rain = r }
    function fetchWeather() {
        if (weatherOverride !== "") {
            const v = weatherOverride.split(",").map(Number)
            applyWeather(v[0] || 0, v[1] || 0, isNaN(v[2]) ? 270 : v[2], v[3] > 0)
            return
        }
        if (lost && !town) return      // not the weather of somewhere else
        const xhr = new XMLHttpRequest(), here = spotOnEarth
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || xhr.status !== 200 || lost && !town || here !== spotOnEarth && String(here) !== String(spotOnEarth)) return      // moved in the meantime
            try {
                const all = JSON.parse(xhr.responseText), c = all.current
                const code = c.weather_code
                applyWeather(c.cloud_cover, c.wind_speed_10m, c.wind_direction_10m,
                             c.precipitation > 0.05 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95)
                weatherKnown = true
                if (all.utc_offset_seconds !== undefined) utcOffset = all.utc_offset_seconds
                if (files.item) files.item.save([Date.now(), lat, lon, utcOffset, c.cloud_cover, wind, windFrom, rain ? 1 : 0])
                if (all.daily) {
                    const t = all.daily.time.map((d, i) => [new Date(d + "T12:00").getTime(), all.daily.precipitation_sum[i] || 0]).filter(d => d[0] < Date.now())
                    const s = Tales.oasisStart(t, oasisSince, 15)
                    if (s !== oasisSince) { oasisSince = s; keep("OasisStart", s) }
                }
                moveSand()
            } catch (e) { /* keep the last weather */ }
        }
        xhr.open("GET", "https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(2) + "&longitude=" + lon.toFixed(2)
                 + "&current=cloud_cover,wind_speed_10m,wind_direction_10m,precipitation,weather_code&daily=precipitation_sum&past_days=42&forecast_days=1&timezone=auto")
        xhr.send()
    }
    // ---- sand moved by the real wind: 1 = a day at 20 km/h, stronger wind counts much more; kept in the configuration ----
    property real sandM: wall.configuration.SandMoved ?? 0
    property real sandAge: wall.configuration.SandAge ?? 0
    property real sandTime: wall.configuration.SandTime ?? 0
    property int sandSteps: 0
    function moveSand() {
        const t = Date.now()
        if (weatherOverride !== "" || !weatherKnown || !cfg.animations.living_dunes) return
        if (!(sandTime > 0) || sandTime > t) { sandTime = t; keepSand(); return }
        // shortcut: time spent switched off counts with the present wind, a week at most; ask for past winds if that shows
        const f = Math.pow(wind / 20, 2) * Math.min(7, (t - sandTime) / 86400000)
        if (f < 0.004 && t - sandTime < 3600000) return      // too little to see: leave it for the next minutes
        sandTime = t; sandM += (windVx < 0 ? -1 : 1) * f; sandAge += f
        if (sandSteps++ % 5 === 0) keepSand()
    }
    function keepSand() {
        const c = wall.configuration
        c.SandMoved = sandM; c.SandAge = sandAge; c.SandTime = sandTime
        if (c.writeConfig) c.writeConfig()
    }
    function keep(key, v) { const c = wall.configuration; c[key] = v; if (c.writeConfig) c.writeConfig() }
    // ---- oasis: only after a day of at least 15 mm of real rain here; it dries up in about 40 days ----
    property real oasisSince: wall.configuration.OasisStart ?? 0
    property real oasisTry: -1                  // days since the rain, for previews
    property int oasisPlane: Dunes.poolPlane(oasisSince)
    readonly property real oasisDay: oasisTry >= 0 ? oasisTry : oasisSince > 0 ? (now.getTime() - oasisSince) / 86400000 : 99
    property bool weatherKnown: false
    onNowChanged: moveSand()
    onWeatherOverrideChanged: fetchWeather()
    onSpotOnEarthChanged: move.restart()
    Timer { id: move; interval: 200; onTriggered: root.fetchWeather() }
    Timer {
        interval: 30 * 60000; running: true; repeat: true; triggeredOnStart: true
        onTriggered: root.fetchWeather()
    }
    // no network yet, as right after the login: try again soon
    Timer { interval: 60000; running: root.lost || !root.weatherKnown && root.weatherOverride === ""; repeat: true; onTriggered: if (root.lost) root.findTown(); else root.fetchWeather() }

    property date now: new Date()
    readonly property var sunPos: Sky.sun(root.when(), lat, lon)
    readonly property int facing: Sky.facing(root.when(), lat, lon)      // 180 south, 0 north
    readonly property var moonInfo: Sky.moon(root.when())
    readonly property real elev: sunPos.elevation

    function when() {
        const d = new Date(now.getTime())
        if (simHour < 0) return d
        const h = there(d); h.setUTCHours(Math.floor(simHour), Math.round((simHour % 1) * 60), 0, 0)
        return new Date(h.getTime() - utcOffset * 1000)
    }

    Timer {
        interval: 60000; running: true; repeat: true
        onTriggered: root.now = new Date()
    }

    // ---- sky keyframes: [sun elevation, [top, 35%, 55%, horizon]] ----
    readonly property var keys: [
        [-18, ["#0B0608", "#140C0E", "#1E1418", "#2A1E26"]],   // night: horizon glow lighter than the far dunes
        [-8,  ["#120A07", "#24140E", "#4A2E3A", "#6A3E24"]],   // blue hour
        [-1,  ["#1A0E08", "#3D2314", "#A67F8E", "#B8753A"]],   // sunset (desktop wallpaper)
        [6,   ["#3A2216", "#7A4A2C", "#C8957A", "#DDA66A"]],   // golden hour
        [25,  ["#5E412D", "#9C7656", "#D2B48C", "#E8D5B7"]],   // day
        [60,  ["#6E5038", "#AC8A66", "#DCC3A0", "#F0E2C8"]]    // midday haze
    ]

    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)) }
    function mix(a, b, t) {
        a = Qt.color(a); b = Qt.color(b)
        return Qt.rgba(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, 1)
    }
    function skyColor(i) {
        const k = keys
        if (elev <= k[0][0]) return Qt.color(k[0][1][i])
        for (let j = 1; j < k.length; j++) {
            if (elev <= k[j][0]) {
                const t = (elev - k[j - 1][0]) / (k[j][0] - k[j - 1][0])
                return mix(k[j - 1][1][i], k[j][1][i], t)
            }
        }
        return Qt.color(k[k.length - 1][1][i])
    }

    readonly property real nightness: clamp((-elev - 4) / 8, 0, 1)   // 0 day .. 1 full night
    readonly property real sunVisible: clamp((elev + 4) / 3, 0, 1)

    // Accent colour for the whole system (used when "accent from wallpaper" is on)
    Binding {
        target: root.wall
        property: "accentColor"
        value: root.elev < -8 ? "#C8A87A" : (root.elev < 6 ? "#A67F8E" : "#B8753A")
    }

    Rectangle {
        anchors.fill: parent
        gradient: Gradient {
            GradientStop { position: 0.0; color: root.skyColor(0) }
            GradientStop { position: 0.35; color: root.skyColor(1) }
            GradientStop { position: 0.55; color: root.skyColor(2) }
            GradientStop { position: 0.66; color: root.skyColor(3) }
            GradientStop { position: 1.0; color: root.skyColor(3) }
        }
    }

    // Real stars over the location, turning with the sky; repainted once a minute at night
    function starY(alt) { return horizonY * (1 - alt / 90) }
    StarField { id: stars }

    Comet { id: comet }
    Meteors { id: meteor }

    // Maps a horizontal position (azimuth) and altitude to screen coordinates
    readonly property real horizonY: height * 0.6
    function skyX(az) { return width * (0.5 + Sky.bearing(az, facing) / 220) }
    function skyY(alt) { return horizonY - clamp(alt, -6, 70) / 70 * (horizonY - height * 0.12) }

    Sun { id: sunItem }

    Moon { id: moonItem }

    // Overcast: a flat veil over the sky, then drifting clouds
    Rectangle {
        anchors { left: parent.left; right: parent.right; top: parent.top }
        height: root.horizonY + root.height * 0.05
        color: root.mix(root.skyColor(1), "#8C8078", 0.45)
        opacity: root.clamp((root.cloud - 0.4) / 0.6, 0, 1) * 0.55
        visible: opacity > 0
    }
    CloudLayer { id: clouds }

    // ---- one clock for everything that moves, so each screen is redrawn once per beat; it stops when the scene is still ----
    signal beat(real dt)
    property real clock: 0
    readonly property bool birds: storks.busy || vulture.visible
    // three clocks that know nothing of each other: caravans and scenes, birds, small animals. They only meet on the sand
    readonly property bool taken: show.on || herald.on || caravan.visible && caravan.walking
    readonly property bool stage: show.on || caravan.visible && caravan.walking || camp.visible || shimmer.visible || windy || storks.flying || fennec.on || ships.on || worm.on || herald.on
    // where on the screen those on plane p have their feet
    function folk(p) {
        if (show.on) return show.plane === p ? show.cast.filter(a => !a.hide && a.c).reduce((L, a) => { let x = show.at + a.x * show.k; return L.concat(a.c.units.map(u => x -= a.dir * u.gap * show.k)) }, []) : []
        return caravan.plane === p && caravan.visible && caravan.walking ? caravan.under(-1e9, 1e9) : p === 3 && herald.on ? [herald.px] : []
    }
    // what there is to be seen just now: who cares, and what they do about it, is in lib/notice.js. n tells one from the next
    property var flash: ({ kind: "", x: 0, n: 0, until: 0 })
    function tell(kind, x, secs) { flash = { kind: kind, x: x, n: flash.n + 1, until: Date.now() + secs * 1000 } }      // something that lasts but a moment
    function sights() {
        const L = []
        if (worm.out) L.push({ kind: "worm", x: worm.at, n: 0 })
        if (ships.on) L.push({ kind: ships.low ? "flyer" : "ship", x: ships.px, n: 0 })
        if (vulture.visible) L.push({ kind: "vulture", x: vulture.px, n: 0 })
        if (storks.phase === "up") L.push({ kind: "flush", x: oasis.spot, n: 0 })
        if (fennec.on && fennec.plane === caravan.plane) L.push({ kind: "fennec", x: fennec.px, n: 0 })
        if (flash.kind && Date.now() < flash.until) L.push(flash)
        return L
    }
    Timer { running: root.motion && root.wind > 26 && caravan.visible && caravan.walking && !show.on; repeat: true; interval: 25000; onTriggered: if (Math.random() < 0.6) root.tell("gust", 0, 1) }
    Connections { target: meteor; ignoreUnknownSignals: true; function onSeenChanged() { root.tell("star", root.width * 0.6, 1); camp.wonder() } }
    readonly property bool windy: root.cfg.animations.blowing_sand && !root.calm && root.wind > 16 && root.field.layers.length > 0
    Timer {
        property real last: 0
        running: root.motion && (root.birds || root.stage || clouds.visible || magi.visible || bugs.on)
        repeat: true; interval: root.calm && !root.taken ? 200 : (root.birds || show.flight ? 33 : root.stage ? 50 : 80) * (root.battery === "full" ? 1 : 2)
        onTriggered: {
            const n = Date.now(), dt = Math.min(0.25, (n - last) / 1000); last = n
            root.clock = (root.clock + dt) % 5000
            root.beat(dt)
        }
    }

    // under a window caravan and scenes keep their pace, one step a second and legs at rest: uncovered, it is where it should be
    Timer { interval: 1000; repeat: true; running: root.asleep && !root.frozen; onTriggered: { for (let i = 0; i < 4 && show.on; i++) show.advance(0.25 * show.tempo); caravan.advance(1); if (herald.on) herald.step(1) } }

    // ---- living things (lib/life.js): painted once, then moved and bent by the GPU (shaders/, compiled with qsb) ----
    readonly property real lifeK: Life.lifeScale(height)
    readonly property var lifeC: {
        const o = root.duneOpts(), ls = Dunes.lightState(o), day = root.elev > -4, hz = o.horizon, m = Dunes.duneMix
        return { dark: m(day ? [40, 22, 16] : [16, 11, 13], hz, day ? 0.1 : 0.04), haze: hz,
                 rim: ls.rim, rimK: ls.rimK * (1 - root.cloud), lightX: ls.lightX, track: ls.shade,
                 light: m([244, 232, 212], [150, 104, 92], root.clamp((6 - root.elev) / 10, 0, 0.7)), beak: [168, 78, 48] }
    }
    function lifeOn(p) { const h = Dunes.planes()[p].haze; return h > 0 ? Object.assign({}, lifeC, { dark: Dunes.duneMix(lifeC.dark, lifeC.haze, h) }) : lifeC }
    function sizeOn(p) { return Dunes.planes()[p].size }
    // the ground of plane p (Dunes.planes()) in px; without p the crest of the middle dunes, that of camp and oasis
    function skyline(x, p) {
        const L = root.field.layers, a = Math.floor(x / 2) * 2, f = (x - a) / 2
        if (p !== undefined && p !== 1) { const c = L[Dunes.planes()[p].layer]; return c ? c.crestAt(a) * (1 - f) + c.crestAt(a + 2) * f : height }
        let y = height
        for (let i = 2; i < 4 && i < L.length; i++) y = Math.min(y, L[i].crestAt(a) * (1 - f) + L[i].crestAt(a + 2) * f)
        return y
    }

    // Vulture: a small flight model; it comes in, circles up on a thermal, then glides away
    BirdMap { id: vultureMap }
    Vulture { id: vulture }

    // Storks in a V, crossing the sky every few minutes by day
    BirdMap { id: storkMap; stork: true }
    Ships { id: ships }
    Worm { id: worm }
    Item { id: sky; anchors.fill: parent }
    Storks { id: storks }

    // Dunes drawn live and lit by the real sun or moon (lib/dunes.js); repainted once a minute.
    // Back = far chains (layers 0-3), front = the dominant dune; wind and caravan live in between.
    readonly property var field: Dunes.makeDunes(width, height, sandM, sandAge)
    readonly property real moonLight: root.nightness * moonItem.illum
    function duneOpts() {
        const h = root.skyColor(3)
        return { elev: root.elev, sunX: root.skyX(root.sunPos.azimuth),
                 moonX: moonItem.x + moonItem.width / 2, moonK: root.moonLight,
                 horizon: [Math.round(h.r * 255), Math.round(h.g * 255), Math.round(h.b * 255)] }
    }
    // colour of lifted sand: it glows in the light
    readonly property var sandC: { root.elev; root.moonLight; const ls = Dunes.lightState(root.duneOpts()); return Dunes.duneMix(ls.rim, ls.lit, 0.25) }
    // whoever walks on plane p is drawn here; what stands beside the water comes after it
    function standOn(p, late) { return p === 0 ? farStage : p === 3 ? frontStage : p === 2 || late ? nearStage : midStage }
    Item {
        anchors.fill: parent
        Canvas {
            id: backDunes
            y: Math.floor(root.height * 0.5); width: root.width; height: root.height - y
            readonly property var deps: [root.elev, root.moonLight, root.field]
            onDepsChanged: requestPaint()
            onPaint: { const ctx = getContext("2d"); ctx.reset(); ctx.translate(0, -y); Dunes.paintDunes(ctx, width, root.height, root.field, root.duneOpts(), 0, 4) }
        }
        Shimmer { id: shimmer }      // of the dunes alone: with walkers in its source every beat would draw two frames
        Item { id: farStage; anchors.fill: parent }
        Canvas {      // the nearer chains once more, over those who walk far away; only while there is somebody
            y: backDunes.y; width: root.width; height: backDunes.height
            visible: caravan.plane === 0 && caravan.visible && caravan.trod && caravan.over < caravan.wait || show.on && show.plane === 0 || fennec.on && fennec.plane === 0 || storks.phase !== "" && storks.plane === 0 || relic.visible && relic.plane === 0
            readonly property var deps: [root.elev, root.moonLight, root.field, visible]
            onDepsChanged: if (visible) requestPaint()
            onPaint: { const ctx = getContext("2d"); ctx.reset(); ctx.translate(0, -y); Dunes.paintDunes(ctx, width, root.height, root.field, root.duneOpts(), 2, 4) }
        }
    }
    SkinState { id: skin }
    DuneMap { id: backMap; from: 0; to: 4; share: 0.53 }
    DuneMap { id: frontMap; from: 4; to: 5; share: 0.62; through: Qt.resolvedUrl("shaders/ripples.frag.qsb") }
    Skin { map: backMap }
    Item { id: lightStage; anchors.fill: parent }      // light of the ships on the sand (parts/Glow.qml)
    readonly property real localHour: { const d = root.there(root.when()); return d.getUTCHours() + d.getUTCMinutes() / 60 }

    Item { id: midStage; anchors.fill: parent }
    Caravan { id: caravan }
    Eagle { id: eagle }
    Fennec { id: fennec }

    // The three kings: from 24 December to 6 January, by night, each night a little further, towards the comet
    readonly property bool birthday: { const b = Conf.dayMonth(cfg.birthday), d = there(now); return cfg.calendar.birthday && b !== null && b[0] === d.getUTCDate() && b[1] === d.getUTCMonth() + 1 }
    property real magiTry: -1                          // a night asked for by "dessert show"
    readonly property var magiAt: magiTry >= 0 ? magiTry : cfg.calendar.magi ? Tales.magiNight(there(when())) : null
    onBirthdayChanged: if (birthday) { caravan.party = false; caravan.wait = Math.min(caravan.wait, 5) }
    Magi { id: magi }

    Camp { id: camp }

    Item { id: poolStage; anchors.fill: parent }
    Pool {
        id: oasis
        life: Tales.poolLife(root.oasisDay)
        readonly property bool there: root.cfg.animations.oasis && root.oasisDay < 41 && root.oasisDay > 0.2
        // the water stays in its hollow and moves only as far as the dunes push it
        property var bed: null
        plane: root.oasisPlane; parent: plane === 0 ? farStage : poolStage      // far away the walkers of the nearer planes pass in front of it
        onPlaneChanged: { bed = null; settle() }
        readonly property var land: there ? root.field : null
        onLandChanged: settle()
        function settle() { if (land && land.layers.length) bed = show.hollow(plane, bed ? bed.x : null) }
        spot: bed ? bed.x : 0; flat: bed ? bed.y : 0; r: bed ? bed.r : 0; visible: there && bed !== null
    }
    Item { id: nearStage; anchors.fill: parent }
    // what the desert keeps for a day: a cairn, or bones. "kind|share of the width|ms|plane"
    Still {
        id: relic
        readonly property var m: (root.wall.configuration.Relic ?? "").split("|")
        plane: Number(m[3] ?? 1); parent: root.standOn(plane, true)
        spot: root.width * Number(m[1] || 0)
        visible: m.length > 2 && root.now.getTime() - Number(m[2]) < 86400000
        props: visible ? [{ prop: m[0] }] : []
    }

    // ---- encounters and tales (lib/caravans.js): one at a time, where the ground is good ----
    Show { id: show }
    Rectangle {      // the sandstorm of the scene, over everything but the front dune
        anchors.fill: parent; color: root.sandColor
        opacity: show.acts && show.t > 0 ? 0.55 * (show.acts.storm || 0) : 0; visible: opacity > 0
    }

    // Wind: sand streams off the brinks in gusts (plume.frag) and runs along the front dune (sheet.frag).
    // Sand moves above ~20 km/h; gusts follow a slow 12 s cycle plus a 2.5 s flicker.
    readonly property real windDir: root.windVx < 0 ? -1 : 1
    readonly property real gust: root.windy ? root.wind * (1 + 0.25 * Dunes.duneNoise(root.clock / 12, 1) + 0.1 * Dunes.duneNoise(root.clock / 2.5, 2)) : 0
    readonly property color sandColor: Qt.rgba(root.sandC[0] / 255, root.sandC[1] / 255, root.sandC[2] / 255, 1)
    Plumes { from: 1; to: 4 }

    DustDevil { id: devil }

    Canvas {
        id: frontDune
        y: Math.floor(root.height * 0.6); width: root.width; height: root.height - y
        readonly property var deps: [root.elev, root.moonLight, root.field]
        onDepsChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); ctx.translate(0, -y); Dunes.paintDunes(ctx, width, root.height, root.field, root.duneOpts(), 4, 5) }
    }
    Skin { map: frontMap; front: 1 }
    Item { id: frontLight; anchors.fill: parent }
    Bugs { id: bugs }
    Item { id: frontStage; anchors.fill: parent }
    Herald { id: herald }
    Plumes { from: 4; to: 5 }
    Saltation { id: saltation }

    // a gale lifts a dust haze over everything
    Rectangle {
        anchors.fill: parent
        color: Qt.rgba(root.sandC[0] / 255, root.sandC[1] / 255, root.sandC[2] / 255, 1)
        opacity: root.clamp((root.wind - 55) / 60, 0, 0.35)
        visible: opacity > 0
    }

    // midday haze lightens the sand a little
    Rectangle {
        anchors { left: parent.left; right: parent.right; bottom: parent.bottom }
        height: parent.height * 0.48
        color: "#F0E2C8"
        opacity: root.clamp(root.elev / 60, 0, 1) * 0.14
    }

    // Rain never reaches the dunes here (see virga in clouds.js); the light only dims a little
    Rectangle {
        anchors.fill: parent
        color: "#1A120E"
        opacity: root.rain ? 0.08 : 0
        Behavior on opacity { NumberAnimation { duration: 4000 } }
    }

    // film grain over everything: hides banding in the dark gradients
    Image {
        anchors.fill: parent
        source: "images/grain.png"
        fillMode: Image.Tile
        smooth: false
        opacity: 0.05
    }
}
