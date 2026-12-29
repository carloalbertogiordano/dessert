# Dessert on GNOME (experimental)

The same desert as on Plasma, on GNOME 49, 50 and 51. A small program draws the scene in one window per monitor, and a Shell extension turns those windows into the desktop and shows them in the overview too.

> **This has not been tested in depth.** It has only run in containers, on a GNOME Shell without a real screen, and never in an everyday session. Expect bugs. If you try it, you are the tester: please [report what goes wrong, with the log](#report-a-bug).

## Install

Needs GNOME 49, 50 or 51 on Wayland, and PySide6 with QtQuick and Qt's Wayland support. On Fedora: `sudo dnf install python3-pyside6 qt6-qtwayland`. Other distributions have not been tried.

```sh
git clone -b gnome https://github.com/carloalbertogiordano/dessert
cd dessert
gnome/install.sh             # also updates; --theme adds the colours below
```

Log out and in again, then:

```sh
gnome-extensions enable dessert@carloalbertogiordano.github.io
```

If something goes wrong, `gnome-extensions disable dessert@carloalbertogiordano.github.io` brings your own wallpaper back at once. `gnome/install.sh --uninstall` removes everything but your settings.

The settings and `dessert show` work as [in the main README](../README.md#settings). `dessert set-wallpaper`, `reload` and `lockscreen` are only for Plasma.

## The theme

`gnome/install.sh --theme` also puts the desktop in the colours of the desert, like [the one for Plasma](../README.md#the-theme):

- dark style, orange accent and the Meatloaf Dark colours in libadwaita applications, from the next time they are opened. Older GTK 3 applications and most Flatpaks keep their own colours
- the folder icons (over Papirus, if you have it), cursors and sounds of the desert
- Ptyxis, the terminal, in the same colours and 75% transparent. Open it once before you install, so that it has a profile to change

A maximised terminal still puts the desert at rest: `see_through` works only on Plasma. There is no splash screen, panel, login screen or widget here. The zsh prompt and `fastfetch -c meatloaf` work [as on Plasma](../README.md#the-theme).

To change a colour, edit `gnome/theme/` (icons, cursors and sounds are in `theme/`) and run it again. `gnome/theme.sh --uninstall` removes only the theme and goes back to what you had.

## When GNOME is updated

Every six months a new GNOME may change what an extension relies on: 51 removed what rounded the corners of the desert in the overview. So here whatever fails costs the desert, never the desktop:

- if the overview has changed, it shows your normal wallpaper and the desert stays on the desktop
- if the desert cannot be put behind the windows, or a new Qt cannot draw it, it stops, a notification tells you, and your wallpaper is back

GNOME 52 and 53 are not out yet: Dessert will try to run there, with the same safety net. After those GNOME turns it off by itself until a new version of Dessert says it is ready.

## What to expect

| | |
|---|---|
| Tried on 49, 50 and 51, in containers | one and two monitors, switching the second one off and on, 150% scale, overview, a landscape for each workspace, right-click menu of the desktop, `dessert show`, rest under a maximised window, saving on battery, restart after a crash, disabling, uninstalling, and the desktop going on when a piece of the shell is missing (`tests/gnome.sh`) |
| Tried, on a virtual screen | the theme: a libadwaita window, the colours and transparency of Ptyxis, going back. Icons, cursors and sounds only as settings |
| Never tried | a real session (the theme neither), suspend and resume, plugging and unplugging monitors, NVIDIA and AMD cards, finding the position by WiFi, extensions that put icons on the desktop (the desert may cover them) |
| Different from Plasma | each workspace has its landscape (`scenery`), but it changes in place when you switch: it does not slide in with the workspace, and the overview shows the landscape in use on all of them |
| Missing | the lock screen keeps the normal GNOME wallpaper |

## Report a bug

[Open an issue](https://github.com/carloalbertogiordano/dessert/issues/new?title=GNOME%3A%20) with:

- what you did, what you expected and what happened, with a picture if it can be seen
- distribution, graphics card, number of monitors and their scale
- the versions: `gnome-shell --version; python3 -c 'import PySide6; print(PySide6.__version__)'`
- the other extensions in use: `gnome-extensions list --enabled`
- the log, taken soon after the bug:

```sh
journalctl --user -b --no-pager _COMM=gnome-shell + _COMM=python3 > dessert.log
```

**Read the log before you post it:** issues are public, and it also holds messages from the rest of GNOME and from other Python programs. Remove your name, your town and anything else you want to keep to yourself.
