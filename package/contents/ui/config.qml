import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

Kirigami.FormLayout {
    id: page
    property real cfg_Latitude
    property real cfg_Longitude
    property real cfg_SimulatedHour

    QQC2.TextField {
        Kirigami.FormData.label: "Latitude:"
        text: page.cfg_Latitude.toString()
        validator: DoubleValidator { locale: "C"; bottom: -90; top: 90 }
        onEditingFinished: page.cfg_Latitude = parseFloat(text)
    }
    QQC2.TextField {
        Kirigami.FormData.label: "Longitude:"
        text: page.cfg_Longitude.toString()
        validator: DoubleValidator { locale: "C"; bottom: -180; top: 180 }
        onEditingFinished: page.cfg_Longitude = parseFloat(text)
    }
    RowLayout {
        Kirigami.FormData.label: "Preview hour:"
        QQC2.Slider {
            id: hour
            from: -1; to: 24; stepSize: 0.25
            value: page.cfg_SimulatedHour
            onMoved: page.cfg_SimulatedHour = value
            Layout.preferredWidth: Kirigami.Units.gridUnit * 14
        }
        QQC2.Label {
            text: hour.value < 0 ? "real time"
                : Math.floor(hour.value) + ":" + String(Math.round(hour.value % 1 * 60)).padStart(2, "0")
        }
    }
    QQC2.Label {
        text: "Move the slider all the way to the left to go back to the real time.\nEverything else is in ~/.config/dessert/config.yaml, which wins over these."
        opacity: 0.7
    }
}
