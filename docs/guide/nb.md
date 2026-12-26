# Brukerveiledning

Urtica OpenPlot lager tegninger som en penplotter kan tegne. Du velger en algoritme, justerer den til du liker resultatet, og laster ned en fil i riktig størrelse. Alt skjer i nettleseren din.

Er du ny, les kapittel 1 og lag den første tegningen. Resten av kapitlene kan leses når du trenger dem. Navn på knapper og innstillinger står med **uthevet skrift** og er de samme som i programmet.

## Lag din første tegning {#start}

1. Åpne [urticadesign.github.io/Urtica_OpenPlot](https://urticadesign.github.io/Urtica_OpenPlot/).
2. Velg språk i menyen 🌐 øverst.
3. Første gang spør programmet hva du vil tegne. Trykk på et område, for eksempel [[Geometriske mønstre]], og så på et bilde. Senere kommer du dit med den grønne knappen [[Velg hva du vil tegne]]. [[gen:mathCurves]] er en fin start.
4. Trykk [[🎲 Tilfeldig design]] noen ganger, til du ser noe du liker.
5. Dra i to eller tre glidebrytere under [[Juster tegningen]] og se hva som skjer på arket.
6. Trykk [[▶ Simuler]] under tegningen for å se hvordan plotteren vil tegne den.
7. Trykk [[Eksporter SVG]]. Filen legger seg blant nedlastingene dine.
8. Åpne filen i Inkscape og plott den. Fremgangsmåten står i [Plott med iDraw og Inkscape](#plott).

> A4-papir og kulepenn er et godt sted å starte.

### Slik er skjermen delt opp {#skjermen}

{{shot:overview}}

| Nr. | Del | Hva du gjør der |
|---|---|---|
| 1 | Start her | Trykk [[Velg hva du vil tegne]] for å velge hva som skal tegnes. 🔍 går rett til søket, og ☆ gjør algoritmen til favoritt. |
| 2 | Innstillinger | Alt som kan justeres. Trykk på en overskrift for å åpne en seksjon. |
| 3 | Arket | Viser tegningen slik den blir på papiret. Den stiplede linjen er margen. |
| 4 | Verktøy på arket | Zoom, simulering, sammenligning og viskelær. Knappene endrer seg etter hvilken algoritme du bruker. |
| 5 | Tall om plottet | Antall linjer og penneløft, meter strek og beregnet plottetid. |
| 6 | Nedlasting | SVG, PDF og PNG. [[Mer ▾]] viser alle formatene. |

Knip med to fingre eller bruk musehjulet for å zoome. [[Hele arket]] viser hele papiret igjen. Dra i skillelinjen mellom panelet og arket for å endre bredden på panelet, og dobbeltklikk på den for å få vanlig bredde tilbake. På mobil står tegningen øverst, og knappen ⇕ endrer høyden på den.

### Enkel eller alle innstillinger {#niva}

Øverst i panelet velger du [[🌱 Enkel]] eller [[🛠 Alle innstillinger]]. Enkel viser de viktigste innstillingene for hver algoritme, og [[Plassering på arket]] med rotasjon, størrelse og flytting. Tegningen er den samme, og ingenting går tapt når du bytter.

Algoritmene i «Natur og kultur» har også [[Kom i gang]] øverst: Trykk på et utgangspunkt, og alle feltene settes for deg. Endre så det du vil. [[🛠 Alle innstillinger]] har de samme feltene som [[🌱 Enkel]], og alle de andre.

Nederst i hver seksjon står det hvor mange innstillinger som er skjult. Trykk der for å vise dem, uten å bytte visning. Finner du ikke en innstilling fra veiledningen, trykk der, søk etter den eller bytt til [[🛠 Alle innstillinger]]. Terningen lar skjulte innstillinger stå, men en ny stil kan ha egne verdier for dem.

Forklaringene er lukket fra start. Trykk på «?» ved navnet på en innstilling for å lese forklaringen, og trykk igjen for å lukke den. Knappen ❔ øverst åpner eller lukker alle på en gang. Leter du etter noe bestemt, skriv det i feltet [[Søk i innstillingene]]. Søket finner også innstillinger som er skjult.

## Velg og juster en algoritme {#algoritme}

### Finn riktig algoritme {#finn}

Trykk [[Velg hva du vil tegne]] og velg et område: [[Spiraler, kurver og 3D]], [[Geometriske mønstre]], [[Organiske mønstre]], [[Natur og kultur]], [[Foto til tegning]], [[Kart og landskap]], [[Pensel og maling]] eller [[Tekst, kalender og lyd]]. Da vises algoritmene i området med et bilde av hver. Knappene øverst viser bare én gruppe om gangen. Søket finner algoritmer etter navn eller etter det de gjør. Favorittene og de sist brukte ligger under områdene. Knappen [[🏠 Hovedside]] øverst over tegningen tar deg alltid tilbake til oversikten. [Alle algoritmene](#alle) vises samlet, med eksempelbilder.

| Du vil ha | Prøv |
|---|---|
| En rolig, matematisk figur | [[gen:mathCurves]], [[gen:harmonograph]], [[gen:spirograph]] |
| Et mønster som fyller arket | [[gen:truchet]], [[gen:celticKnot]], [[gen:voronoi]] |
| Noe organisk | [[gen:flowField]], [[gen:differentialGrowth]], [[gen:phyllotaxis]] |
| Årringer i en trestamme eller en planke | [[gen:wood]] |
| Årringene i en stokk eller planke du har tatt bilde av | [[gen:wood]] |
| Et tre etter art, eller et tre fotografert mot himmelen | [[gen:treeCrown]] |
| Et edderkoppnett, med eller uten dugg | [[gen:spiderWeb]] |
| Et blad med alle nervene | [[gen:leafVeins]] |
| Tørre planter, skjermer og frøkapsler | [[gen:seedHeads]] |
| Skiver av løk og rødkål | [[gen:bulbCut]] |
| Kongler med spiraler | [[gen:cones]] |
| Sprekker i leire, is og rim | [[gen:cracks]] |
| Brostein i buer og vifter | [[gen:cobbles]] |
| Stein: gneis, marmor og granitt | [[gen:stone]] |
| Ringer, bølger og speiling i vann | [[gen:water]] |
| Ganger etter barkbiller | [[gen:beetleTracks]] |
| Lav på stein | [[gen:lichen]] |
| Skjell, snegler og nautil | [[gen:shells]] |
| Blekk på vann i ringer, som suminagashi | [[gen:suminagashi]] |
| Fjær fra fugler og fjærkledde dinosaurer | [[gen:feathers]] |
| Skjeletter, hodeskaller og fossiler | [[gen:skeletons]] |
| Kråkeboller, sanddollar og sjøstjerner | [[gen:seaUrchins]] |
| Et foto som tegning | [[gen:photoSketch]], [[gen:stippling]], [[gen:crossHatching]] |
| Et kart over et sted du kjenner | [[gen:topoContours]], [[gen:streetMap]], [[gen:circleMap]] |
| Tekst, brev eller kort | [[gen:textFrame]] |
| Noe å male med pensel | [[gen:brushStrokes]], [[gen:paintFromImage]] |

### Juster med glidebryterne {#glidebrytere}

- Glidebryterne går fra lite til venstre til mye til høyre.
- Trykk på tallet for å skrive inn en verdi. Den kan også ligge utenfor området til glidebryteren.
- ⚠ under en innstilling betyr at verdien gjør beregningen tung.
- ☆ ved en innstilling samler den under [[★ Favoritter]].
- [[↶ Angre]] går ett steg tilbake, ↷ går fram igjen, og [[⟲ Nullstill]] setter alt tilbake til start. Også nullstilling kan angres.

### Terningen og seed {#seed}

Mange algoritmer bruker tilfeldighet, og du kan styre den på to måter:

- **Terningen** ([[🎲 Tilfeldig design]]) velger nye innstillinger. Det du har låst med 🔒 eller endret selv, beholdes. [[Glem mine endringer]] slipper dem fri igjen, bortsett fra det som er låst.
- **Seed** er tallet som starter tilfeldigheten. Et nytt tall gir en ny variant i samme stil. Samme seed og samme innstillinger gir alltid nøyaktig samme tegning.

Noen algoritmer er ren matematikk eller følger et bilde. Der endrer seed ingenting, og programmet sier fra om det.

### Sammenlign to varianter {#sammenlign}

Trykk [[⇄ Sammenlign]] for å ta vare på tegningen som variant A. Endre noe, og trykk igjen for å se A og den nye ved siden av hverandre. Så velger du hvilken du vil bruke.

### Legg flere tegninger oppå hverandre {#lagstabel}

1. Lag den første tegningen.
2. Trykk [[+ Legg til lag oppå]] og velg en ny algoritme.
3. Trykk på et lag i listen for å redigere det. Avkrysningen slår laget av og på.
4. Under [[Plassering på arket]] kan hvert lag flyttes, roteres og gjøres mindre, så flere design kan stå side om side.

Hvert lag får sitt eget lagnummer i filen og kan plottes med sin egen penn. Med **[[Behold forrige algoritme som lag når du bytter]]** krysset av, legges en ny algoritme oppå i stedet for å erstatte den gamle.

### Tips til noen algoritmer {#tips}

- **[[gen:celticKnot]]:** Velg en [[Stil]] først. Trykk [[✂ Endre knuten]] under tegningen, og trykk på et kryss for å gjøre det til en vending. Trykk en gang til for å angre.
- **[[gen:spaceFilling]]:** Start med få nivåer. Hvert nivå gjør linjen mye lengre.
- **[[gen:wood]]:** Velg [[Treslag]] og [[Detaljgrad]] først. Med [[Kreativt: fyll valgte deler med mønster]] kan du fylle for eksempel bare kjerneveden. Øk [[Minste avstand mellom linjene (mm)]] hvis blekket flyter sammen. Med [[Snitt]] velger du endeved eller planke. I en planke styrer [[Lengde på buene]] og [[Avstand fra margen]] katedralmønsteret, og årringene bøyer seg rundt kvistene. [[Stående årringer (skåret gjennom margen)]] gir rette linjer, og i eik og bøk vises speil. Under [[Tørkesprekker]] kan du la årringene brytes, og [[Etikett med latinsk navn og antall årringer]] skriver navnet nederst på arket.
- **[[gen:wood]] fra foto:** Velg [[Leses fra et foto]] under [[Årringene kommer fra]], og last opp et foto av endeved, tatt rett ovenfra i jevnt lys. Programmet finner margen, barken og årringene, og skriver hvor tydelige de er. Sitter margen feil, trykker du [[◎ Marg]] på tegningen og trykker midt i den. Med [[◌ Bark]] setter du punkter rett innenfor barken. Dra [[Foto / tegning]] for å se bildet mot tegningen. Velg [[Les årringene i]] blå kanal hvis de er svake. Er bildet av en planke, velger du det under [[Bildet viser]]. Da følges årringene langs fibrene, også rundt kvister. Med [[Jevne linjer langs fibrene]] blir også svake treslag pene. Under [[Tegningen viser]] velger du om bare fotoet skal tegnes, eller om veden skal fortsette i en fiktiv del. Den fiktive delen bruker årringbreddene fra fotoet og ligger i egne lag. Dra i [[Fra virkelighet til fantasi (%)]] for å gjøre den villere.
- **[[gen:treeCrown]]:** Velg [[Art]], så vokser det fram et tre med den kroneformen og de greinene arten har. [[Variant av trærne]] gir et nytt tre av samme art, og [[Fra virkelighet til fantasi (%)]] gir krøller, kanter eller en stamme som skrur seg. Med [[Legg til]] får treet blader, røtter eller ringer i eget lag. Velg [[Leses fra et foto]] under [[Treet kommer fra]] for å bruke ditt eget bilde av et tre mot lys himmel. [[Tegn treet som]] greinverk gir én strek per grein og kontur på stammen, og passer trær uten blader. Silhuett gir et lukket omriss med lysåpninger, og passer trær med blader og skjæremaskin. Fyll silhuetten med [[Fyll i treet]]. [[Detaljnivå]] går fra bare hovedformen til alle kvister. Under [[Tegningen viser]] kan kvistene vokse videre, eller treet kan få blader, røtter eller ringer i egne lag.
- **[[gen:spiderWeb]]:** Velg [[Art]], så tegnes nettet slik den edderkoppen bygger det. [[Duggdråper]] legger dugg på trådene i et eget lag, og [[Vind og slitasje]] lager hull. [[Fra virkelighet til fantasi (%)]] gjør nettet om til buer, blomst, stjerne eller virvel. Med [[Nettet kommer fra]] et foto leses eiker, fangtråd og dråper fra ditt eget bilde. Ta det rett forfra mot mørk bakgrunn.
- **[[gen:leafVeins]]:** [[Detaljnivå]] bestemmer om bare hovednerven tegnes, eller også sidenervene, tverrnervene og det fine nettet. Flere blader kan ligge i rader, spredt, i en krans eller på en kvist. Med [[Bladet kommer fra]] et foto leses nervene i ditt eget blad. Hold bladet mot lyset når du tar bildet. Bregner velges under [[Art]]. [[Hvor utrullet bregna er (%)]] ruller spissen sammen som hos en ung bregne, og [[Vis undersiden med sporehoper]] tegner sporene i eget lag. [[Naturlige ulikheter (%)]] gjør hvert blad til sitt eget individ, og [[Gnag og hull (%)]] gir slitte blader. Med [[Fra virkelighet til fantasi (%)]] velger du også [[Fantasien går mot]]: ruller, pigger, krusninger eller dype fliker.
- **[[gen:seedHeads]]:** Velg [[Art]] og [[Antall planter]], og la [[Vind]] bøye dem. Stenglene er enkle streker, mens frø og kapsler er lukkede former som kan fylles. [[Når noe går foran noe annet]] bestemmer om det som er bak, skjules eller vises. [[Dråper]] legger dugg eller rim på endene. Egne foto virker best mot lys himmel eller snø.
- **[[gen:bulbCut]]:** Velg [[Snitt]]: rødkål, løk eller purre, delt på langs eller på tvers. [[Folder (%)]] styrer hvor mye bladene krøller seg, og [[Vekstpunkter i løken]] gir flere skudd med ringer rundt hvert. Flyter blekket sammen, øker du [[Minste avstand mellom linjene (mm)]]. Med [[Snittet kommer fra]] et foto leses lagene i ditt eget snitt. Tørk av fukten og ta bildet rett ovenfra.
- **[[gen:cones]]:** Velg [[Art]], og dra i [[Hvor åpen kongla er (%)]]. Med 90° i [[Se kongla fra (0° = siden, 90° = stilken)]] ser du skjellene som en rosett. [[Naturlige ulikheter (%)]] gjør skjellene forskjellige, og under «Form på kongla» kan kongla bøyes, åpne seg skjevt og miste skjell. [[Fantasien går mot]] gir ruller, kronblader, pigger eller en vridd kongle. [[Tegn spiralene]] viser spiralene som krysser hverandre, for eksempel 8 den ene veien og 13 den andre. [[Fyll i skjellene]] kan fylle annenhver spiral. Egne foto virker best med én kongle mot rolig bakgrunn.
- **[[gen:cracks]]:** Under [[Slags]] velger du tørr leire, is eller rim på vindu. [[Ganger leira har vært våt og tørr]] endrer kryssene: første gang rette vinkler, etter flere runder sekskanter. Settes [[Bredde på sprekkene (mm)]] til 0, tegnes hver sprekk som én strek. Med [[Sprekkene kommer fra]] et foto kan du velge om sprekkene tegnes som streker eller flakene som lukkede former.
- **[[gen:cobbles]]:** Velg [[Leggemønster]] og [[Bredde på steinene (mm)]]. [[Slitte hjørner (%)]] gjør steinene gamle, og [[Gress i fugene (%)]] lager små tuster i et eget lag. Dra i [[Fra virkelighet til fantasi (%)]] for å la steinene løse seg opp mot toppen. Egne foto tas rett ovenfra i lavt lys fra siden.
- **[[gen:stone]]:** Under [[Slags stein]] velger du gneis, kvartsårer, svaberg, marmor, granitt eller rullestein. I gneis styrer [[Folder (%)]] hvor mye lagene bøyer seg, og [[Antall øyne av feltspat]] legger inn store krystaller. Med [[Fyll]] får de mørke lagene tone. I egne foto av båndet stein leses grensene mellom lyst og mørkt; for marmor velger du årer under [[Tegn det som er lest, som]].
- **[[gen:water]]:** Under [[Vannet viser]] velger du ringer etter dråper, krusninger, speiling eller lysmønster på bunnen. Der ringer møtes, legges bølgene sammen. I speilingen gjør [[Uro i vannet (%)]] stammene mer oppløst. Med [[Fyll]] skraveres bølgetoppene. Egne foto virker best når vannet har tydelige lyse og mørke felt.
- **[[gen:beetleTracks]]:** Velg [[Slags barkbille]]. Hver art har sitt eget mønster: stjerne, spaserstokk, måke eller vifte. [[Lengde på larvegangene (%)]] og [[Antall larver (%)]] gjør mønsteret tettere. Med nivå 4 tegnes også fibrene i veden, i et eget lag. Egne foto tas rett mot barken i lavt lys fra siden.
- **[[gen:lichen]]:** Under [[Slags lav]] velger du kartlav, ringlav eller bladlav. [[Hvor mye av steinen som er dekket (%)]] bestemmer om flekkene vokser sammen til et kart. [[Bredde på den svarte kanten (mm)]] gjør grensene tykkere. Lukkede flekker kan fylles med [[Fyll]].
- **[[gen:shells]]:** Velg [[Slags skjell]], eller ulike skjell på samme ark. [[Alder (%)]], [[Bredde (%)]] og [[Slitt av havet (%)]] gir naturlige forskjeller, og [[Slags fantasi]] gir pigger, løse spiraler og krusete kanter. Med [[Skyggelegging]] kan du dra lyskilden dit du vil: trykk «☀ Lys» på tegningen. [[Plassering]] legger dem på rekke eller strødd utover som på en strand. [[Antall vekstlinjer]] gir lys eller mørk tone. Egne foto virker best med ett skjell mot rolig bakgrunn.
- **[[gen:suminagashi]]:** Velg hvor mange [[Steder det dryppes blekk]] og [[Blekkringer på hvert sted]]. [[Pust over vannet (%)]] bøyer ringene, og [[Drag gjennom ringene]] trekker dem ut som med et hårstrå eller en vifte. Ringene krysser aldri hverandre. Velg foto under [[Ringene viser]], så blir det flere streker der bildet er mørkt.
- **[[gen:feathers]]:** Velg [[Art]], fra nøtteskrike og kattugle til påfugl og Microraptor. [[Plassering]] legger flere fjær på rekke, i vifte, i krans eller strødd utover. [[Slitasje og glipper i fanen (%)]] gjør fjæren mer brukt. Under [[Slags fantasi]] kan endene rulle seg til spiraler, eller fanen få påfugløyne.
- **[[gen:skeletons]]:** Velg [[Art]], fra torsk og katt til Tyrannosaurus, og hele skjelettet eller en del under [[Vis]]. [[Myk kroppsholdning (%)]] bøyer nakke, rygg, hale og bein, og [[Avrundede knokler (%)]] gjør formene rundere. [[Skyggelegging]] gir skygge, og lyset flyttes med «☀ Lys» på tegningen. Under [[🛠 Alle innstillinger]] kan knoklene spres og legges i en steinplate, som et funn. Med [[Slags fantasi]] får dyret vinger, flere hoder eller pigger.
- **[[gen:seaUrchins]]:** Velg [[Art]]. Listen har kråkeboller, sjømus, sanddollar, sjøstjerner, slangestjerner og sjøliljer, både nålevende og fossile. [[Pigger på skallet]] viser dyret med pigger eller som et tomt skall. Med [[Skyggelegging]] kan du flytte lyset. Under [[🛠 Alle innstillinger]] kan du velge hvordan [[Skallet sees]], og legge fossiler i en steinplate. Med [[Slags fantasi]] får dyrene andre antall stråler, kvister eller spiraler.
- **Lys og skygge i naturmønstrene:** Trykk «☀ Lys» på tegningen, og dra sola dit lyset skal komme fra. Nær midten står lyset høyt, og langs sirkelen er det lavt. Skyggen får sitt eget lag. Den virker for skjell, fjær, skjeletter, kråkeboller og sjøstjerner, kongler, vinterstander, løk og kål, brostein, rullestein, tørr leire, barkbillespor, lav, blader, trær, ringer og krusninger i vann, og for egne foto av de fleste av dem.
- **[[gen:harmonograph]]:** Små endringer i avstemmingen gir helt nye figurer.
- **[[gen:landscape]] og de andre fiktive verdenene:** Bytt seed til du liker stedet. Etterpå justerer du detaljene.
- **[[gen:physarum]] og [[gen:reactionDiffusion]]:** Regner lenge. Finn uttrykket med lite detalj, og øk detaljen til slutt.
- **[[gen:jigsaw]] og [[gen:calendar]]:** Kan legges som lag oppå et annet design.
- **[[gen:jigsaw]]:** Velg en form under [[Form]], så følger brikkene formen: kanten blir kanten av puslespillet, og flere former gir flere puslespill. Dreier, flytter eller skalerer du selve designet, klippes det firkantede puslespillet av formen i stedet. Bruk derfor innstillingene for formen til å dreie og flytte den.

## Fra bilde til tegning {#bilde}

{{shot:image}}

1. Velg området [[Foto til tegning]] og en algoritme.
2. Trykk på feltet under [[Bilde]] og velg et bilde, eller dra bildet dit. Det siste bildet huskes på enheten din.
3. Trykk [[✨ Foreslå innstillinger ut fra bildet]]. Programmet leser bildet og setter passende startverdier. Under knappen står det hvorfor, og hvilke andre algoritmer som også passer.
4. Finjuster med glidebryterne.
5. Zoom inn og se på strekene, og sjekk plottetiden øverst.
6. Last ned SVG.

### Velg algoritme etter bildet {#bildevalg}

| Bildet ditt | Algoritmer som passer | Unngå |
|---|---|---|
| Strektegning, gravyr eller håndskrift | [[gen:centerline]] | Uskarpe foto og støy |
| Portrett eller motiv midt i bildet | [[gen:photoSketch]], [[gen:spiralPortrait]], [[gen:concentricRings]] | Små detaljer langt fra midten |
| Tydelig lys og skygge | [[gen:stippling]], [[gen:halftone]], [[gen:tspArt]] | Grå bakgrunn med mye struktur |
| Myke overganger | [[gen:crossHatching]], [[gen:flowHatching]], [[gen:imageFlow]] | Flate, grå bilder |
| Klare fargeflater eller logo | [[gen:vectorize]], [[gen:connectedSketch]] | Mange nesten like farger |
| Enkelt motiv med mørke omriss | [[gen:stringArt]], [[gen:greedyLines]] | Mange små detaljer |
| Ikon eller lite motiv med få toner | [[gen:crossStitch]] | Detaljrike foto |

### Fargelegg et foto i flere lag {#fargelag}

Et foto kan bli en presis strektegning med løse farger under, ett lag per farge.

1. Velg [[gen:preciseLines]] og last inn bildet.
2. Velg [[Antall fargelag]] og trykk [[Bygg bildet i lag]]. Lagene du hadde fra før, erstattes. [[↶ Angre]] henter dem tilbake.
3. Trykk på et lag i listen for å endre innstillingene for det. Fargeruten ved siden av navnet bytter farge på laget, og ↺ henter tilbake fargen fra bildet.
4. Bruk ▲ og ▼ for å endre rekkefølgen. Laget nederst i listen tegnes sist og ligger øverst på papiret.

| Du vil ha | Endre dette |
|---|---|
| Flere eller færre detaljer i streken | [[Hvor mange detaljer]] og [[Fineste detalj (grov ← → fin; mm)]] |
| Løsere eller strammere farge | [[Hvor løst det fargelegges (presist ← → løst)]] |
| Tettere farge | [[Avstand mellom strøkene (mm)]] |
| Farge som ligger litt ved siden av streken | [[Forskyv fargen sidelengs (mm)]] |

Best resultat gir et skarpt foto med jevn bakgrunn. Plott lyse farger først og streken til slutt.

### Gjør bildet klart {#bildeklar}

Åpne [[Bildejustering (beskjæring, bakgrunn, tone …)]] under bildet.

- **Beskjær** til motivet, så det fyller arket.
- **Bakgrunn:** [[Fjern bakgrunn (papirtone, skygger)]] hjelper når bakgrunnen er lys og jevn.
- **Tone:** Mørke områder får mange streker. Er tegningen for mørk, øk [[Hvitpunkt: så mye av det lyseste blir helt hvitt|short]]. Er den for blek, øk [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]].
- **Kontroll:** [[Vis bildet under (kun skjerm)]] viser fotoet svakt under strekene. Det kommer ikke med i filen.
- **Inverter** gir hvite streker på svart papir. Bruk da en hvit gelpenn eller en annen dekkende penn.

### Rett opp et skjevt foto {#rettopp}

Er fotoet tatt på skrå, trykk [[📐 Rett opp bildet …]] under bildet. Punktene settes på fotoet, og resultatet vises ved siden av.

1. Velg [[Hva skal rettes opp?]]. [[Skjev flate: sett fire hjørner]] passer til boksider, rammer og gulv. [[Rund ting sett fra siden: sett en oval]] passer til fat, mynter og skålgroper.
2. Dra punktene på plass. En lupe viser stedet under fingeren. Piltastene flytter det valgte punktet litt om gangen.
3. Trykk [[Bruk bildet]]. Alle bildealgoritmene bruker nå det rettede bildet. [[Hent originalbildet]] går tilbake.

Høyde og bredde regnes ut fra perspektivet. Er bildet beskåret, kan forholdet bli litt feil. Rett det da med [[Høyde i forhold til bredde (%)]] under [[🛠 Alle innstillinger]].

Der finnes også:

- [[Buet flate: sett ni punkter]] til et svaberg eller en vegg som buer litt.
- [[Vase eller søyle: brett ut mønsteret]] gjør mønsteret rundt en vase flatt.
- [[Kanten brettet ut til en rett frise]] gjør kanten på et fat til en rett bord. [[Rett bord: legg den i en ring]] gjør det motsatte.
- [[Dybde på skålen (°)]] og [[Sett midten for seg]] gir riktigere form på dype skåler og nærbilder.

Hver måte har et testbilde, så den kan prøves uten eget foto. Rett opp bildet før du bruker viskelær eller pensel, for de begynner på nytt.

### Fjern noe fra bildet {#viskelaer}

Trykk [[Viskelær]] under tegningen og mal over det som skal bort. [[Gjenopprett]] maler det tilbake. [[⤡ Krymp til det som er igjen]] beskjærer bildet til motivet. Trykk [[✓ Ferdig]] når du er klar. Tegningen regnes ut på nytt fra det viskede bildet.

Vil du fjerne streker i selve tegningen, bruk [[Visk linjer]] eller [[Fjern hele linjer]] i en algoritme uten bilde.

### Få fram eller demp et område {#tone}

Blir et område nesten tomt, eller for tett, kan du male på det:

- [[✚ Forsterk]] gir flere streker eller prikker der du maler.
- [[− Demp]] gir færre.
- [[○ Fjern maling]] tar bort det du har malt.

Algoritmen tegner området på nytt i samme stil som resten. Still inn [[Størrelse]], [[Styrke]] og [[Myk kant]] nederst. På iPad maler Apple Pencil med en gang, mens to fingre zoomer og flytter. Malingen følger med når du bytter algoritme, men forsvinner når du laster inn et nytt bilde. I [[gen:centerline]] og [[gen:imageTopography]] har verktøyet liten virkning.

### Midtlinje: strektegninger og gravyrer {#midtlinje}

[[gen:centerline]] legger én linje midt i hver strek. Velg [[Bildetype]] først, for eksempel ren strektegning, foto av bokside eller kobberstikk. Algoritmen kan også legge ny skravering på et eget lag:

- Velg skravering eller kryss-skravering under [[Skravering]].
- [[Mengde skravering]] og [[Tonekontrast]] bestemmer hvor mørkt det blir.
- [[Vinkelvariasjon (°)|short]], [[Håndskjelving (mm)|short]] og [[Bue i strøkene]] gjør skraveringen mer håndtegnet. Med verdien 0 blir den jevn og mekanisk.

### Kulltegning på skift med plotteren {#kulltegning}

[[gen:charcoalGuide]] gjør et bilde om til tynne blyantstreker. Hver strek står for en tykk kullstrek som du tegner over for hånd. Tallet ved streken er tonen: 1 er lysest, og det høyeste er mørkest.

1. Prøv kullstiften på et løst ark, og still [[Bredeste kullstrek (mm)|short]] og [[Smaleste kullstrek (mm)|short]] etter det du måler.
2. Velg [[Antall toner eller farger]]. Med [[Fargede kritt (farger fra bildet)]] er hvert tall en farge. Med [[Detaljer fra bildet (få ← → mange)|short]] velger du hvor mye av øyne, kanter og mønster som blir med. Flere detaljer gir flere små streker.
3. Velg [[Antall grupper]]. De minste strekene kommer først, og strekene i en gruppe ligger så langt fra hverandre som det er plass til. Listen i panelet viser avstanden. Flere grupper gir mer luft.
4. Bytt mellom [[● Kulltegningen]], [[✎ Strekene under]] og [[◐ Begge]] under tegningen. Trykk [[▶ Tur for tur]] for å se hvordan dere bytter på.
5. Last ned SVG. Hver gruppe er et eget lag. Plott lag 1, fyll strekene med kull, og plott neste lag på samme ark. La arket ligge fast til alle gruppene er ferdige.

Kullet vises bare på skjermen. Filen har bare blyantstrekene. [[Pause før hver gruppe]] virker i AxiDraw-utvidelsen. Prøv den på et løst ark om du bruker en annen plotter.

### Én sammenhengende linje {#sammenhengende}

[[gen:connectedSketch]] gjør hver farge i bildet til et lag der alle strekene henger sammen. Det passer til linjebroderi og til plotting nesten uten penneløft.

1. Velg [[Antall farger fra bildet (lag)]]. Den lyseste fargen regnes som papir.
2. Still [[Minste avstand mellom linjene, i mørke områder (mm)|short]] så mørke områder ikke blir for tette, og [[Største avstand mellom linjene, i lyse områder (mm)|short]] så lyse områder også får linjer.
3. Velg under [[Trådene går]] om trådene mellom fargeklattene skal følge konturene, gå skjult under mørkere farger eller ta korteste vei.
4. Trykk [[🧵 Tråder]] under tegningen for å se trådene stiplet, med lengde. Trykk på en tråd for å velge den, eller dra den dit den skal gå. Du kan også koble den til en annen klatt eller fjerne den.

Panelet viser om hvert lag er én sammenhengende linje. Resultatet lastes ned som SVG. Vil du ha hele bildet som én linje uten kryssinger, bruk [[gen:tspArt]].

I [[gen:tspArt]] bestemmer [[Finhet (grov ← → fin; mm mellom linjene i det mørkeste)|short]] hvor tett linjen ligger. Omtrent 1,5 ganger pennens bredde passer ofte. [[Tydelige kanter og detaljer]] får fram øyne og konturer. Med [[✚ Forsterk]] og [[− Demp]] øverst i innstillingene maler du deler av tegningen sterkere eller svakere. Resten beholder tettheten sin.

## Kart og turer {#kart}

### Lag et kart {#kartlag}

1. Velg området [[Kart og landskap]] og en kartalgoritme.
2. Velg et sted under [[Område]] i seksjonen [[Kart]]. Til de ferdige områdene følger det med høydedata.
3. Åpne [[Område, målestokk, form og pynt]] og still inn radius eller målestokk, form og hva som skal skrives på kartet.
4. Vil du ha et annet sted, søk etter det og trykk [[Hent kartdata]]. Søket dekker Norge, Sverige og Danmark.

| Kart | Data det trenger |
|---|---|
| [[gen:topoContours]], [[gen:terrainJoy]], [[gen:reliefMap]], [[gen:riverMap]] | Høydedata, følger med de ferdige områdene |
| [[gen:streetMap]], [[gen:figureGround]] | Gatedata, hentes på nett eller fra en fil |
| [[gen:gpxTrack]] | En GPX-fil fra en tur |
| [[gen:orienteeringMap]] | Høydedata. Stier og åpen mark trenger også gatedata |
| [[gen:seaChart]] | Et kystområde. Ikke til navigasjon |
| [[gen:worldMap]] | Ingenting, alt følger med |

### Hent gatedata selv {#osm}

Virker ikke [[Hent kartdata]], kan du laste ned en fil og bruke den:

1. Gå til [openstreetmap.org](https://www.openstreetmap.org/) og finn stedet.
2. Velg eksport i menyen øverst, og velg området manuelt om nødvendig.
3. Last ned filen `map.osm`. Er området for stort, velg et mindre eller bruk [overpass-turbo.eu](https://overpass-turbo.eu/).
4. Velg det ferdige området som dekker stedet i Urtica OpenPlot, så får du høydedata også.
5. Trykk [[Last opp kartfil (.gpx, .osm, .geojson)]] og velg filen.

I overpass-turbo limer du inn denne spørringen, kjører den og eksporterer resultatet som GeoJSON eller rå OSM-data. Fjern linjen med `building` hvis området er større enn noen få kilometer.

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

### Tegn en tur {#gpx}

1. Eksporter turen som GPX fra turappen din, for eksempel Strava, Garmin Connect eller Komoot.
2. Velg [[gen:gpxTrack]] og last opp filen. Kartet flytter seg til turen.
3. Velg [[Bakgrunn]]: høydekoter, gater eller kystlinje.
4. Slå [[Høydeprofil nederst]] på eller av.

> Klipp bort starten og slutten av sporet før du deler kartet, hvis turen begynte hjemme.

### Bruk et gammelt kart eller et flyfoto {#kartbilde}

Velg [[gen:mapFromImage]] og last opp bildet under [[Bilde]]. Hver farge blir et lag. Smale streker blir én linje, og flater får omriss og fyll. Havner to ting i samme farge, øk antall farger. Skann eller fotografer rett ovenfra, uten gjenskinn.

### Egne data og QGIS {#qgis}

Du kan legge verneområder, artsfunn eller egne steder på kartet med en GeoJSON-fil. I QGIS høyreklikker du laget, eksporterer objektene som GeoJSON og velger koordinatsystemet EPSG:4326 (WGS 84). Får du beskjed om koordinatene, er filen trolig lagret i UTM og må eksporteres på nytt.

Et ferdig kart fra QGIS kan også eksporteres som SVG og åpnes med [[gen:vectorImport]].

| Data | Kilde |
|---|---|
| Verneområder i Norge | [Miljødirektoratet](https://kartkatalog.miljodirektoratet.no/MapService/Details/vern) |
| Artsfunn i Norge | [Artskart, Artsdatabanken](https://artskart.artsdatabanken.no/) |
| Høydedata i Norge | [Høyde DTM1, Kartverket](https://data.norge.no/en/datasets/1a7327eb-1fa5-3432-8dea-fc198a5ede13/hoyde-dtm1) |
| Natur og miljø i Danmark | [Danmarks Miljøportal](https://miljoeportal.dk/en/danmarks-miljoeportal-s-systems/arealdata) |

Ikke publiser nøyaktige steder for sjeldne arter. Sjekk lisensen for hvert datasett, og skriv kilden på kartet. Kildeteksten for OpenStreetMap og høydedata settes inn av seg selv og bør stå på når kartet deles eller selges.

## Stjerner, lyd og morse {#stjerner}

### Stjernehimmelen på en bestemt dag {#stjernekart}

Velg [[gen:starMap]], og sett sted, dato, klokkeslett og tidssone. Kartet viser himmelen slik du ser den når du ligger på ryggen, med nord opp og øst til venstre. Sted og dato skrives under kartet. Alt regnes ut uten nett.

### Tegn en lyd {#lyd}

1. Velg [[gen:audioWave]].
2. Last opp en lydfil under [[Lyd]], eller trykk [[● Ta opp]].
3. Velg [[Uttrykk]], for eksempel lydbølge, spiral, spektrogram eller rytmeprikker.
4. Velg hvilken del av lyden som skal tegnes med [[Start (sekunder)|short]] og [[Lengde (sekunder)|short]].

Lyd kan også lage bølger i strekene til andre algoritmer. Velg typen lyd under [[Streker: forstyrrelser, hjørner og noder]].

### Skriv med morse {#morse}

Velg [[gen:morseCode]] og skriv teksten. Den kan stå i rader, ringer eller en spiral. Med [[🎤 Snakk inn]] kan du si teksten i stedet, i nettlesere som støtter det. Da sendes lyden til leverandøren av nettleseren for å tolkes.

## Tekst, håndskrift og brev {#tekst}

Alt dette finnes i [[gen:textFrame]].

### Skriv en tekst {#skriv}

Skriv i feltet for tekst, og velg [[Skrift]]. De innebygde skriftene har én strek per bokstav og er laget for plotter. Legg teksten oppå et annet design med [[+ Legg til lag oppå]].

### Bruk en egen skriftfil {#skriftfil}

1. Velg skrift fra fil under [[Skrift]].
2. Last opp en TTF-, OTF- eller WOFF-fil under [[Skrift og håndskrift]].
3. Velg [[Fyll i bokstavene]], for eksempel parallelle linjer. Kanten rundt bokstavene kan slås av.

Bruk bare skrifter du har lov til å bruke. Skrifter med SIL Open Font License, for eksempel fra Google Fonts, kan brukes fritt i egne tegninger.

### Bruk din egen håndskrift {#handskrift}

1. Trykk [[✍ Tegn din egen håndskrift]].
2. Tegn hver bokstav mellom hjelpelinjene med finger, penn eller mus.
3. Velg egen håndskrift under [[Skrift]].
4. Vil du ha løkkeskrift, slå på sammenhengende skrift. Det blir finest når hver bokstav begynner ved grunnlinjen til venstre og slutter til høyre.

Last ned håndskriften som fil, så du har den i behold og kan bruke den på en annen maskin.

### Brev, kort og konvolutt {#brev}

Velg en [[Mal]]. Fyll ut avsender, mottaker og hilsen, så plasseres de riktig. Feltene `{dato}`, `{år}`, `{mottaker}` og `{avsender}` byttes ut med innholdet. Konvolutter finnes som papirformat (C4, C5, C6 og DL) under [[Papir & layout]].

## Papir, penn og farger {#papir}

### Velg papir {#papirvalg}

Under [[Papir & layout]] velger du format, stående eller liggende, marger og papirtype. Du kan også skrive inn et eget format i millimeter. Papirfargen vises på skjermen, så du ser hvordan pennefargene virker. Programmet starter alltid med hvitt ark.

### Velg penn {#pennvalg}

Under [[Penntype, pensel og maling]] velger du hva som sitter i plotteren. Valget setter passende verdier og gir råd. [[Pennetykkelse (mm)]] velger du under [[Penn, lag & forhåndsvisning]]. Mål gjerne på en teststrek.

[[Profil for penn og papir]] husker papir og penn sammen. Velg en ferdig profil, eller lagre din egen. Når sjekken er slått på, sier programmet fra hvis strekene ligger for tett for pennen eller papiret.

### Bruk flere farger {#farger}

1. Øk [[Antall lag]] under [[Penn, lag & forhåndsvisning]].
2. Velg en farge for hvert lag, eller velg et ferdig pennesett.
3. Velg [[Lagfordeling (hvilken penn tegner hva)]] hvis fargene skal fordeles på en annen måte, for eksempel annenhver linje eller i soner.
4. Slå på [[Registreringsmerker (på hvert lag)]] under [[Ramme & merker]] hvis pennene må treffe nøyaktig.

Trykk på et lag i oversikten på arket for å skjule det på skjermen. Filen får alltid med alle lagene.

[[Fargehjelp]] foreslår farger som passer sammen, henter farger fra et bilde og sier fra om farger som blir vanskelige å se på papiret. Lyse farger bør plottes før mørke.

### Velg en farge i fargesirkelen {#fargesirkel}

Trykk på et fargefelt for å åpne fargesirkelen:

- Dra i sirkelen for å velge farge, og bruk [[Lysstyrke]] for å gjøre den lysere eller mørkere.
- Har du en fargekode, skriv den i feltet [[Fargekode (hex)]].
- Trykk [[Kopier farge]], åpne et annet fargefelt og trykk [[Lim inn farge]] for å bruke den samme fargen der.
- [[Ferdig]] beholder fargen, og [[Avbryt]] går tilbake til den du hadde.

[[Hele designet i én farge]] gir alle lagene samme farge. Lagene er fortsatt med hver for seg i SVG-filen.

### Harmoniske proporsjoner {#proporsjoner}

Under [[Harmoniske proporsjoner]] kan du plassere og forme tegningen etter det gylne snitt, tredjedelsregelen og flere andre regler. Hjelpelinjene vises bare på skjermen. Her finner du også [[Symmetri]], som speiler eller gjentar tegningen rundt midten.

## Form, streker og fyll {#form}

### Tegn mønsteret inni en form {#formvalg}

1. Åpne [[Form (avgrens mønsteret)]] og velg en form, for eksempel hjerte, blad eller et ord.
2. Velg om mønsteret skal tegnes inne i formen, utenfor eller begge steder.
3. Velg [[Ved formens kant]]: linjene kan klippes, eller snu og følge kanten.
4. Juster størrelse, rotasjon og plassering.

Du kan bruke en egen form fra en SVG-fil eller et bilde. En svart form på hvit bakgrunn virker best. [[Mange former på arket]] gir et rutenett eller en spredning av former.

### Endre strekene {#streker}

[[Streker: forstyrrelser, hjørner og noder]] virker på alle algoritmene.

| Du vil | Bruk |
|---|---|
| Få et håndtegnet preg | Håndskjelving eller støy under [[Forstyrrelse 1]] |
| Bøye hele tegningen | Bølger, virvel, linse eller ringer i vann |
| Runde av skarpe hjørner | [[Avrunding av hjørner]] |
| Få en tykkere linje enn pennen gir | [[Tykkere strek]] |
| Tegne hver linje dobbelt | [[Doble og flere streker]] |
| Sette prikker eller ringer i hjørnene | [[Noder i streken]] |

Opptil tre forstyrrelser kan legges oppå hverandre. De kan begrenses til en del av arket.

### Fyll flater med mønster {#fyll}

1. Åpne [[Fyll og skravering]] og velg design og fyll, eller bare fyll, under [[Vis]].
2. Velg [[Hva fylles]]: rommene mellom strekene, lukkede former, formen eller hele området.
3. Velg [[Fyllmønster]], [[Avstand (mm)]] og [[Vinkel (°)]].
4. Under [[Tetthet]] kan fyllet bli tettere noen steder enn andre.

Fyllet får sitt eget lag. Går det tregt, øk [[Minste form som fylles (mm²)]].

I [[gen:celticKnot]] kan du velge [[Inni båndet]], [[Rommene mellom båndene]] eller begge. De viktigste valgene står også i panelet for knuten. Det er samme fyll begge steder, så en endring det ene stedet vises det andre.

Mønstre med eget fyll virker på samme måte, for eksempel [[gen:truchet]], [[gen:mondrian]], [[gen:schotter]], [[gen:voronoi]] og [[gen:lowPoly]]. Slå på fyllet i panelet for mønsteret, og trykk [[Flere valg for fyllet]] for å gi det luft mot kanten, varierende tetthet eller fylle bare noen av feltene. Da står [[Hva fylles]] på [[Mønsterets egne felt (fliser, ruter, celler …)]].

> Avstanden mellom fyllstrekene bør ikke være mindre enn pennens bredde. Ellers kan papiret bli vått og slitt.

## Ramme, merker, signatur og kopier {#ramme}

- **Ramme:** Slå på [[Vis ramme]] under [[Ramme & merker]], og velg [[Rammestil]]. Rammen kan ligge rundt motivet eller langs arkkanten.
- **Merker:** Samme seksjon har beskjæringsmerker, brettemerker, hull for ringperm, kuttlinje og en QR-kode med innstillingene. Prøv å skanne QR-koden før du plotter mye.
- **Signatur:** Slå på [[Skriv signatur i margen]] under [[Signatur]]. `{år}`, `{dato}` og `{seed}` fylles inn. Du kan også laste opp din egen underskrift som SVG.
- **Flere kopier:** [[Flere kopier på arket]] fordeler tegningen i rader og kolonner, for eksempel til kort. Hver kopi kan være lik eller en ny variant. Skjæremerkene ligger på et eget lag.
- **Serie på ett ark:** [[Serie: hver kopi viser]] i [[Flere kopier på arket]] lager en rute for hvert trinn: mer og mer fantasi, nye arter, nye varianter eller nye detaljnivåer. Navnet på trinnet står under hver tegning, i et eget lag.
- **Harmoniser tegningen:** [[Harmonisering]] i [[Harmoniske proporsjoner]] gir mykere kurver, jevnere tyngde og tydelige hovedlinjer. Slå på [[Vis den rå tegningen bak (bare på skjermen)]] for å sammenligne. Med [[Rå tegning, uendret]] er alt som før.
- **Fliser:** [[Lag en flis]] i [[Flere kopier på arket]] gjør mønsteret om til en flis som kan gjentas uten at skjøten vises. Velg antall i [[Fliser i bredden]]: én for å bruke flisen i et annet program, flere for å se dem sammen.
- **Tykke og tynne streker:** [[Tykkelsen langs streken]] i [[Streker: forstyrrelser, hjørner og noder]] kan gi tykke hovedlinjer og tynne småstreker, eller en strek som varierer som om den er tegnet for hånd. Sett [[Strektykkelse (mm, 0 = pennens egen)]] først.
- **Utstilling:** [[Utstilling og vegg]] under [[Papir & layout]] gir passepartout, optisk midte og flere paneler på samme ark.

## Pensel og maling {#maling}

1. Velg pensel, penselpenn eller dyppepenn som [[Penntype]] under [[Penntype, pensel og maling]].
2. Slå på [[Dypp pennen i kar med maling eller blekk]].
3. Velg hvor ofte plotteren skal dyppe. 40 til 80 mm strek passer til dyppepenn, og 100 til 250 mm til pensel med akvarell.
4. Velg hvor karene står. De må stå innenfor det plotteren når, men utenfor tegningen. [[⇲ Gjør plass til karene i margen]] øker margen akkurat nok.
5. Slå på [[Tegn plasseringen av karene på eget lag]], og plott det laget først med blyant. Sett karene på merkene.
6. Prøv på et testark før du bruker godt papir.

Lyse farger males først. Du kan be om pause før hvert lag, så malingen får tørke. Pausen og farten skrives som koder i lagnavnet, se [Koder i lagnavnene](#koder).

**[[gen:paintFromImage]]** deler et bilde i noen få malingsfarger, én per lag, med strøk som følger formen. **[[gen:paintByNumber]]** tegner omriss og tall som du maler selv, eller lar plotteren male flatene. Begge gir en fargenøkkel med blandingsråd.

## Klargjør og simuler plottet {#klargjor}

### Gjør plottet kortere {#optimaliser}

Under [[Plotter-optimalisering]] er det viktigste slått på fra start: doble linjer fjernes, linjer som møtes slås sammen, og rekkefølgen blir kortest mulig. La det stå på. Tar plottet fortsatt lang tid, prøv dette:

- Velg færre linjer eller større avstand i algoritmen.
- Sett [[Linjer som henger sammen]] til ett strøk, så pennen løftes sjeldnere.
- Velg den grundige utgaven av [[Sortering]].
- Del et langt plott i flere filer med [[Del opp lange plott: høyst minutter per fil (0 = av)|short]].

[[Plottehastighet (mm/s)]] påvirker bare den beregnede tiden, ikke farten på plotteren. Sett den likt det du bruker, så stemmer tiden bedre.

### Se plottet før du starter {#simuler}

{{shot:sim}}

Trykk [[▶ Simuler]]. Prikken viser pennen: rød når den tegner og hvit når den er løftet. Under [[Simulering av plottet]] velger du fart, lag og visning:

- **Luftbevegelser** viser hvor pennen flytter seg uten å tegne.
- **Blekk på papir** viser omtrent hvordan pennen vil se ut.
- **Rekkefølgen i farger** går fra blått først til rødt sist.
- **Tetthet** viser hvor pennen går over samme sted flere ganger. Mye rødt betyr at papiret kan bli vått eller slitt. Øk avstanden mellom strekene.

## Last ned {#lastned}

| Tast | Knapp | Bruk den til |
|---|---|---|
| 1 | [[Eksporter SVG]] | Plotting fra Inkscape. Riktig mål i millimeter og ett lag per penn. |
| 2 | [[PDF med innstillinger]] | Arkiv. Forsiden har «PDF» i stor skrift, så filen er lett å finne blant de små bildene i mappen. Tegningen er på side 2, og deretter kommer alle innstillingene og en innstillingskode. |
| 3 | [[PNG]] | Vise fram eller dele. |

[[Mer ▾]] har flere formater: PDF med bare tegningen, én SVG per lag, G-code, HPGL, DXF og flere filer samlet i en zip. Innstillingene for dem ligger under [[Eksport til andre formater]].

På iPad og iPhone finner du filene i appen Filer. Har du installert programmet, åpnes delingsarket, der du kan arkivere i Filer. Firefox åpner PDF-er i en ny fane etter at de er lagret. Det kan endres i innstillingene i Firefox, under programmer og PDF.

### Gi designet et navn {#navn}

Skriv et navn i feltet [[Designnavn]] under algoritmevalget. Tegner du en keltisk flette og kaller den «Fugl i skog», heter filene `Fugl-i-skog_keltiske-knuter-og-flettverk_enkel-flette_v01.svg`, `.pdf` og `.png`. Når du endrer designet, får neste nedlasting `v02`. Under [[Versjoner]] kan du hente fram en tidligere versjon. Bildet lagres ikke i versjonen og må lastes inn på nytt.

Algoritmen er alltid med i filnavnet, og arten eller typen når den er valgt. Blir navnet langt, forkortes alt annet først. Lim inn et filnavn i [[Søk etter algoritme]] for å finne algoritmen igjen.

Uten designnavn brukes algoritme, type, format, seed, dato og tid. Du kan lage din egen mal under [[Filnavn]].

## Plott med iDraw og Inkscape {#plott}

Fremgangsmåten passer også til AxiDraw, NextDraw og andre plottere som styres fra Inkscape.

### Før første plott {#forste}

1. Installer Inkscape og utvidelsen som følger med plotteren. Følg veiledningen fra produsenten.
2. Plott [[gen:penTest]] med pennen og papiret du skal bruke. Se [Les testarket](#testark).

### Plott en tegning {#plottsteg}

1. Velg samme papirformat i Urtica OpenPlot som arket du legger i plotteren.
2. Last ned SVG og åpne filen i Inkscape. Sjekk at dokumentet har riktig størrelse.
3. Tape arket fast i alle hjørner. På A3 bør du også tape langs kantene.
4. Sett pennen i hjemposisjonen, vanligvis øverst til venstre.
5. Still inn høyden. Med pennen oppe skal den gå klar av arket, og med pennen nede skal den så vidt berøre.
6. Åpne iDraw-utvidelsen. Har tegningen flere lag, velg fanen for lag og skriv lagnummer 1.
7. Plott. Bytt penn, skriv neste lagnummer og plott igjen uten å flytte arket.

### Fart og trykk {#fart}

Dette er startverdier. Prøv dem på testarket først.

| Penn | Tegnefart | Merk |
|---|---|---|
| Kulepenn | 25 til 40 % | For høy fart gir hakkete strek |
| Fineliner og gelpenn | 30 til 50 % | 50 til 100 ms pause etter senking gir jevnere start |
| Pensel og dyppepenn | 10 til 20 % | Senk sakte, og vent 150 til 300 ms så malingen slipper |

På A3 kan lange bevegelser gi svaj. Senk akselerasjonen hvis linjene skjelver.

### Koder i lagnavnene {#koder}

Lagene heter for eksempel `1 Lag 1`. Bruker du pause eller fart per lag, får navnet også koder: `!` betyr pause før laget, og `+S` etterfulgt av et tall betyr fart i prosent. Kodene er laget for AxiDraw-programvaren. Det er ikke bekreftet at alle versjoner av iDraw-utvidelsen forstår dem, så prøv med et lite ark med to lag først.

### Les testarket {#testark}

- **Skraveringen** viser hvor tett linjene kan ligge før papiret blir mettet. Bruk den avstanden i designene dine.
- **Sirklene** skal være runde og lukke seg.
- **Slark:** Streker som kommer fra hver sin side, skal møtes på midtlinjen.
- **Blekkstart:** Viser om pennen gir blekk med en gang på korte streker.
- **Innretting:** Korsene fra hver penn skal ligge oppå hverandre.

## Lagre og del {#lagre}

- **Lagre på enheten:** Skriv et navn under [[Lagrede oppsett]] og trykk [[Lagre]]. Velg oppsettet og trykk [[Bruk]] for å hente det.
- **Flytt til en annen maskin:** Trykk [[Eksporter som fil]], og importer filen på den andre maskinen. En SVG fra Urtica OpenPlot kan også importeres.
- **Del med andre:** [[Del lenke]] kopierer en lenke som åpner programmet med de samme innstillingene. [[QR-kode (PNG)]] gir det samme som bilde.
- **Bruk en kode:** Lim inn innstillingskoden fra en PDF og trykk [[Bruk koden]].

Oppsettene lagres bare i nettleseren du bruker. Ta vare på viktige oppsett som fil. Bilder følger ikke med i lenker og koder.

## Andre maskiner {#maskiner}

Denne delen er eksperimentell. Test alltid i luft eller på en prøvebit først. Velg [[🛠 Alle innstillinger]] og åpne [[Eksperimentelt: andre makerspace-maskiner]].

| Maskin | Fil | Husk |
|---|---|---|
| Laserkutter | SVG eller DXF | Kutt er rødt og rill er blått. Kuttebredden stilles inn i laserprogrammet. |
| Vinylkutter | SVG, HPGL eller DXF | Bare lukkede former tas med, så folien kan lukes. |
| Klistremerker (print and cut) | Zip med trykk og kuttlinje | Marg nok til hjørnemerkene. |
| Silhouette Cameo | DXF eller SVG | Gratisutgaven av Silhouette Studio leser DXF. |
| CNC-fres | G-code eller DXF | Hvert lag kan ha sin egen dybde. |
| Broderimaskin | PES, DST eller EXP. JEF lages via PES, se under tabellen | Enkle linjetegninger blir best. |

**Broderimaskin fra Janome eller Elna:** Disse maskinene bruker JEF (`.jef`). Urtica OpenPlot lager ikke JEF selv, men en PES-fil kan gjøres om gratis:

1. Last ned tegningen som PES.
2. Installer [Ink/Stitch](https://inkstitch.org/), en gratis utvidelse til Inkscape.
3. Åpne PES-filen i Inkscape, og velg å lagre en kopi.
4. Velg JEF som filtype. Fremgangsmåten står også [hos Ink/Stitch](https://inkstitch.org/docs/import-export).

Sjekk at tegningen får plass i broderirammen, og sy en prøve først.

Vil du gå motsatt vei, åpner [[gen:vectorImport]] en fil fra en annen maskin eller et tegneprogram og tegner den med penn. Gjør om tekst til kurver først. Styrer du plotteren uten Inkscape, finnes G-code for GRBL, Marlin og Klipper under [[Eksport til andre formater]].

## Installer og bruk uten nett {#installer}

Trykk [[📲 Installer]] øverst. Der står fremgangsmåten for nettleseren du bruker. Appen får eget ikon og virker uten nett etter første oppstart.

| Enhet | Slik gjør du |
|---|---|
| iPhone og iPad | Åpne adressen i Safari, trykk Del-knappen og legg den til på Hjem-skjermen |
| Android | Trykk på installer-knappen i Chrome |
| Windows, macOS og Linux | Trykk på installer-knappen i Chrome eller Edge |
| Mac med Safari | Legg til i Dock fra Arkiv-menyen (macOS 14 og nyere) |
| Firefox på Windows | Legg fanen til på oppgavelinjen fra adressefeltet |
| Firefox på Mac og Linux | Bruk zip-filen under |

**Uten installering:** Under [[Installer som app og bruk uten nett]] kan du laste ned hele programmet som én fil og åpne den med et dobbeltklikk. Zip-filen lager også et ikon på skrivebordet. Pakk den ut og les `LES-MEG.txt`. Bruker du Linux, lagre filen i hjemmemappen.

**På macOS 15 og nyere** kan installasjonsfilen bli stoppet første gang. Lukk meldingen, gå til Personvern og sikkerhet i Systeminnstillinger og velg å åpne filen likevel.

**Uten nett** virker ikke stedssøk, henting av kartdata og kartområder du ikke har åpnet før. I offline-filen mangler også de ferdige kartområdene og demobildet når du er uten nett. Alt annet virker.

**Nye utgaver** kommer av seg selv når du er på nett. Holder du på med noe, spør programmet først. Utgaven du bruker, står nederst i panelet. Har du lastet ned offline-filen, må du laste den ned på nytt.

## Personvern og rettigheter {#personvern}

### Hva som sendes ut {#data}

Programmet har ingen innlogging og ingen sporing. Bilder, lyd, skrifter og innstillinger blir i nettleseren. Det er to unntak:

- Stedssøk og [[Hent kartdata]] sender søkeordet eller kartutsnittet til OpenStreetMap.
- [[🎤 Snakk inn]] kan sende lyden til Google, Microsoft eller Apple, avhengig av nettleseren.

### Før du deler en fil {#delefil}

SVG-filen inneholder innstillingene, også stedsnavn, datoer og tekst du har skrevet. Slå av [[Lagre innstillingene inne i SVG-filen (kan inneholde steder og tekst du har skrevet)|short]] under [[Filnavn]] før du deler filen offentlig. Lenker, QR-koder og PDF med innstillinger inneholder de samme opplysningene.

Vær forsiktig med kart, turer og stjernekart som viser hvor du bor eller viktige datoer. [[Glem alt som er lagret på denne enheten]] sletter alt programmet husker.

### Bilder du kan bruke {#rettigheter}

Bruk egne bilder, eller bilder du har lov til å bruke. En plottertegning laget fra et bilde regnes som en bearbeidelse av bildet.

| Merking | Hva det betyr |
|---|---|
| Fri (public domain) eller CC0 | Kan brukes fritt, også i ting du selger |
| CC BY | Kan brukes og selges når du navngir opphaveren |
| CC BY-SA | Som CC BY, men tegningen må deles med samme lisens |
| NC | Kan ikke brukes kommersielt |
| ND | Tegninger laget fra bildet kan ikke deles |
| © eller ingen merking | Du må ha tillatelse |

Spør personer på bildet før du publiserer eller selger. Ikke bruk logoer og varemerker på ting du selger. Dette er generelle råd, ikke juridisk rådgivning.

Gode steder å lete, der du må sjekke lisensen for hvert bilde: [Wikimedia Commons](https://commons.wikimedia.org/), [SMK Open](https://open.smk.dk/), [Rijksmuseum](https://www.rijksmuseum.nl/), [The Met](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access), [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/), [DigitaltMuseum](https://digitaltmuseum.no/) og [Openverse](https://openverse.org/).

Tegningene du lager, er dine.

## Feilsøking {#feil}

| Problem | Prøv dette |
|---|---|
| Arket er tomt | Les beskjeden på arket. Noen algoritmer trenger et bilde, en kartfil eller en lydfil. Sjekk også at lagene ikke er skjult. |
| Beregningen tar lang tid | Senk innstillinger merket ⚠, eller trykk [[Avbryt]]. Bruk lite detalj mens du prøver deg fram. |
| Plottet tar for lang tid | Se [Gjør plottet kortere](#optimaliser). |
| Tegningen er for mørk eller for tett | Øk avstanden mellom linjene, eller bruk [[− Demp]] på området. |
| Lyse områder blir tomme | Bruk [[✚ Forsterk]], eller øk [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]]. |
| Bakgrunnen kommer med | Slå på [[Fjern bakgrunn (papirtone, skygger)]], eller bruk [[Viskelær]]. |
| Strekene blir delt opp i små biter | Øk [[Hold svake streker sammen]] og [[Lukk glipper opp til (mm)|short]] i [[gen:centerline]]. |
| Mange små flekker | Øk [[Fjern flekker mindre enn (mm²)|short]]. |
| Seed endrer ingenting | Algoritmen bruker ikke tilfeldighet. Endre innstillingene i stedet. |
| Kartet mangler gater | Hent gatedata, se [Hent gatedata selv](#osm). |
| Tegningen har feil størrelse i Inkscape | Sjekk papirformatet i begge programmene, og at filen ikke er skalert ved import. |
| Fargene treffer ikke hverandre | Slå på registreringsmerker, og ikke flytt arket mellom lagene. |
| Kulepennen starter uten blekk | Bruk [[Prøvestrek i margen før hvert lag]] eller [[Startsløyfe for kulepenn (mm, 0 = av)|short]]. |
| Skrivebordsikonet viser nettleserens logo | Følg rådene under [[Installer som app og bruk uten nett]]. |

Finner du en feil, eller savner du noe? Bruk [[Tilbakemelding]] i panelet, eller skriv til [urticaopenplot@gmail.com](mailto:urticaopenplot@gmail.com). Innstillingskoden legges ved, så designet kan lages på nytt.

## Alle algoritmene {#alle}

Programmet har {{count}} algoritmer i {{groups}} grupper. Bildene viser standardinnstillingene.

{{algorithms}}

## Nyttige verktøy {#verktoy}

| Du skal lage | Gratis verktøy |
|---|---|
| Beskjæring og kontrast i bilder | [GIMP](https://www.gimp.org/), [Photopea](https://www.photopea.com/) |
| Former og underskrift som SVG | [Inkscape](https://inkscape.org/) |
| Kortere lydklipp | [Audacity](https://www.audacityteam.org/) |
| 3D-modeller (STL) | [Tinkercad](https://www.tinkercad.com/), [Printables](https://www.printables.com/) |
| Kart og egne kartdata | [QGIS](https://qgis.org/) |
| Bearbeide plotterfiler videre | [vpype](https://github.com/abey79/vpype) |
| Finne flere plotterverktøy | [awesome-plotters](https://github.com/beardicus/awesome-plotters) |

## Kilder og lisens {#kilder}

Algoritmene er skrevet fra bunnen av, men bygger på ideer, forskning og kunst fra mange. Takk til alle under. Selve programmet har lisensen GPL-3.0 (© 2026 Urtica design). Logoen til Urtica design og ikonet til Urtica OpenPlot er ikke en del av lisensen.

### Data og kode fra andre {#datakilder}

{{datacredits}}

### Kilder til algoritmene {#algokilder}

{{credits}}

### Les mer {#litteratur}

{{literature}}
