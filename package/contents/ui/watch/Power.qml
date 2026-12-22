import QtQuick
import org.kde.plasma.private.battery

// Running on the battery?
QtObject {
    readonly property bool onBattery: b.hasInternalBatteries && !b.pluggedIn
    readonly property BatteryControlModel b: BatteryControlModel {}
}
