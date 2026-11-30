# myVAILLANT

Vaillant Heizungen und Wärmepumpen über die myVAILLANT-Cloud steuern.

## Installation

Öffnen Sie in Gladys **Integrationen** und den Store für externe Integrationen. Suchen Sie **myVAILLANT** und klicken Sie auf **Installieren**. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Füllen Sie den Tab **Konfiguration** aus: Ihr myVAILLANT-**Benutzername** und **Passwort** (das Konto der myVAILLANT-App), die **Marke**, das **Land** des Kontos und das **Aktualisierungsintervall** (mindestens 60 s, Standard 300 s). Nutzen Sie die Schaltfläche **Verbindung testen** und starten Sie dann in Gladys eine Suche, um die Geräte hinzuzufügen. Die Zwei-Faktor-Anmeldung wird nicht unterstützt.

## Geräte

Für jedes System des Kontos: ein **System**-Gerät (Außentemperatur, Wasserdruck), ein Gerät pro **Heizzone** (Raumtemperatur, Heizaktivität, einstellbare Zieltemperatur) und ein **Warmwasser**-Gerät (Speichertemperatur, Zieltemperatur).

## Szenen und Dashboards

**Auslöser**: _Heizung gestartet oder gestoppt_ (pro Zone, Filter nach Zustand) und _Niedriger Wasserdruck_ (unter 1 bar). **Aktionen**: _Zieltemperatur einstellen_ (Zone oder Warmwasser, Ergebnis: angewendete Temperatur) und _Daten aktualisieren_. **Widget**: _Heizungsübersicht_ mit Außen-, Warmwasser- und Zonentemperaturen, dem Heizstatus und einer Schaltfläche zum Aktualisieren. Bei einer Zone mit Zeitprogramm gilt ein neues Ziel als vorübergehende Abweichung von einigen Stunden.

## Gut zu wissen

Die Integration benötigt das Internet: Sie spricht mit der Vaillant-Cloud, die keine offizielle öffentliche API hat. Sie folgt der Open-Source-Bibliothek myPyllant und kann ausfallen, wenn Vaillant den Dienst ändert. Ihr Passwort bleibt in Gladys und wird nie protokolliert.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-myvaillant/issues).
