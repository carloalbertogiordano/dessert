// Dessert on GNOME: host.py draws the scene in one window per monitor; here those windows become the desktop,
// and the workspaces in the overview show a copy of them.
// A new GNOME may change what is used here. Whatever fails must cost the desert, never the desktop: without the copies the
// overview shows the normal wallpaper, and if the windows cannot be put behind the others host.py is stopped (_giveUp).
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import Mtk from 'gi://Mtk';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Workspace from 'resource:///org/gnome/shell/ui/workspace.js';
import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';

const BUS = 'io.github.carloalbertogiordano.dessert';

// The shell rounds its own background in the overview, not what is put on top of it: the same rounding for the copy, in pixels of the monitor.
// Up to GNOME 50 with Shell.GLSLEffect, from 51 with Clutter.ShaderEffect; without either the corners stay square
const VARS = 'uniform vec2 whole; uniform vec4 box; uniform float radius;', ROUND = `
            vec2 p = cogl_tex_coord_in[0].xy * whole - box.xy - box.zw * 0.5, q = abs(p) - box.zw * 0.5 + radius;
            float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
            cogl_color_out *= clamp(0.5 - d, 0.0, 1.0);`;
let Rounded = null;
try {
    Rounded = Shell.GLSLEffect ? GObject.registerClass(class DessertRounded extends Shell.GLSLEffect {
        vfunc_build_pipeline() { this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, VARS, ROUND, false); }
        put(name, v) { this.set_uniform_float(this.get_uniform_location(name), v.length, v); }
    }) : GObject.registerClass(class DessertRounded extends Clutter.ShaderEffect {
        vfunc_get_static_snippet() { return Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT, VARS, ROUND); }
        put(name, v) { this.set_uniform_float(name, v.length, v); }
    });
} catch (e) { logError(e, 'dessert: square corners in the overview'); }

export default class Dessert extends Extension {
    enable() {
        this._windows = new Map();      // window -> monitor index
        this._pages = new Set();         // the workspace backgrounds of the overview
        this._crashes = 0;
        global.display.connectObject('window-created', (_d, w) => this._adopt(w), 'restacked', () => this._tell(), this);
        global.window_manager.connectObject('size-changed', () => this._tell(), 'minimize', () => this._tell(),
            'unminimize', () => this._tell(), 'destroy', () => this._tell(), 'switch-workspace', () => this._tell(), 'map', () => this._place(), this);
        Main.layoutManager.connectObject('monitors-changed', () => this._place(), this);
        global.workspace_manager.connectObject('notify::n-workspaces', () => this._tell(), this);
        St.Settings.get().connectObject('notify::enable-animations', () => this._tell(), this);
        this._name = Gio.bus_watch_name(Gio.BusType.SESSION, BUS, 0, () => { this._told = null; this._tell(); }, null);

        this._injections = new InjectionManager();
        try { this._decorate(); } catch (e) { logError(e, 'dessert: the overview keeps the normal wallpaper'); }
        this._launch();
    }

    // the only part that reaches into the private code of the shell
    _decorate() {
        const self = this;
        if (typeof Workspace.WorkspaceBackground?.prototype._updateBorderRadius !== 'function') throw new Error('no WorkspaceBackground._updateBorderRadius');
        // called when one is made, when its picture changes and while it shrinks or grows
        this._injections.overrideMethod(Workspace.WorkspaceBackground.prototype, '_updateBorderRadius', original => function () {
            original.call(this);
            try {      // an error here would stop the overview
                if (!self._pages.has(this)) {
                    self._pages.add(this);
                    this.connect('destroy', () => self._pages.delete(this));
                }
                self._dress(this);
            } catch (e) { self._plain(e); }
        });
        // at login the overview is open before the extensions
        if (Main.overview.visible) Main.overview._overview.controls._workspacesDisplay._updateWorkspacesViews();
    }

    // the overview goes on without the copies
    _plain(e) {
        logError(e, 'dessert: the overview keeps the normal wallpaper');
        this._injections.clear();
        const pages = [...this._pages];
        this._pages.clear();
        for (const page of pages) page._dessert?.destroy();
    }

    // back to the normal wallpaper until the next login
    _giveUp(why) {
        console.error(`dessert: ${why}, giving up`);
        this._cancel?.cancel();
        this._process?.send_signal(15);
        this._process = this._client = null;
        Main.notify('Dessert', 'It does not work with this version of the system. Your wallpaper is back.');
    }

    disable() {
        global.display.disconnectObject(this);
        global.window_manager.disconnectObject(this);
        Main.layoutManager.disconnectObject(this);
        global.workspace_manager.disconnectObject(this);
        St.Settings.get().disconnectObject(this);
        Gio.bus_unwatch_name(this._name);
        for (const id of ['_again', '_telling'])
            if (this[id]) { GLib.source_remove(this[id]); this[id] = 0; }
        this._injections?.clear();
        this._injections = null;
        for (const page of this._pages) page._dessert?.destroy();
        for (const w of this._windows.keys()) w.disconnectObject(this);
        this._windows.clear();
        this._pages.clear();
        this._cancel?.cancel();
        this._process?.send_signal(15);
        this._process = this._client = null;
    }

    _launch() {
        const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
        launcher.setenv('QT_QPA_PLATFORM', 'wayland', true);
        this._cancel = new Gio.Cancellable();
        const born = GLib.get_monotonic_time();
        try {
            this._client = Meta.WaylandClient.new_subprocess(global.context, launcher, ['python3', `${this.path}/host.py`]);
            this._process = this._client.get_subprocess();
            launcher.close();      // it holds the other end of the connection: the windows would outlive the process
        } catch (e) {
            logError(e, 'dessert');
            this._giveUp('host.py cannot be started');
            return;
        }
        this._process.wait_async(this._cancel, (p, r) => {
            try { p.wait_finish(r); } catch { return; }      // cancelled: disabled
            this._crashes = GLib.get_monotonic_time() - born > 60e6 ? 0 : this._crashes + 1;
            if (this._crashes > 3) { this._giveUp('host.py keeps stopping'); return; }
            this._again = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => { this._again = 0; this._launch(); return GLib.SOURCE_REMOVE; });
        });
    }

    _adopt(w) {
        if (!this._client) return;
        try {
            if (!this._client.owns_window(w)) return;
            w.set_type(Meta.WindowType.DESKTOP);
            if (w.window_type !== Meta.WindowType.DESKTOP) throw new Error('still a normal window');
        } catch (e) {      // it would cover everything
            logError(e, 'dessert');
            this._giveUp('the desert cannot go behind the windows');
            return;
        }
        this._windows.set(w, -1);
        w.connectObject('unmanaged', () => this._windows.delete(w), 'notify::title', () => this._place(), 'shown', () => this._place(),
            'position-changed', () => this._place(), 'size-changed', () => this._place(), this);
        this._place();
    }

    // the title says which monitor: "dessert X,Y"
    _place() {
        for (const w of this._windows.keys()) {
            const i = Main.layoutManager.monitors.findIndex(m => w.title === `dessert ${m.x},${m.y}`);
            if (i < 0) continue;
            const m = Main.layoutManager.monitors[i], r = w.get_frame_rect();
            if (!r.equal(new Mtk.Rectangle({x: m.x, y: m.y, width: m.width, height: m.height}))) w.move_resize_frame(false, m.x, m.y, m.width, m.height);
            if (this._windows.get(w) === i || !w.get_compositor_private()) continue;
            this._windows.set(w, i);
            try { for (const page of this._pages) if (page._monitorIndex === i) this._dress(page); } catch (e) { this._plain(e); }
        }
    }

    _dress(page) {
        const back = page._bgManager.backgroundActor, w = [...this._windows].findLast(([, i]) => i === page._monitorIndex)?.[0];
        const source = w?.get_compositor_private(), monitor = Main.layoutManager.monitors[page._monitorIndex];
        if (!source || !monitor) return;
        let copy = page._dessert;
        if (copy?.source !== source || copy.get_parent() !== back) {
            copy?.destroy();
            // no size of its own, or it would stretch the workspace
            copy = page._dessert = new Clutter.Clone({source, min_width: 0, min_height: 0, natural_width: 0, natural_height: 0});
            copy.add_constraint(new Clutter.BindConstraint({source: back, coordinate: Clutter.BindCoordinate.SIZE}));
            if (Rounded) copy.add_effect_with_name('rounded', new Rounded());
            copy.connect('destroy', () => { if (page._dessert === copy) page._dessert = null; });
            source.connectObject('destroy', () => copy.destroy(), copy);
            back.add_child(copy);
        }
        const effect = copy.get_effect('rounded'), area = page._workarea;
        if (!effect) return;
        effect.put('whole', [monitor.width, monitor.height]);
        effect.put('box', [area.x - monitor.x, area.y - monitor.y, area.width, area.height]);
        effect.put('radius', [back.content.rounded_clip_radius]);
        effect.queue_repaint();
    }

    // which monitors are covered by a maximised window, whether animations are wanted, and the workspace
    _tell() {
        this._telling ||= GLib.timeout_add(GLib.PRIORITY_LOW, 200, () => {
            this._telling = 0;
            const now = global.workspace_manager.get_active_workspace(), full = new Set();
            for (const w of now.list_windows())
                if (!w.minimized && !this._windows.has(w) && (w.is_maximized() || w.fullscreen)) full.add(w.get_monitor());
            const covered = Main.layoutManager.monitors.filter((_m, i) => full.has(i)).map(m => `${m.x},${m.y}`).join(' ');
            const args = [covered, St.Settings.get().enable_animations, now.index(), global.workspace_manager.n_workspaces];
            if (`${args}` === this._told) return GLib.SOURCE_REMOVE;
            Gio.DBus.session.call(BUS, '/', BUS, 'Desk', new GLib.Variant('(sbii)', args), null, Gio.DBusCallFlags.NO_AUTO_START, -1, null,
                (bus, r) => { try { bus.call_finish(r); this._told = `${args}`; } catch { /* not up yet: told again when it appears */ } });
            return GLib.SOURCE_REMOVE;
        });
    }
}
