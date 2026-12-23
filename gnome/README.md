# Dessert on GNOME (experimental)

The same desert as on Plasma, on GNOME 50. A small program draws the scene in one window per monitor, and a Shell extension turns those windows into the desktop and shows them in the overview too.

> **This has not been tested in depth.** It has only run in a container, on a GNOME Shell without a real screen, and never in an everyday session. Expect bugs. If you try it, you are the tester: please [report what goes wrong, with the log](#report-a-bug).

## Install

Needs GNOME 50 on Wayland, and PySide6 with QtQuick and Qt's Wayland support. On Fedora: `sudo dnf install python3-pyside6 qt6-qtwayland`. Other distributions have not been tried.

```sh
git clone -b gnome https://github.com/carloalbertogiordano/dessert
cd dessert
gnome/install.sh             # also updates
```

Log out and in again, then:

```sh
gnome-extensions enable dessert@carloalbertogiordano.github.io
```

If something goes wrong, `gnome-extensions disable dessert@carloalbertogiordano.github.io` brings your own wallpaper back at once. `gnome/install.sh --uninstall` removes everything but your settings.

The settings and `dessert show` work as [in the main README](../README.md#settings). `dessert set-wallpaper`, `reload` and `lockscreen` are only for Plasma.

## What to expect

| | |
|---|---|
| Tried, in the container | one and two monitors, 150% scale, overview, right-click menu of the desktop, `dessert show`, rest under a maximised window, saving on battery, restart after a crash, disabling, uninstalling |
| Never tried | a real session, suspend and resume, plugging and unplugging monitors, NVIDIA and AMD cards, finding the position by WiFi, extensions that put icons on the desktop (the desert may cover them) |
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
