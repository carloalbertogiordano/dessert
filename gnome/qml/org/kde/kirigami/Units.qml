pragma Singleton
import QtQuick

// The only thing the scene asks of Kirigami: are animations wanted?
QtObject { readonly property int longDuration: host.animations ? 200 : 0 }
