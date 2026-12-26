# Benutzeranleitung

Urtica OpenPlot erstellt Zeichnungen, die ein Stiftplotter zeichnen kann. Du wählst einen Algorithmus, passt ihn an, bis dir das Ergebnis gefällt, und lädst eine Datei in der richtigen Größe herunter. Alles geschieht in deinem Browser.

Wenn du neu bist, lies Kapitel 1 und mach die erste Zeichnung. Die übrigen Kapitel kannst du lesen, wenn du sie brauchst. Namen von Knöpfen und Einstellungen sind **fett** gedruckt und lauten genauso wie im Programm.

## Mach deine erste Zeichnung {#start}

1. Öffne [urticadesign.github.io/Urtica_OpenPlot](https://urticadesign.github.io/Urtica_OpenPlot/).
2. Wähle oben im Menü 🌐 die Sprache.
3. Beim ersten Mal fragt das Programm, was du zeichnen willst. Tippe auf einen Bereich, zum Beispiel [[Geometriske mønstre]], und dann auf ein Bild. Später kommst du mit dem grünen Knopf [[Velg hva du vil tegne]] dorthin. [[gen:mathCurves]] ist ein guter Anfang.
4. Drücke einige Male auf [[🎲 Tilfeldig design]], bis dir etwas gefällt.
5. Ziehe an zwei oder drei Reglern unter [[Juster tegningen]] und sieh, was auf dem Blatt passiert.
6. Drücke unter der Zeichnung auf [[▶ Simuler]], um zu sehen, wie der Plotter sie zeichnen wird.
7. Drücke auf [[Eksporter SVG]]. Die Datei liegt danach bei deinen Downloads.
8. Öffne die Datei in Inkscape und plotte sie. Die Schritte stehen in [Mit iDraw und Inkscape plotten](#plott).

> A4-Papier und ein Kugelschreiber sind ein guter Anfang.

### So ist der Bildschirm aufgeteilt {#skjermen}

{{shot:overview}}

| Nr. | Teil | Was du dort machst |
|---|---|---|
| 1 | Hier starten | Drücke [[Velg hva du vil tegne]], um zu wählen, was gezeichnet wird. 🔍 führt direkt zur Suche, und ☆ macht den Algorithmus zum Favoriten. |
| 2 | Einstellungen | Alles, was angepasst werden kann. Drücke auf eine Überschrift, um einen Abschnitt zu öffnen. |
| 3 | Das Blatt | Zeigt die Zeichnung so, wie sie auf dem Papier wird. Die gestrichelte Linie ist der Rand. |
| 4 | Werkzeuge auf dem Blatt | Zoom, Simulation, Vergleich und Radierer. Die Knöpfe ändern sich je nach Algorithmus. |
| 5 | Zahlen zum Plot | Anzahl der Linien und Stifthebungen, Meter Strich und geschätzte Plotzeit. |
| 6 | Herunterladen | SVG, PDF und PNG. [[Mer ▾]] zeigt alle Formate. |

Zum Zoomen ziehst du zwei Finger auseinander oder zusammen, oder du benutzt das Mausrad. [[Hele arket]] zeigt wieder das ganze Papier. Ziehe an der Trennlinie zwischen Panel und Blatt, um die Breite des Panels zu ändern, und doppelklicke darauf, um die normale Breite zurückzubekommen. Auf dem Handy steht die Zeichnung oben, und der Knopf ⇕ ändert ihre Höhe.

### Einfach oder alle Einstellungen {#niva}

Oben im Panel wählst du [[🌱 Enkel]] oder [[🛠 Alle innstillinger]]. Die einfache Ansicht zeigt die wichtigsten Einstellungen für jeden Algorithmus und [[Plassering på arket]] mit Drehung, Größe und Position. Die Zeichnung bleibt gleich, und beim Wechseln geht nichts verloren.

Die Algorithmen in „Natur und Kultur“ haben oben auch [[Kom i gang]]: Drücke auf einen Ausgangspunkt, dann werden alle Felder für dich eingestellt. Ändere danach, was du möchtest. [[🛠 Alle innstillinger]] hat dieselben Felder wie [[🌱 Enkel]] und alle anderen.

Unten in jedem Abschnitt steht, wie viele Einstellungen ausgeblendet sind. Klick darauf, um sie zu zeigen, ohne die Ansicht zu wechseln. Findest du eine Einstellung aus dieser Anleitung nicht, klick dort, such danach oder wechsle zu [[🛠 Alle innstillinger]]. Der Würfel lässt ausgeblendete Einstellungen unverändert, aber ein neuer Stil kann eigene Werte für sie haben.

Die Erklärungen sind zu Beginn geschlossen. Drücke auf „?“ neben dem Namen einer Einstellung, um die Erklärung zu lesen, und noch einmal, um sie zu schließen. Der Knopf ❔ oben öffnet oder schließt alle auf einmal. Suchst du etwas Bestimmtes, schreib es in das Feld [[Søk i innstillingene]]. Die Suche findet auch ausgeblendete Einstellungen.

## Einen Algorithmus wählen und anpassen {#algoritme}

### Den richtigen Algorithmus finden {#finn}

Drücke [[Velg hva du vil tegne]] und wähle einen Bereich: [[Spiraler, kurver og 3D]], [[Geometriske mønstre]], [[Organiske mønstre]], [[Natur og kultur]], [[Foto til tegning]], [[Kart og landskap]], [[Pensel og maling]] oder [[Tekst, kalender og lyd]]. Dann werden die Algorithmen des Bereichs mit je einem Bild gezeigt. Die Knöpfe oben zeigen nur eine Gruppe auf einmal. Die Suche findet Algorithmen nach dem Namen oder danach, was sie machen. Die Favoriten und die zuletzt verwendeten stehen unter den Bereichen. Der Knopf [[🏠 Hovedside]] über der Zeichnung bringt dich immer zurück zur Übersicht. [Alle Algorithmen](#alle) sind zusammen mit Beispielbildern zu sehen.

| Du möchtest | Probiere |
|---|---|
| Eine ruhige, mathematische Figur | [[gen:mathCurves]], [[gen:harmonograph]], [[gen:spirograph]] |
| Ein Muster, das das Blatt füllt | [[gen:truchet]], [[gen:celticKnot]], [[gen:voronoi]] |
| Etwas Organisches | [[gen:flowField]], [[gen:differentialGrowth]], [[gen:phyllotaxis]] |
| Jahresringe in einem Baumstamm oder einem Brett | [[gen:wood]] |
| Die Jahresringe eines Stamms oder Bretts, das du fotografiert hast | [[gen:wood]] |
| Ein Baum nach Art, oder ein Baum, gegen den Himmel fotografiert | [[gen:treeCrown]] |
| Ein Spinnennetz, mit oder ohne Tau | [[gen:spiderWeb]] |
| Ein Blatt mit allen Adern | [[gen:leafVeins]] |
| Trockene Pflanzen, Dolden und Samenkapseln | [[gen:seedHeads]] |
| Scheiben von Zwiebel und Rotkohl | [[gen:bulbCut]] |
| Zapfen mit Spiralen | [[gen:cones]] |
| Risse in Lehm, Eis und Eisblumen | [[gen:cracks]] |
| Pflastersteine in Bögen und Fächern | [[gen:cobbles]] |
| Stein: Gneis, Marmor und Granit | [[gen:stone]] |
| Ringe, Wellen und Spiegelung im Wasser | [[gen:water]] |
| Gänge von Borkenkäfern | [[gen:beetleTracks]] |
| Flechten auf Stein | [[gen:lichen]] |
| Muscheln, Schnecken und Nautilus | [[gen:shells]] |
| Tusche auf Wasser in Ringen, wie Suminagashi | [[gen:suminagashi]] |
| Federn von Vögeln und gefiederten Dinosauriern | [[gen:feathers]] |
| Skelette, Schädel und Fossilien | [[gen:skeletons]] |
| Seeigel, Sanddollars und Seesterne | [[gen:seaUrchins]] |
| Ein Foto als Zeichnung | [[gen:photoSketch]], [[gen:stippling]], [[gen:crossHatching]] |
| Eine Karte von einem Ort, den du kennst | [[gen:topoContours]], [[gen:streetMap]], [[gen:circleMap]] |
| Text, Brief oder Karte | [[gen:textFrame]] |
| Etwas zum Malen mit dem Pinsel | [[gen:brushStrokes]], [[gen:paintFromImage]] |

### Mit den Reglern anpassen {#glidebrytere}

- Die Regler gehen von wenig (links) bis viel (rechts).
- Drücke auf die Zahl, um einen Wert einzugeben. Er darf auch außerhalb des Reglerbereichs liegen.
- ⚠ unter einer Einstellung bedeutet, dass der Wert die Berechnung aufwendig macht.
- ☆ neben einer Einstellung sammelt sie unter [[★ Favoritter]].
- [[↶ Angre]] geht einen Schritt zurück, ↷ geht wieder vor, und [[⟲ Nullstill]] setzt alles auf den Anfang zurück. Auch das Zurücksetzen lässt sich rückgängig machen.

### Der Würfel und der Seed {#seed}

Viele Algorithmen arbeiten mit Zufall, und du kannst ihn auf zwei Arten steuern:

- **Der Würfel** ([[🎲 Tilfeldig design]]) wählt neue Einstellungen. Was du mit 🔒 gesperrt oder selbst geändert hast, bleibt erhalten. [[Glem mine endringer]] gibt es wieder frei, außer dem, was gesperrt ist.
- **Der Seed** ist die Zahl, mit der der Zufall beginnt. Eine neue Zahl ergibt eine neue Variante im gleichen Stil. Gleicher Seed und gleiche Einstellungen ergeben immer genau die gleiche Zeichnung.

Manche Algorithmen sind reine Mathematik oder folgen einem Bild. Dort ändert der Seed nichts, und das Programm weist darauf hin.

### Zwei Varianten vergleichen {#sammenlign}

Drücke auf [[⇄ Sammenlign]], um die Zeichnung als Variante A aufzuheben. Ändere etwas und drücke noch einmal, um A und die neue Variante nebeneinander zu sehen. Dann wählst du, welche du verwenden willst.

### Mehrere Zeichnungen übereinanderlegen {#lagstabel}

1. Mach die erste Zeichnung.
2. Drücke auf [[+ Legg til lag oppå]] und wähle einen neuen Algorithmus.
3. Drücke auf eine Ebene in der Liste, um sie zu bearbeiten. Das Kästchen schaltet die Ebene ein und aus.
4. Unter [[Plassering på arket]] lässt sich jede Ebene verschieben, drehen und verkleinern, sodass mehrere Designs nebeneinander stehen können.

Jede Ebene bekommt in der Datei eine eigene Ebenennummer und kann mit einem eigenen Stift geplottet werden. Ist **[[Behold forrige algoritme som lag når du bytter]]** angekreuzt, wird ein neuer Algorithmus darübergelegt, statt den alten zu ersetzen.

### Tipps zu einigen Algorithmen {#tips}

- **[[gen:celticKnot]]:** Wähle zuerst einen [[Stil]]. Drücke unter der Zeichnung auf [[✂ Endre knuten]] und dann auf eine Kreuzung, um sie in eine Kehre zu verwandeln. Drücke noch einmal, um es rückgängig zu machen.
- **[[gen:spaceFilling]]:** Beginne mit wenigen Stufen. Jede Stufe macht die Linie viel länger.
- **[[gen:wood]]:** Wähle zuerst [[Treslag]] und [[Detaljgrad]]. Mit [[Kreativt: fyll valgte deler med mønster]] kannst du zum Beispiel nur das Kernholz füllen. Erhöhe [[Minste avstand mellom linjene (mm)]], wenn die Tinte ineinanderläuft. Mit [[Snitt]] wählst du Hirnholz oder Brett. Beim Brett steuern [[Lengde på buene]] und [[Avstand fra margen]] das Fladermuster, und die Jahresringe biegen sich um die Äste. [[Stående årringer (skåret gjennom margen)]] ergibt gerade Linien, bei Eiche und Buche mit Spiegeln. Unter [[Tørkesprekker]] kannst du die Jahresringe unterbrechen lassen, und [[Etikett med latinsk navn og antall årringer]] schreibt den Namen unten auf das Blatt.
- **[[gen:wood]] von einem Foto:** Wähle [[Leses fra et foto]] unter [[Årringene kommer fra]] und lade ein Foto von Hirnholz hoch, gerade von oben bei gleichmäßigem Licht aufgenommen. Das Programm findet Mark, Rinde und Jahresringe und zeigt, wie deutlich sie sind. Sitzt das Mark falsch, drücke [[◎ Marg]] auf der Zeichnung und tippe in seine Mitte. Mit [[◌ Bark]] setzt du Punkte knapp innerhalb der Rinde. Ziehe [[Foto / tegning]], um Bild und Zeichnung zu vergleichen. Wähle unter [[Les årringene i]] den blauen Kanal, wenn die Ringe schwach sind. Zeigt das Bild ein Brett, wähle das unter [[Bildet viser]]. Dann werden die Jahresringe entlang der Fasern verfolgt, auch um Äste herum. Mit [[Jevne linjer langs fibrene]] sehen auch schwach gezeichnete Hölzer gut aus. Unter [[Tegningen viser]] wählst du, ob nur das Foto gezeichnet wird oder ob das Holz in einem fiktiven Teil weitergeht. Der fiktive Teil verwendet die Ringbreiten aus dem Foto und liegt in eigenen Ebenen. Ziehe [[Fra virkelighet til fantasi (%)]], um ihn wilder zu machen.
- **[[gen:treeCrown]]:** Wähle [[Art]], und es wächst ein Baum mit der Kronenform und den Ästen dieser Art. [[Variant av trærne]] ergibt einen neuen Baum derselben Art, und [[Fra virkelighet til fantasi (%)]] ergibt Locken, Kanten oder einen sich drehenden Stamm. Mit [[Legg til]] bekommt der Baum Blätter, Wurzeln oder Ringe in einer eigenen Ebene. Wähle [[Leses fra et foto]] unter [[Treet kommer fra]], um dein eigenes Bild eines Baums vor hellem Himmel zu verwenden. Bei [[Tegn treet som]] ergibt Astwerk eine Linie pro Ast und eine Kontur für den Stamm, passend für Bäume ohne Blätter. Silhouette ergibt einen geschlossenen Umriss mit Lichtöffnungen, passend für Bäume mit Blättern und für Schneidemaschinen. Fülle die Silhouette mit [[Fyll i treet]]. [[Detaljnivå]] reicht von der Hauptform bis zu allen Zweigen. Unter [[Tegningen viser]] können die Zweige weiterwachsen, oder der Baum bekommt Blätter, Wurzeln oder Ringe in eigenen Ebenen.
- **[[gen:spiderWeb]]:** Wähle [[Art]], dann wird das Netz so gezeichnet, wie diese Spinne es baut. [[Duggdråper]] setzt Tau in einer eigenen Ebene auf die Fäden, und [[Vind og slitasje]] macht Löcher. [[Fra virkelighet til fantasi (%)]] macht aus dem Netz Bögen, eine Blume, einen Stern oder einen Wirbel. Steht [[Nettet kommer fra]] auf Foto, werden Speichen, Fangfaden und Tropfen aus deinem eigenen Bild gelesen. Fotografiere direkt von vorn vor dunklem Hintergrund.
- **[[gen:leafVeins]]:** [[Detaljnivå]] bestimmt, ob nur die Hauptader gezeichnet wird oder auch die Seitenadern, die Queradern und das feine Netz. Mehrere Blätter können in Reihen, verstreut, in einem Kranz oder an einem Zweig liegen. Steht [[Bladet kommer fra]] auf Foto, werden die Adern deines eigenen Blattes gelesen. Halte das Blatt beim Fotografieren gegen das Licht. Farne wählst du unter [[Art]]. [[Hvor utrullet bregna er (%)]] rollt die Spitze ein wie bei einem jungen Farn, und [[Vis undersiden med sporehoper]] zeichnet die Sporen in einer eigenen Ebene. [[Naturlige ulikheter (%)]] macht jedes Blatt zu einem eigenen Exemplar, und [[Gnag og hull (%)]] ergibt abgenutzte Blätter. Mit [[Fra virkelighet til fantasi (%)]] wählst du auch [[Fantasien går mot]]: Rollen, Stacheln, Krausen oder tiefe Lappen.
- **[[gen:seedHeads]]:** Wähle [[Art]] und [[Antall planter]], und lass sie vom [[Vind]] biegen. Die Stängel sind einfache Linien, Samen und Kapseln sind geschlossene Formen, die gefüllt werden können. [[Når noe går foran noe annet]] legt fest, ob das Dahinterliegende verdeckt oder gezeigt wird. [[Dråper]] setzt Tau oder Raureif auf die Enden. Eigene Fotos funktionieren am besten vor hellem Himmel oder Schnee.
- **[[gen:bulbCut]]:** Wähle [[Snitt]]: Rotkohl, Zwiebel oder Lauch, längs oder quer geschnitten. [[Folder (%)]] steuert, wie stark sich die Blätter kräuseln, und [[Vekstpunkter i løken]] gibt mehrere Triebe mit Ringen um jeden. Läuft die Tinte zusammen, erhöhe [[Minste avstand mellom linjene (mm)]]. Kommt der Schnitt aus einem Foto ([[Snittet kommer fra]]), werden die Schichten deines eigenen Schnitts gelesen. Wische die Feuchtigkeit ab und fotografiere gerade von oben.
- **[[gen:cones]]:** Wähle [[Art]] und ziehe an [[Hvor åpen kongla er (%)]]. Mit 90° bei [[Se kongla fra (0° = siden, 90° = stilken)]] siehst du die Schuppen als Rosette. [[Naturlige ulikheter (%)]] macht die Schuppen verschieden, und unter „Form des Zapfens“ lässt sich der Zapfen biegen, ungleich öffnen und Schuppen verlieren. [[Fantasien går mot]] ergibt Locken, Blütenblätter, Stacheln oder einen verdrehten Zapfen. [[Tegn spiralene]] zeigt die kreuzenden Spiralen, zum Beispiel 8 in die eine und 13 in die andere Richtung. [[Fyll i skjellene]] kann jede zweite Spirale füllen. Eigene Fotos gelingen am besten mit einem Zapfen vor ruhigem Hintergrund.
- **[[gen:cracks]]:** Unter [[Slags]] wählst du trockenen Lehm, Eis oder Eisblumen am Fenster. [[Ganger leira har vært våt og tørr]] ändert die Kreuzungen: beim ersten Mal rechte Winkel, nach mehreren Runden Sechsecke. Steht [[Bredde på sprekkene (mm)]] auf 0, wird jeder Riss als eine Linie gezeichnet. Kommen die Risse aus einem Foto ([[Sprekkene kommer fra]]), kannst du wählen, ob die Risse als Linien oder die Schollen als geschlossene Formen gezeichnet werden.
- **[[gen:cobbles]]:** Wähle [[Leggemønster]] und [[Bredde på steinene (mm)]]. [[Slitte hjørner (%)]] lässt die Steine alt aussehen, und [[Gress i fugene (%)]] setzt kleine Büschel in eine eigene Ebene. Ziehe an [[Fra virkelighet til fantasi (%)]], damit sich die Steine nach oben hin auflösen. Eigene Fotos gerade von oben bei flachem Seitenlicht aufnehmen.
- **[[gen:stone]]:** Unter [[Slags stein]] wählst du Gneis, Quarzadern, glatten Fels, Marmor, Granit oder Kieselsteine. Im Gneis steuert [[Folder (%)]], wie stark sich die Lagen biegen, und [[Antall øyne av feltspat]] fügt große Kristalle ein. [[Fyll]] gibt den dunklen Lagen Ton. In eigenen Fotos von gebändertem Stein werden die Grenzen zwischen Hell und Dunkel gelesen; für Marmor wählst du Adern unter [[Tegn det som er lest, som]].
- **[[gen:water]]:** Unter [[Vannet viser]] wählst du Ringe von Tropfen, Kräuselwellen, eine Spiegelung oder das Lichtmuster am Grund. Wo sich Ringe treffen, addieren sich die Wellen. In der Spiegelung löst [[Uro i vannet (%)]] die Stämme stärker auf. [[Fyll]] schraffiert die Wellenberge. Eigene Fotos wirken am besten, wenn das Wasser deutliche helle und dunkle Felder hat.
- **[[gen:beetleTracks]]:** Unter [[Slags barkbille]] wird die Art gewählt. Jede hat ihr eigenes Muster: Stern, Spazierstock, Möwe oder Fächer. [[Lengde på larvegangene (%)]] und [[Antall larver (%)]] machen das Muster dichter. Stufe 4 zeichnet auch die Holzfasern, auf einer eigenen Ebene. Eigene Fotos gerade auf die Rinde und in flachem Seitenlicht aufnehmen.
- **[[gen:lichen]]:** Unter [[Slags lav]] stehen Landkartenflechte, Ringflechte und Blattflechte zur Wahl. [[Hvor mye av steinen som er dekket (%)]] bestimmt, ob die Flecken zu einer Karte zusammenwachsen. [[Bredde på den svarte kanten (mm)]] macht die Grenzen dicker. Geschlossene Flecken lassen sich mit [[Fyll]] füllen.
- **[[gen:shells]]:** Unter [[Slags skjell]] wird die Art gewählt, oder verschiedene Muscheln auf einem Blatt. [[Alder (%)]], [[Bredde (%)]] und [[Slitt av havet (%)]] ergeben natürliche Unterschiede, und [[Slags fantasi]] ergibt Stacheln, lose Spiralen und gekräuselte Ränder. Mit [[Skyggelegging]] lässt sich die Lichtquelle frei verschieben: „☀ Licht“ auf der Zeichnung drücken. [[Plassering]] legt sie in Reihen oder verstreut wie am Strand. [[Antall vekstlinjer]] ergibt einen hellen oder dunklen Ton. Eigene Fotos gelingen am besten mit einer Muschel vor ruhigem Hintergrund.
- **[[gen:suminagashi]]:** Wähle die Anzahl der [[Steder det dryppes blekk]] und [[Blekkringer på hvert sted]]. [[Pust over vannet (%)]] biegt die Ringe, und [[Drag gjennom ringene]] zieht sie aus wie mit einem Haar oder einem Fächer. Die Ringe kreuzen sich nie. Wähle das Foto unter [[Ringene viser]], dann gibt es mehr Striche, wo das Bild dunkel ist.
- **[[gen:feathers]]:** Wähle [[Art]], von Eichelhäher und Waldkauz bis Pfau und Microraptor. [[Plassering]] legt mehrere Federn in Reihen, als Fächer, als Kranz oder verstreut. [[Slitasje og glipper i fanen (%)]] lässt die Feder gebrauchter wirken. Unter [[Slags fantasi]] können sich die Enden zu Spiralen rollen, oder die Fahne bekommt Pfauenaugen.
- **[[gen:skeletons]]:** Wähle [[Art]], von Kabeljau und Katze bis Tyrannosaurus, und das ganze Skelett oder einen Teil unter [[Vis]]. [[Myk kroppsholdning (%)]] biegt Hals, Rücken, Schwanz und Beine, und [[Avrundede knokler (%)]] macht die Formen runder. [[Skyggelegging]] ergibt Schatten, und das Licht wird mit „☀ Licht“ auf der Zeichnung verschoben. Unter [[🛠 Alle innstillinger]] lassen sich die Knochen verstreuen und in eine Steinplatte legen, wie ein Fund. Mit [[Slags fantasi]] bekommt das Tier Flügel, mehrere Köpfe oder Stacheln.
- **[[gen:seaUrchins]]:** Wähle [[Art]]. Die Liste enthält Seeigel, Herzigel, einen Sanddollar, Seesterne, Schlangensterne und Seelilien, lebende und fossile. [[Pigger på skallet]] zeigt das Tier mit Stacheln oder als leere Schale. Mit [[Skyggelegging]] lässt sich das Licht bewegen. Unter [[🛠 Alle innstillinger]] wählst du, wie die Schale gesehen wird ([[Skallet sees]]), und kannst Fossilien in eine Steinplatte legen. Mit [[Slags fantasi]] bekommen die Tiere eine andere Zahl von Strahlen, Zweige oder Spiralen.
- **Licht und Schatten in den Naturmustern:** „☀ Licht“ auf der Zeichnung drücken und die Sonne dorthin ziehen, woher das Licht kommen soll. Nahe der Mitte steht das Licht hoch, am Kreis entlang niedrig. Der Schatten bekommt eine eigene Ebene. Er funktioniert für Muscheln und Schnecken, Federn, Skelette, Seeigel und Seesterne, Zapfen, Wintersteher, Zwiebel und Kohl, Pflastersteine, Kiesel, trockenen Lehm, Borkenkäferspuren, Flechten, Blätter, Bäume, Ringe und Kräuselungen im Wasser sowie für eigene Fotos der meisten davon.
- **[[gen:harmonograph]]:** Kleine Änderungen an der Stimmung ergeben ganz neue Figuren.
- **[[gen:landscape]] und die anderen erfundenen Welten:** Wechsle den Seed, bis dir der Ort gefällt. Danach passt du die Details an.
- **[[gen:physarum]] und [[gen:reactionDiffusion]]:** Rechnen lange. Finde den Ausdruck mit wenig Details, und erhöhe die Details zum Schluss.
- **[[gen:jigsaw]] und [[gen:calendar]]:** Können als Ebene über ein anderes Design gelegt werden.
- **[[gen:jigsaw]]:** Wähle eine Form unter [[Form]], dann folgen die Teile der Form: Ihr Rand wird zum Rand des Puzzles, und mehrere Formen ergeben mehrere Puzzles. Wenn du das Design selbst drehst, verschiebst oder skalierst, wird stattdessen das rechteckige Puzzle an der Form abgeschnitten. Drehe und verschiebe die Form deshalb mit ihren eigenen Einstellungen.

## Vom Bild zur Zeichnung {#bilde}

{{shot:image}}

1. Wähle den Bereich [[Foto til tegning]] und einen Algorithmus.
2. Drücke auf das Feld unter [[Bilde]] und wähle ein Bild, oder ziehe das Bild dorthin. Das letzte Bild wird auf deinem Gerät gemerkt.
3. Drücke auf [[✨ Foreslå innstillinger ut fra bildet]]. Das Programm liest das Bild und setzt passende Startwerte. Unter dem Knopf steht, warum, und welche anderen Algorithmen auch passen.
4. Verfeinere das Ergebnis mit den Reglern.
5. Zoome hinein und sieh dir die Striche an, und prüfe oben die Plotzeit.
6. Lade die SVG herunter.

### Den Algorithmus nach dem Bild wählen {#bildevalg}

| Dein Bild | Passende Algorithmen | Vermeide |
|---|---|---|
| Strichzeichnung, Stich oder Handschrift | [[gen:centerline]] | Unscharfe Fotos und Rauschen |
| Porträt oder Motiv in der Bildmitte | [[gen:photoSketch]], [[gen:spiralPortrait]], [[gen:concentricRings]] | Kleine Details weit weg von der Mitte |
| Deutliches Licht und Schatten | [[gen:stippling]], [[gen:halftone]], [[gen:tspArt]] | Grauer Hintergrund mit viel Struktur |
| Weiche Übergänge | [[gen:crossHatching]], [[gen:flowHatching]], [[gen:imageFlow]] | Flaue, graue Bilder |
| Klare Farbflächen oder Logo | [[gen:vectorize]], [[gen:connectedSketch]] | Viele fast gleiche Farben |
| Einfaches Motiv mit dunklen Umrissen | [[gen:stringArt]], [[gen:greedyLines]] | Viele kleine Details |
| Symbol oder kleines Motiv mit wenigen Tönen | [[gen:crossStitch]] | Detailreiche Fotos |

### Ein Foto in mehreren Ebenen ausmalen {#fargelag}

Aus einem Foto kann eine präzise Strichzeichnung mit lockeren Farben darunter werden, eine Ebene pro Farbe.

1. Wähle [[gen:preciseLines]] und lade das Bild.
2. Wähle [[Antall fargelag]] und drücke [[Bygg bildet i lag]]. Die bisherigen Ebenen werden ersetzt. [[↶ Angre]] holt sie zurück.
3. Klicke auf eine Ebene in der Liste, um ihre Einstellungen zu ändern. Das Farbfeld neben dem Namen ändert die Farbe der Ebene, und ↺ holt die Farbe aus dem Bild zurück.
4. Mit ▲ und ▼ änderst du die Reihenfolge. Die unterste Ebene in der Liste wird zuletzt gezeichnet und liegt auf dem Papier oben.

| Du möchtest | Ändere das |
|---|---|
| Mehr oder weniger Details im Strich | [[Hvor mange detaljer]] und [[Fineste detalj (grov ← → fin; mm)]] |
| Lockerere oder strengere Farbe | [[Hvor løst det fargelegges (presist ← → løst)]] |
| Dichtere Farbe | [[Avstand mellom strøkene (mm)]] |
| Farbe, die leicht neben dem Strich liegt | [[Forskyv fargen sidelengs (mm)]] |

Ein scharfes Foto mit gleichmäßigem Hintergrund ergibt das beste Resultat. Plotte helle Farben zuerst und den Strich zuletzt.

### Das Bild vorbereiten {#bildeklar}

Öffne [[Bildejustering (beskjæring, bakgrunn, tone …)]] unter dem Bild.

- **Zuschneiden:** Schneide das Bild auf das Motiv zu, damit es das Blatt füllt.
- **Hintergrund:** [[Fjern bakgrunn (papirtone, skygger)]] hilft, wenn der Hintergrund hell und gleichmäßig ist.
- **Ton:** Dunkle Bereiche bekommen viele Striche. Ist die Zeichnung zu dunkel, erhöhe [[Hvitpunkt: så mye av det lyseste blir helt hvitt|short]]. Ist sie zu blass, erhöhe [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]].
- **Kontrolle:** [[Vis bildet under (kun skjerm)]] zeigt das Foto schwach unter den Strichen. Es kommt nicht mit in die Datei.
- **Umkehren** ergibt weiße Striche auf schwarzem Papier. Nimm dafür einen weißen Gelstift oder einen anderen deckenden Stift.

### Ein schräges Foto entzerren {#rettopp}

Wurde das Foto schräg aufgenommen, unter dem Bild auf [[📐 Rett opp bildet …]] tippen. Die Punkte werden auf dem Foto gesetzt, das Ergebnis erscheint daneben.

1. [[Hva skal rettes opp?]] wählen. [[Skjev flate: sett fire hjørner]] passt für Buchseiten, Rahmen und Böden. [[Rund ting sett fra siden: sett en oval]] passt für Teller, Münzen und Schälchen im Fels.
2. Die Punkte an ihren Platz ziehen. Eine Lupe zeigt die Stelle unter dem Finger. Die Pfeiltasten bewegen den gewählten Punkt in kleinen Schritten.
3. Auf [[Bruk bildet]] tippen. Alle Bildalgorithmen verwenden nun das entzerrte Bild. [[Hent originalbildet]] geht zurück.

Höhe und Breite werden aus der Perspektive berechnet. Bei einem beschnittenen Bild kann das Verhältnis etwas abweichen. Dann hilft [[Høyde i forhold til bredde (%)]] unter [[🛠 Alle innstillinger]].

Dort gibt es außerdem:

- [[Buet flate: sett ni punkter]] für einen leicht gewölbten Felsen oder eine Wand.
- [[Vase eller søyle: brett ut mønsteret]] macht das Muster um eine Vase flach.
- [[Kanten brettet ut til en rett frise]] macht aus einem Tellerrand eine gerade Bordüre. [[Rett bord: legg den i en ring]] macht das Gegenteil.
- [[Dybde på skålen (°)]] und [[Sett midten for seg]] ergeben bei tiefen Schalen und Nahaufnahmen eine genauere Form.

Zu jeder Art gibt es ein Testbild, sodass sie sich ohne eigenes Foto ausprobieren lässt. Das Bild vor dem Radieren oder Malen entzerren, denn beides beginnt danach von vorn.

### Etwas aus dem Bild entfernen {#viskelaer}

Drücke unter der Zeichnung auf [[Viskelær]] und übermale, was weg soll. [[Gjenopprett]] malt es zurück. [[⤡ Krymp til det som er igjen]] schneidet das Bild auf das Motiv zu. Drücke auf [[✓ Ferdig]], wenn du fertig bist. Die Zeichnung wird aus dem radierten Bild neu berechnet.

Möchtest du Striche in der Zeichnung selbst entfernen, nimm [[Visk linjer]] oder [[Fjern hele linjer]] in einem Algorithmus ohne Bild.

### Einen Bereich hervorheben oder abschwächen {#tone}

Wird ein Bereich fast leer oder zu dicht, kannst du darauf malen:

- [[✚ Forsterk]] ergibt mehr Striche oder Punkte, wo du malst.
- [[− Demp]] ergibt weniger.
- [[○ Fjern maling]] entfernt, was du gemalt hast.

Der Algorithmus zeichnet den Bereich im gleichen Stil wie den Rest neu. Stelle unten [[Størrelse]], [[Styrke]] und [[Myk kant]] ein. Auf dem iPad malt der Apple Pencil sofort, während zwei Finger zoomen und verschieben. Das Gemalte bleibt, wenn du den Algorithmus wechselst, verschwindet aber, wenn du ein neues Bild lädst. In [[gen:centerline]] und [[gen:imageTopography]] hat das Werkzeug wenig Wirkung.

### Mittellinie: Strichzeichnungen und Stiche {#midtlinje}

[[gen:centerline]] legt eine Linie in die Mitte jedes Strichs. Wähle zuerst [[Bildetype]], zum Beispiel reine Strichzeichnung, Foto einer Buchseite oder Kupferstich. Der Algorithmus kann auch eine neue Schraffur auf eine eigene Ebene legen:

- Wähle Schraffur oder Kreuzschraffur unter [[Skravering]].
- [[Mengde skravering]] und [[Tonekontrast]] bestimmen, wie dunkel es wird.
- [[Vinkelvariasjon (°)|short]], [[Håndskjelving (mm)|short]] und [[Bue i strøkene]] lassen die Schraffur handgezeichneter wirken. Mit dem Wert 0 wird sie gleichmäßig und mechanisch.

### Kohlezeichnung im Wechsel mit dem Plotter {#kulltegning}

[[gen:charcoalGuide]] macht aus einem Bild dünne Bleistiftstriche. Jeder Strich steht für einen dicken Kohlestrich, den du von Hand darüber zeichnest. Die Zahl am Strich ist der Ton: 1 ist der hellste, und der höchste ist der dunkelste.

1. Probiere den Kohlestift auf einem losen Blatt aus, und stelle [[Bredeste kullstrek (mm)|short]] und [[Smaleste kullstrek (mm)|short]] nach deiner Messung ein.
2. Wähle [[Antall toner eller farger]]. Mit [[Fargede kritt (farger fra bildet)]] ist jede Zahl eine Farbe. Mit [[Detaljer fra bildet (få ← → mange)|short]] wählst du, wie viel von Augen, Kanten und Mustern dabei ist. Mehr Details ergeben mehr kleine Striche.
3. Wähle [[Antall grupper]]. Die kleinsten Striche kommen zuerst, und die Striche einer Gruppe liegen so weit auseinander, wie Platz ist. Die Liste im Panel zeigt den Abstand. Mehr Gruppen ergeben mehr Luft.
4. Wechsle unter der Zeichnung zwischen [[● Kulltegningen]], [[✎ Strekene under]] und [[◐ Begge]]. Drücke [[▶ Tur for tur]], um zu sehen, wie ihr euch abwechselt.
5. Lade die SVG herunter. Jede Gruppe ist eine eigene Ebene. Plotte Ebene 1, fülle die Striche mit Kohle, und plotte die nächste Ebene auf demselben Blatt. Lass das Blatt fest liegen, bis alle Gruppen fertig sind.

Die Kohle erscheint nur auf dem Bildschirm. Die Datei enthält nur die Bleistiftstriche. [[Pause før hver gruppe]] funktioniert in der AxiDraw-Erweiterung. Teste sie auf einem losen Blatt, wenn du einen anderen Plotter benutzt.

### Eine zusammenhängende Linie {#sammenhengende}

[[gen:connectedSketch]] macht aus jeder Farbe im Bild eine Ebene, in der alle Striche zusammenhängen. Das eignet sich für Linienstickerei und zum Plotten fast ohne Stifthebungen.

1. Wähle [[Antall farger fra bildet (lag)]]. Die hellste Farbe gilt als Papier.
2. Stelle [[Minste avstand mellom linjene, i mørke områder (mm)|short]] so ein, dass dunkle Bereiche nicht zu dicht werden, und [[Største avstand mellom linjene, i lyse områder (mm)|short]] so, dass auch helle Bereiche Linien bekommen.
3. Wähle unter [[Trådene går]], ob die Fäden zwischen den Farbflecken den Konturen folgen, versteckt unter dunkleren Farben laufen oder den kürzesten Weg nehmen sollen.
4. Drücke unter der Zeichnung auf [[🧵 Tråder]], um die Fäden gestrichelt und mit Länge zu sehen. Drücke auf einen Faden, um ihn auszuwählen, oder ziehe ihn dorthin, wo er verlaufen soll. Du kannst ihn auch mit einem anderen Fleck verbinden oder entfernen.

Das Panel zeigt, ob jede Ebene eine zusammenhängende Linie ist. Das Ergebnis wird als SVG heruntergeladen. Möchtest du das ganze Bild als eine Linie ohne Kreuzungen, nimm [[gen:tspArt]].

In [[gen:tspArt]] bestimmt [[Finhet (grov ← → fin; mm mellom linjene i det mørkeste)|short]], wie dicht die Linie liegt. Etwa die 1,5-fache Stiftbreite passt oft gut. [[Tydelige kanter og detaljer]] hebt Augen und Konturen hervor. Mit [[✚ Forsterk]] und [[− Demp]] oben in den Einstellungen malst du Teile der Zeichnung kräftiger oder schwächer. Der Rest behält seine Dichte.

## Karten und Touren {#kart}

### Eine Karte machen {#kartlag}

1. Wähle den Bereich [[Kart og landskap]] und einen Kartenalgorithmus.
2. Wähle einen Ort unter [[Område]] im Abschnitt [[Kart]]. Zu den fertigen Gebieten gehören Höhendaten.
3. Öffne [[Område, målestokk, form og pynt]] und stelle Radius oder Maßstab, Form und Beschriftung der Karte ein.
4. Möchtest du einen anderen Ort, suche danach und drücke auf [[Hent kartdata]]. Die Suche umfasst Norwegen, Schweden und Dänemark.

| Karte | Daten, die sie braucht |
|---|---|
| [[gen:topoContours]], [[gen:terrainJoy]], [[gen:reliefMap]], [[gen:riverMap]] | Höhendaten, bei den fertigen Gebieten dabei |
| [[gen:streetMap]], [[gen:figureGround]] | Straßendaten, aus dem Netz oder aus einer Datei |
| [[gen:gpxTrack]] | Eine GPX-Datei von einer Tour |
| [[gen:orienteeringMap]] | Höhendaten. Wege und offenes Land brauchen auch Straßendaten |
| [[gen:seaChart]] | Ein Küstengebiet. Nicht zur Navigation |
| [[gen:worldMap]] | Nichts, alles ist dabei |

### Straßendaten selbst holen {#osm}

Funktioniert [[Hent kartdata]] nicht, kannst du eine Datei herunterladen und verwenden:

1. Gehe zu [openstreetmap.org](https://www.openstreetmap.org/) und finde den Ort.
2. Wähle oben im Menü den Export, und wähle den Bereich bei Bedarf von Hand.
3. Lade die Datei `map.osm` herunter. Ist der Bereich zu groß, wähle einen kleineren oder nimm [overpass-turbo.eu](https://overpass-turbo.eu/).
4. Wähle in Urtica OpenPlot das fertige Gebiet, in dem der Ort liegt, dann bekommst du auch Höhendaten.
5. Drücke auf [[Last opp kartfil (.gpx, .osm, .geojson)]] und wähle die Datei.

In overpass-turbo fügst du diese Abfrage ein, führst sie aus und exportierst das Ergebnis als GeoJSON oder als rohe OSM-Daten. Entferne die Zeile mit `building`, wenn das Gebiet größer als einige Kilometer ist.

```
[out:json][timeout:90];
(
  way["highway"]({{bbox}});
  way["railway"]({{bbox}});
  way["waterway"]({{bbox}});
  way["natural"~"^(water|coastline)$"]({{bbox}});
  relation["natural"="water"]({{bbox}});
  way["leisure"="park"]({{bbox}});
  way["building"]({{bbox}});
);
out geom;
```

### Eine Tour zeichnen {#gpx}

1. Exportiere die Tour als GPX aus deiner Touren-App, zum Beispiel Strava, Garmin Connect oder Komoot.
2. Wähle [[gen:gpxTrack]] und lade die Datei hoch. Die Karte springt zur Tour.
3. Wähle [[Bakgrunn]]: Höhenlinien, Straßen oder Küstenlinie.
4. Schalte [[Høydeprofil nederst]] ein oder aus.

> Schneide Anfang und Ende der Strecke ab, bevor du die Karte teilst, falls die Tour zu Hause begann.

### Eine alte Karte oder ein Luftbild verwenden {#kartbilde}

Wähle [[gen:mapFromImage]] und lade das Bild unter [[Bilde]] hoch. Jede Farbe wird eine Ebene. Schmale Striche werden zu einer Linie, und Flächen bekommen Umriss und Füllung. Landen zwei Dinge in derselben Farbe, erhöhe die Anzahl der Farben. Scanne oder fotografiere genau von oben, ohne Spiegelungen.

### Eigene Daten und QGIS {#qgis}

Mit einer GeoJSON-Datei kannst du Schutzgebiete, Artenfunde oder eigene Orte auf die Karte legen. In QGIS klickst du mit der rechten Maustaste auf die Ebene, exportierst die Objekte als GeoJSON und wählst das Koordinatensystem EPSG:4326 (WGS 84). Bekommst du eine Meldung zu den Koordinaten, ist die Datei vermutlich in UTM gespeichert und muss neu exportiert werden.

Eine fertige Karte aus QGIS kann auch als SVG exportiert und mit [[gen:vectorImport]] geöffnet werden.

| Daten | Quelle |
|---|---|
| Schutzgebiete in Norwegen | [Miljødirektoratet](https://kartkatalog.miljodirektoratet.no/MapService/Details/vern) |
| Artenfunde in Norwegen | [Artskart, Artsdatabanken](https://artskart.artsdatabanken.no/) |
| Höhendaten in Norwegen | [Høyde DTM1, Kartverket](https://data.norge.no/en/datasets/1a7327eb-1fa5-3432-8dea-fc198a5ede13/hoyde-dtm1) |
| Natur und Umwelt in Dänemark | [Danmarks Miljøportal](https://miljoeportal.dk/en/danmarks-miljoeportal-s-systems/arealdata) |

Veröffentliche keine genauen Fundorte seltener Arten. Prüfe die Lizenz jedes Datensatzes, und schreibe die Quelle auf die Karte. Der Quellentext für OpenStreetMap und Höhendaten wird automatisch eingefügt und sollte stehen bleiben, wenn die Karte geteilt oder verkauft wird.

## Sterne, Klang und Morse {#stjerner}

### Der Sternenhimmel an einem bestimmten Tag {#stjernekart}

Wähle [[gen:starMap]] und gib Ort, Datum, Uhrzeit und Zeitzone an. Die Karte zeigt den Himmel so, wie du ihn auf dem Rücken liegend siehst, mit Norden oben und Osten links. Ort und Datum stehen unter der Karte. Alles wird ohne Internet berechnet.

### Einen Klang zeichnen {#lyd}

1. Wähle [[gen:audioWave]].
2. Lade unter [[Lyd]] eine Tondatei hoch, oder drücke auf [[● Ta opp]].
3. Wähle [[Uttrykk]], zum Beispiel Schallwelle, Spirale, Spektrogramm oder Rhythmuspunkte.
4. Wähle mit [[Start (sekunder)|short]] und [[Lengde (sekunder)|short]], welcher Teil des Klangs gezeichnet werden soll.

Klang kann auch Wellen in den Strichen anderer Algorithmen erzeugen. Wähle den Typ Klang unter [[Streker: forstyrrelser, hjørner og noder]].

### Mit Morse schreiben {#morse}

Wähle [[gen:morseCode]] und schreibe den Text. Er kann in Zeilen, Ringen oder einer Spirale stehen. Mit [[🎤 Snakk inn]] kannst du den Text stattdessen sprechen, in Browsern, die das unterstützen. Der Ton wird dann zur Erkennung an den Anbieter des Browsers geschickt.

## Text, Handschrift und Briefe {#tekst}

Das alles findest du in [[gen:textFrame]].

### Einen Text schreiben {#skriv}

Schreibe in das Textfeld und wähle [[Skrift]]. Die eingebauten Schriften haben einen Strich pro Buchstabe und sind für Plotter gemacht. Lege den Text mit [[+ Legg til lag oppå]] über ein anderes Design.

### Eine eigene Schriftdatei verwenden {#skriftfil}

1. Wähle Schrift aus Datei unter [[Skrift]].
2. Lade eine TTF-, OTF- oder WOFF-Datei unter [[Skrift og håndskrift]] hoch.
3. Wähle [[Fyll i bokstavene]], zum Beispiel parallele Linien. Der Umriss der Buchstaben lässt sich ausschalten.

Verwende nur Schriften, die du benutzen darfst. Schriften mit der SIL Open Font License, zum Beispiel von Google Fonts, dürfen in eigenen Zeichnungen frei verwendet werden.

### Die eigene Handschrift verwenden {#handskrift}

1. Drücke auf [[✍ Tegn din egen håndskrift]].
2. Zeichne jeden Buchstaben mit Finger, Stift oder Maus zwischen die Hilfslinien.
3. Wähle die eigene Handschrift unter [[Skrift]].
4. Möchtest du Schreibschrift, schalte die verbundene Schrift ein. Am schönsten wird es, wenn jeder Buchstabe links an der Grundlinie beginnt und rechts endet.

Lade die Handschrift als Datei herunter, damit du sie sicher aufbewahrst und auf einem anderen Rechner verwenden kannst.

### Briefe, Karten und Umschläge {#brev}

Wähle eine [[Mal]]. Trage Absender, Empfänger und Gruß ein, dann werden sie richtig platziert. Die Felder `{dato}`, `{år}`, `{mottaker}` und `{avsender}` werden durch den Inhalt ersetzt. Umschläge gibt es als Papierformat (C4, C5, C6 und DL) unter [[Papir & layout]].

## Papier, Stift und Farben {#papir}

### Papier wählen {#papirvalg}

Unter [[Papir & layout]] wählst du Format, Hoch- oder Querformat, Ränder und Papierart. Du kannst auch ein eigenes Format in Millimetern eingeben. Die Papierfarbe wird auf dem Bildschirm gezeigt, damit du siehst, wie die Stiftfarben wirken. Das Programm beginnt immer mit einem weißen Blatt.

### Stift wählen {#pennvalg}

Unter [[Penntype, pensel og maling]] wählst du, was im Plotter steckt. Die Wahl setzt passende Werte und gibt Ratschläge. [[Pennetykkelse (mm)]] wählst du unter [[Penn, lag & forhåndsvisning]]. Miss am besten an einem Probestrich.

[[Profil for penn og papir]] merkt sich Papier und Stift zusammen. Wähle ein fertiges Profil oder speichere ein eigenes. Ist die Prüfung eingeschaltet, meldet das Programm, wenn die Striche für den Stift oder das Papier zu dicht liegen.

### Mehrere Farben verwenden {#farger}

1. Erhöhe [[Antall lag]] unter [[Penn, lag & forhåndsvisning]].
2. Wähle für jede Ebene eine Farbe, oder wähle ein fertiges Stiftset.
3. Wähle [[Lagfordeling (hvilken penn tegner hva)]], wenn die Farben anders verteilt werden sollen, zum Beispiel jede zweite Linie oder in Zonen.
4. Schalte [[Registreringsmerker (på hvert lag)]] unter [[Ramme & merker]] ein, wenn die Stifte genau treffen müssen.

Drücke in der Übersicht auf dem Blatt auf eine Ebene, um sie auf dem Bildschirm auszublenden. Die Datei enthält immer alle Ebenen.

[[Fargehjelp]] schlägt Farben vor, die zusammenpassen, holt Farben aus einem Bild und warnt vor Farben, die auf dem Papier schwer zu sehen sind. Helle Farben sollten vor dunklen geplottet werden.

### Eine Farbe im Farbkreis wählen {#fargesirkel}

Drücke auf ein Farbfeld, um den Farbkreis zu öffnen:

- Ziehe im Kreis, um eine Farbe zu wählen, und mach sie mit [[Lysstyrke]] heller oder dunkler.
- Hast du einen Farbcode, schreibe ihn in das Feld [[Fargekode (hex)]].
- Drücke auf [[Kopier farge]], öffne ein anderes Farbfeld und drücke auf [[Lim inn farge]], um dort dieselbe Farbe zu verwenden.
- [[Ferdig]] behält die Farbe, und [[Avbryt]] geht zu der Farbe zurück, die du hattest.

[[Hele designet i én farge]] gibt allen Ebenen dieselbe Farbe. In der SVG-Datei bleiben die Ebenen getrennt.

### Harmonische Proportionen {#proporsjoner}

Unter [[Harmoniske proporsjoner]] kannst du die Zeichnung nach dem Goldenen Schnitt, der Drittelregel und mehreren anderen Regeln platzieren und formen. Die Hilfslinien sind nur auf dem Bildschirm zu sehen. Hier findest du auch [[Symmetri]], womit die Zeichnung gespiegelt oder um die Mitte wiederholt wird.

## Form, Striche und Füllung {#form}

### Das Muster in einer Form zeichnen {#formvalg}

1. Öffne [[Form (avgrens mønsteret)]] und wähle eine Form, zum Beispiel ein Herz, ein Blatt oder ein Wort.
2. Wähle, ob das Muster in der Form, außerhalb oder an beiden Stellen gezeichnet werden soll.
3. Wähle [[Ved formens kant]]: Die Linien können abgeschnitten werden oder umkehren und der Kante folgen.
4. Passe Größe, Drehung und Platzierung an.

Du kannst eine eigene Form aus einer SVG-Datei oder einem Bild verwenden. Eine schwarze Form auf weißem Hintergrund funktioniert am besten. [[Mange former på arket]] ergibt ein Raster oder eine Streuung von Formen.

### Die Striche verändern {#streker}

[[Streker: forstyrrelser, hjørner og noder]] wirkt bei allen Algorithmen.

| Du möchtest | Nimm |
|---|---|
| Eine handgezeichnete Wirkung | Handzittern oder Rauschen unter [[Forstyrrelse 1]] |
| Die ganze Zeichnung verbiegen | Wellen, Wirbel, Linse oder Ringe im Wasser |
| Scharfe Ecken abrunden | [[Avrunding av hjørner]] |
| Eine dickere Linie, als der Stift ergibt | [[Tykkere strek]] |
| Jede Linie doppelt zeichnen | [[Doble og flere streker]] |
| Punkte oder Ringe in die Ecken setzen | [[Noder i streken]] |

Bis zu drei Störungen lassen sich kombinieren. Sie können auf einen Teil des Blatts begrenzt werden.

### Flächen mit Muster füllen {#fyll}

1. Öffne [[Fyll og skravering]] und wähle unter [[Vis]] Design und Füllung oder nur Füllung.
2. Wähle [[Hva fylles]]: die Räume zwischen den Strichen, geschlossene Formen, die Form oder den ganzen Bereich.
3. Wähle [[Fyllmønster]], [[Avstand (mm)]] und [[Vinkel (°)]].
4. Unter [[Tetthet]] kann die Füllung an manchen Stellen dichter werden als an anderen.

Die Füllung bekommt eine eigene Ebene. Geht es langsam, erhöhe [[Minste form som fylles (mm²)]].

Bei [[gen:celticKnot]] kannst du [[Inni båndet]], [[Rommene mellom båndene]] oder beides wählen. Die wichtigsten Optionen stehen auch im Panel des Knotens. Es ist an beiden Stellen dieselbe Füllung, eine Änderung an einer Stelle erscheint also auch an der anderen.

Muster mit eigener Füllung funktionieren genauso, zum Beispiel [[gen:truchet]], [[gen:mondrian]], [[gen:schotter]], [[gen:voronoi]] und [[gen:lowPoly]]. Schalte die Füllung im Panel des Musters ein und klicke auf [[Flere valg for fyllet]], um Luft zum Rand zu lassen, die Dichte zu variieren oder nur einige Felder zu füllen. [[Hva fylles]] steht dann auf [[Mønsterets egne felt (fliser, ruter, celler …)]].

> Der Abstand zwischen den Füllstrichen sollte nicht kleiner sein als die Breite des Stifts. Sonst kann das Papier nass und abgenutzt werden.

## Rahmen, Marken, Signatur und Kopien {#ramme}

- **Rahmen:** Schalte [[Vis ramme]] unter [[Ramme & merker]] ein und wähle [[Rammestil]]. Der Rahmen kann um das Motiv oder entlang der Blattkante liegen.
- **Marken:** Im selben Abschnitt gibt es Schnittmarken, Falzmarken, Löcher für Ringordner, eine Schnittlinie und einen QR-Code mit den Einstellungen. Probiere den QR-Code mit einem Scanner aus, bevor du viel plottest.
- **Signatur:** Schalte [[Skriv signatur i margen]] unter [[Signatur]] ein. `{år}`, `{dato}` und `{seed}` werden ausgefüllt. Du kannst auch deine eigene Unterschrift als SVG hochladen.
- **Mehrere Kopien:** [[Flere kopier på arket]] verteilt die Zeichnung in Reihen und Spalten, zum Beispiel für Karten. Jede Kopie kann gleich oder eine neue Variante sein. Die Schneidemarken liegen auf einer eigenen Ebene.
- **Serie auf einem Blatt:** [[Serie: hver kopi viser]] in [[Flere kopier på arket]] macht für jeden Schritt ein Feld: immer mehr Fantasie, neue Arten, neue Varianten oder neue Detailstufen. Der Name des Schritts steht unter jeder Zeichnung, auf einer eigenen Ebene.
- **Zeichnung harmonisieren:** [[Harmonisering]] in [[Harmoniske proporsjoner]] gibt weichere Kurven, gleichmäßigeres Gewicht und klare Hauptlinien. Zum Vergleichen [[Vis den rå tegningen bak (bare på skjermen)]] einschalten. Mit [[Rå tegning, uendret]] ist alles wie vorher.
- **Kacheln:** [[Lag en flis]] in [[Flere kopier på arket]] macht aus dem Muster eine Kachel, die sich ohne sichtbare Naht wiederholen lässt. Die Anzahl steht in [[Fliser i bredden]]: eine, um die Kachel in einem anderen Programm zu verwenden, mehrere, um sie zusammen zu sehen.
- **Dicke und dünne Striche:** [[Tykkelsen langs streken]] in [[Streker: forstyrrelser, hjørner og noder]] kann dicke Hauptlinien und dünne kleine Striche geben, oder einen Strich, der wie von Hand gezeichnet schwankt. Zuerst [[Strektykkelse (mm, 0 = pennens egen)]] einstellen.
- **Ausstellung:** [[Utstilling og vegg]] unter [[Papir & layout]] bietet Passepartout, optische Mitte und mehrere Tafeln auf demselben Blatt.

## Pinsel und Farbe {#maling}

1. Wähle Pinsel, Pinselstift oder Tauchfeder als [[Penntype]] unter [[Penntype, pensel og maling]].
2. Schalte [[Dypp pennen i kar med maling eller blekk]] ein.
3. Wähle, wie oft der Plotter eintauchen soll. 40 bis 80 mm Strich passen für eine Tauchfeder, 100 bis 250 mm für einen Pinsel mit Aquarellfarbe.
4. Wähle, wo die Näpfe stehen. Sie müssen in Reichweite des Plotters, aber außerhalb der Zeichnung stehen. [[⇲ Gjør plass til karene i margen]] vergrößert den Rand gerade genug.
5. Schalte [[Tegn plasseringen av karene på eget lag]] ein, und plotte diese Ebene zuerst mit Bleistift. Stelle die Näpfe auf die Marken.
6. Probiere es auf einem Testblatt, bevor du gutes Papier nimmst.

Helle Farben werden zuerst gemalt. Du kannst vor jeder Ebene eine Pause verlangen, damit die Farbe trocknen kann. Pause und Geschwindigkeit werden als Codes in den Ebenennamen geschrieben, siehe [Codes in den Ebenennamen](#koder).

**[[gen:paintFromImage]]** teilt ein Bild in wenige Malfarben auf, eine pro Ebene, mit Strichen, die der Form folgen. **[[gen:paintByNumber]]** zeichnet Umrisse und Zahlen, die du selbst ausmalst, oder lässt den Plotter die Flächen malen. Beide liefern einen Farbschlüssel mit Mischhinweisen.

## Den Plot vorbereiten und simulieren {#klargjor}

### Den Plot verkürzen {#optimaliser}

Unter [[Plotter-optimalisering]] ist das Wichtigste von Anfang an eingeschaltet: Doppelte Linien werden entfernt, Linien, die sich treffen, werden verbunden, und die Reihenfolge wird so kurz wie möglich. Lass das eingeschaltet. Dauert der Plot trotzdem lange, probiere Folgendes:

- Wähle weniger Linien oder einen größeren Abstand im Algorithmus.
- Stelle [[Linjer som henger sammen]] auf einen Zug, damit der Stift seltener gehoben wird.
- Wähle die gründliche Variante von [[Sortering]].
- Teile einen langen Plot in mehrere Dateien mit [[Del opp lange plott: høyst minutter per fil (0 = av)|short]].

[[Plottehastighet (mm/s)]] beeinflusst nur die geschätzte Zeit, nicht die Geschwindigkeit des Plotters. Stelle den Wert ein, den du verwendest, dann stimmt die Zeit besser.

### Den Plot vor dem Start ansehen {#simuler}

{{shot:sim}}

Drücke auf [[▶ Simuler]]. Der Punkt zeigt den Stift: rot, wenn er zeichnet, und weiß, wenn er gehoben ist. Unter [[Simulering av plottet]] wählst du Geschwindigkeit, Ebene und Ansicht:

- **Luftbewegungen** zeigen, wo sich der Stift bewegt, ohne zu zeichnen.
- **Tinte auf Papier** zeigt ungefähr, wie der Stift aussehen wird.
- **Die Reihenfolge in Farben** geht von Blau am Anfang bis Rot am Ende.
- **Dichte** zeigt, wo der Stift mehrmals über dieselbe Stelle fährt. Viel Rot bedeutet, dass das Papier nass oder abgenutzt werden kann. Vergrößere den Abstand zwischen den Strichen.

## Herunterladen {#lastned}

| Taste | Knopf | Wofür |
|---|---|---|
| 1 | [[Eksporter SVG]] | Plotten aus Inkscape. Richtige Maße in Millimetern und eine Ebene pro Stift. |
| 2 | [[PDF med innstillinger]] | Archiv. Auf dem Deckblatt steht groß „PDF“, damit du die Datei unter den kleinen Bildern im Ordner leicht findest. Die Zeichnung ist auf Seite 2, danach kommen alle Einstellungen und ein Einstellungscode. |
| 3 | [[PNG]] | Zeigen oder teilen. |

[[Mer ▾]] bietet weitere Formate: PDF nur mit der Zeichnung, eine SVG pro Ebene, G-code, HPGL, DXF und mehrere Dateien zusammen in einer Zip-Datei. Die Einstellungen dafür stehen unter [[Eksport til andre formater]].

Auf iPad und iPhone findest du die Dateien in der App Dateien. Hast du das Programm installiert, öffnet sich das Teilen-Menü, in dem du in Dateien sichern kannst. Firefox öffnet PDFs nach dem Speichern in einem neuen Tab. Das lässt sich in den Einstellungen von Firefox unter Anwendungen und PDF ändern.

### Dem Design einen Namen geben {#navn}

Schreibe einen Namen in das Feld [[Designnavn]] unter der Algorithmusauswahl. Zeichnest du ein keltisches Geflecht und nennst es „Vogel im Wald“, heißen die Dateien `Vogel-im-Wald_keltische-knoten-und-flechtwerk_einfaches-geflecht_v01.svg`, `.pdf` und `.png`. Änderst du das Design, bekommt der nächste Download `v02`. Unter [[Versjoner]] kannst du eine frühere Version zurückholen. Das Bild wird nicht in der Version gespeichert und muss neu geladen werden.

Der Algorithmus steht immer im Dateinamen, ebenso die Art oder der Typ, wenn gewählt. Wird der Name lang, wird alles andere zuerst gekürzt. Füge einen Dateinamen in [[Søk etter algoritme]] ein, um den Algorithmus wiederzufinden.

Ohne Designnamen werden Algorithmus, Typ, Format, Seed, Datum und Uhrzeit verwendet. Unter [[Filnavn]] kannst du eine eigene Vorlage machen.

## Mit iDraw und Inkscape plotten {#plott}

Die Schritte gelten auch für AxiDraw, NextDraw und andere Plotter, die aus Inkscape gesteuert werden.

### Vor dem ersten Plot {#forste}

1. Installiere Inkscape und die Erweiterung, die zum Plotter gehört. Folge der Anleitung des Herstellers.
2. Plotte [[gen:penTest]] mit dem Stift und dem Papier, die du verwenden willst. Siehe [Das Testblatt lesen](#testark).

### Eine Zeichnung plotten {#plottsteg}

1. Wähle in Urtica OpenPlot dasselbe Papierformat wie das Blatt, das du in den Plotter legst.
2. Lade die SVG herunter und öffne die Datei in Inkscape. Prüfe, ob das Dokument die richtige Größe hat.
3. Klebe das Blatt an allen Ecken fest. Bei A3 solltest du auch die Kanten festkleben.
4. Bringe den Stift in die Ausgangsposition, normalerweise oben links.
5. Stelle die Höhe ein. Oben soll der Stift frei über dem Blatt sein, unten soll er es gerade berühren.
6. Öffne die iDraw-Erweiterung. Hat die Zeichnung mehrere Ebenen, wähle den Reiter für Ebenen und gib die Ebenennummer 1 ein.
7. Plotte. Wechsle den Stift, gib die nächste Ebenennummer ein und plotte wieder, ohne das Blatt zu verschieben.

### Geschwindigkeit und Druck {#fart}

Das sind Startwerte. Probiere sie zuerst auf dem Testblatt.

| Stift | Zeichengeschwindigkeit | Hinweis |
|---|---|---|
| Kugelschreiber | 25 bis 40 % | Zu hohe Geschwindigkeit ergibt unterbrochene Striche |
| Fineliner und Gelstift | 30 bis 50 % | 50 bis 100 ms Pause nach dem Absenken ergeben einen saubereren Anfang |
| Pinsel und Tauchfeder | 10 bis 20 % | Langsam absenken und 150 bis 300 ms warten, damit die Farbe fließt |

Bei A3 können lange Bewegungen zum Schwingen führen. Senke die Beschleunigung, wenn die Linien zittern.

### Codes in den Ebenennamen {#koder}

Die Ebenen heißen zum Beispiel `1 Lag 1`. Verwendest du Pause oder Geschwindigkeit pro Ebene, bekommt der Name auch Codes: `!` bedeutet Pause vor der Ebene, und `+S` mit einer Zahl bedeutet Geschwindigkeit in Prozent. Die Codes sind für die AxiDraw-Software gemacht. Es ist nicht bestätigt, dass alle Versionen der iDraw-Erweiterung sie verstehen, also probiere es zuerst mit einem kleinen Blatt mit zwei Ebenen.

### Das Testblatt lesen {#testark}

- **Die Schraffur** zeigt, wie dicht die Linien liegen können, bevor das Papier gesättigt ist. Verwende diesen Abstand in deinen Designs.
- **Die Kreise** sollen rund und geschlossen sein.
- **Spiel:** Striche, die von beiden Seiten kommen, sollen sich auf der Mittellinie treffen.
- **Tintenstart:** Zeigt, ob der Stift bei kurzen Strichen sofort Tinte abgibt.
- **Ausrichtung:** Die Kreuze jedes Stifts sollen übereinander liegen.

## Speichern und teilen {#lagre}

- **Auf dem Gerät speichern:** Schreibe einen Namen unter [[Lagrede oppsett]] und drücke auf [[Lagre]]. Wähle den Eintrag und drücke auf [[Bruk]], um ihn zu laden.
- **Auf einen anderen Rechner übertragen:** Drücke auf [[Eksporter som fil]], und importiere die Datei auf dem anderen Rechner. Eine SVG aus Urtica OpenPlot kann auch importiert werden.
- **Mit anderen teilen:** [[Del lenke]] kopiert einen Link, der das Programm mit denselben Einstellungen öffnet. [[QR-kode (PNG)]] liefert dasselbe als Bild.
- **Einen Code verwenden:** Füge den Einstellungscode aus einer PDF ein und drücke auf [[Bruk koden]].

Gespeichertes liegt nur in dem Browser, den du verwendest. Bewahre Wichtiges auch als Datei auf. Bilder sind in Links und Codes nicht enthalten.

## Andere Maschinen {#maskiner}

Dieser Teil ist experimentell. Teste immer zuerst in der Luft oder an einem Probestück. Wähle [[🛠 Alle innstillinger]] und öffne [[Eksperimentelt: andre makerspace-maskiner]].

| Maschine | Datei | Beachte |
|---|---|---|
| Lasercutter | SVG oder DXF | Schnitte sind rot, Ritzlinien blau. Die Schnittbreite wird im Laserprogramm eingestellt. |
| Vinylschneider | SVG, HPGL oder DXF | Nur geschlossene Formen werden verwendet, damit sich die Folie entgittern lässt. |
| Aufkleber (print and cut) | Zip mit Druck und Schnittlinie | Genug Rand für die Eckmarken. |
| Silhouette Cameo | DXF oder SVG | Die kostenlose Version von Silhouette Studio liest DXF. |
| CNC-Fräse | G-code oder DXF | Jede Ebene kann eine eigene Tiefe haben. |
| Stickmaschine | PES, DST oder EXP. JEF entsteht aus PES, siehe unter der Tabelle | Einfache Strichzeichnungen werden am besten. |

**Stickmaschine von Janome oder Elna:** Diese Maschinen verwenden JEF (`.jef`). Urtica OpenPlot erstellt JEF nicht selbst, aber eine PES-Datei lässt sich kostenlos umwandeln:

1. Lade die Zeichnung als PES herunter.
2. Installiere [Ink/Stitch](https://inkstitch.org/), eine kostenlose Erweiterung für Inkscape.
3. Öffne die PES-Datei in Inkscape und wähle, eine Kopie zu speichern.
4. Wähle JEF als Dateityp. Die Schritte stehen auch [bei Ink/Stitch](https://inkstitch.org/docs/import-export).

Prüfe, ob die Zeichnung in den Stickrahmen passt, und sticke zuerst eine Probe.

Für den umgekehrten Weg öffnet [[gen:vectorImport]] eine Datei aus einer anderen Maschine oder einem Zeichenprogramm und zeichnet sie mit dem Stift. Wandle Text vorher in Pfade um. Steuerst du den Plotter ohne Inkscape, gibt es G-code für GRBL, Marlin und Klipper unter [[Eksport til andre formater]].

## Installieren und ohne Internet verwenden {#installer}

Drücke oben auf [[📲 Installer]]. Dort stehen die Schritte für deinen Browser. Die App bekommt ein eigenes Symbol und funktioniert nach dem ersten Start ohne Internet.

| Gerät | So geht es |
|---|---|
| iPhone und iPad | Öffne die Adresse in Safari, drücke auf den Teilen-Knopf und füge sie zum Home-Bildschirm hinzu |
| Android | Drücke in Chrome auf den Installieren-Knopf |
| Windows, macOS und Linux | Drücke in Chrome oder Edge auf den Installieren-Knopf |
| Mac mit Safari | Füge sie über das Menü Ablage zum Dock hinzu (macOS 14 und neuer) |
| Firefox unter Windows | Füge den Tab über die Adressleiste zur Taskleiste hinzu |
| Firefox unter Mac und Linux | Nimm die Zip-Datei unten |

**Ohne Installation:** Unter [[Installer som app og bruk uten nett]] kannst du das ganze Programm als eine Datei herunterladen und mit einem Doppelklick öffnen. Die Zip-Datei legt auch ein Symbol auf den Schreibtisch. Entpacke sie und lies `LES-MEG.txt`. Unter Linux speicherst du die Datei im persönlichen Ordner.

**Unter macOS 15 und neuer** kann die Installationsdatei beim ersten Mal blockiert werden. Schließe die Meldung, gehe in den Systemeinstellungen zu Datenschutz & Sicherheit und wähle, die Datei trotzdem zu öffnen.

**Ohne Internet** funktionieren die Ortssuche, das Holen von Kartendaten und Kartengebiete, die du noch nicht geöffnet hast, nicht. In der Offline-Datei fehlen ohne Internet auch die fertigen Kartengebiete und das Demobild. Alles andere funktioniert.

**Neue Ausgaben** kommen von selbst, wenn du online bist. Arbeitest du gerade an etwas, fragt das Programm zuerst. Welche Ausgabe du verwendest, steht unten im Panel. Hast du die Offline-Datei heruntergeladen, musst du sie neu herunterladen.

## Datenschutz und Rechte {#personvern}

### Was gesendet wird {#data}

Das Programm hat keine Anmeldung und keine Nachverfolgung. Bilder, Ton, Schriften und Einstellungen bleiben im Browser. Es gibt zwei Ausnahmen:

- Die Ortssuche und [[Hent kartdata]] senden das Suchwort oder den Kartenausschnitt an OpenStreetMap.
- [[🎤 Snakk inn]] kann den Ton je nach Browser an Google, Microsoft oder Apple senden.

### Bevor du eine Datei teilst {#delefil}

Die SVG-Datei enthält die Einstellungen, auch Ortsnamen, Daten und Text, den du geschrieben hast. Schalte [[Lagre innstillingene inne i SVG-filen (kan inneholde steder og tekst du har skrevet)|short]] unter [[Filnavn]] aus, bevor du die Datei öffentlich teilst. Links, QR-Codes und PDFs mit Einstellungen enthalten dieselben Angaben.

Sei vorsichtig mit Karten, Touren und Sternkarten, die zeigen, wo du wohnst, oder die wichtige Daten verraten. [[Glem alt som er lagret på denne enheten]] löscht alles, was das Programm gespeichert hat.

### Bilder, die du verwenden kannst {#rettigheter}

Verwende eigene Bilder oder Bilder, die du benutzen darfst. Eine Plotterzeichnung nach einem Bild gilt als Bearbeitung des Bildes.

| Kennzeichnung | Was sie bedeutet |
|---|---|
| Gemeinfrei (public domain) oder CC0 | Frei verwendbar, auch in Dingen, die du verkaufst |
| CC BY | Verwendbar und verkäuflich, wenn du die Urheberin oder den Urheber nennst |
| CC BY-SA | Wie CC BY, aber die Zeichnung muss unter derselben Lizenz geteilt werden |
| NC | Nicht kommerziell verwendbar |
| ND | Zeichnungen nach dem Bild dürfen nicht geteilt werden |
| © oder keine Kennzeichnung | Du brauchst eine Erlaubnis |

Frage Personen auf dem Bild, bevor du etwas veröffentlichst oder verkaufst. Verwende keine Logos und Marken auf Dingen, die du verkaufst. Das sind allgemeine Hinweise, keine Rechtsberatung.

Gute Fundorte, bei denen du die Lizenz jedes Bildes prüfen musst: [Wikimedia Commons](https://commons.wikimedia.org/), [SMK Open](https://open.smk.dk/), [Rijksmuseum](https://www.rijksmuseum.nl/), [The Met](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access), [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/), [DigitaltMuseum](https://digitaltmuseum.no/) und [Openverse](https://openverse.org/).

Die Zeichnungen, die du machst, gehören dir.

## Fehlersuche {#feil}

| Problem | Probiere das |
|---|---|
| Das Blatt ist leer | Lies die Meldung auf dem Blatt. Manche Algorithmen brauchen ein Bild, eine Kartendatei oder eine Tondatei. Prüfe auch, ob die Ebenen ausgeblendet sind. |
| Die Berechnung dauert lange | Senke Einstellungen mit ⚠, oder drücke auf [[Avbryt]]. Nimm wenig Details, während du ausprobierst. |
| Der Plot dauert zu lange | Siehe [Den Plot verkürzen](#optimaliser). |
| Die Zeichnung ist zu dunkel oder zu dicht | Vergrößere den Abstand zwischen den Linien, oder nimm [[− Demp]] für den Bereich. |
| Helle Bereiche bleiben leer | Nimm [[✚ Forsterk]], oder erhöhe [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]]. |
| Der Hintergrund kommt mit | Schalte [[Fjern bakgrunn (papirtone, skygger)]] ein, oder nimm [[Viskelær]]. |
| Die Striche zerfallen in kleine Stücke | Erhöhe [[Hold svake streker sammen]] und [[Lukk glipper opp til (mm)|short]] in [[gen:centerline]]. |
| Viele kleine Flecken | Erhöhe [[Fjern flekker mindre enn (mm²)|short]]. |
| Der Seed ändert nichts | Der Algorithmus arbeitet nicht mit Zufall. Ändere stattdessen die Einstellungen. |
| Auf der Karte fehlen Straßen | Hole Straßendaten, siehe [Straßendaten selbst holen](#osm). |
| Die Zeichnung hat in Inkscape die falsche Größe | Prüfe das Papierformat in beiden Programmen, und ob die Datei beim Import skaliert wurde. |
| Die Farben passen nicht aufeinander | Schalte Passermarken ein, und verschiebe das Blatt zwischen den Ebenen nicht. |
| Der Kugelschreiber beginnt ohne Tinte | Nimm [[Prøvestrek i margen før hvert lag]] oder [[Startsløyfe for kulepenn (mm, 0 = av)|short]]. |
| Das Symbol auf dem Schreibtisch zeigt das Browser-Logo | Folge den Hinweisen unter [[Installer som app og bruk uten nett]]. |

Hast du einen Fehler gefunden, oder fehlt dir etwas? Nimm [[Tilbakemelding]] im Panel, oder schreibe an [urticaopenplot@gmail.com](mailto:urticaopenplot@gmail.com). Der Einstellungscode wird mitgeschickt, damit das Design nachgebaut werden kann.

## Alle Algorithmen {#alle}

Das Programm hat {{count}} Algorithmen in {{groups}} Gruppen. Die Bilder zeigen die Standardeinstellungen.

{{algorithms}}

## Nützliche Werkzeuge {#verktoy}

| Du möchtest | Kostenloses Werkzeug |
|---|---|
| Bilder zuschneiden und Kontrast ändern | [GIMP](https://www.gimp.org/), [Photopea](https://www.photopea.com/) |
| Formen und Unterschrift als SVG | [Inkscape](https://inkscape.org/) |
| Tonaufnahmen kürzen | [Audacity](https://www.audacityteam.org/) |
| 3D-Modelle (STL) | [Tinkercad](https://www.tinkercad.com/), [Printables](https://www.printables.com/) |
| Karten und eigene Kartendaten | [QGIS](https://qgis.org/) |
| Plotterdateien weiterbearbeiten | [vpype](https://github.com/abey79/vpype) |
| Mehr Plotterwerkzeuge finden | [awesome-plotters](https://github.com/beardicus/awesome-plotters) |

## Quellen und Lizenz {#kilder}

Die Algorithmen sind von Grund auf neu geschrieben, bauen aber auf Ideen, Forschung und Kunst von vielen auf. Danke an alle unten Genannten. Das Programm selbst steht unter der Lizenz GPL-3.0 (© 2026 Urtica design). Das Logo von Urtica design und das Symbol von Urtica OpenPlot gehören nicht zur Lizenz.

### Daten und Code von anderen {#datakilder}

{{datacredits}}

### Quellen zu den Algorithmen {#algokilder}

{{credits}}

### Mehr lesen {#litteratur}

{{literature}}
