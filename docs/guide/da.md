# Brugervejledning

Urtica OpenPlot laver tegninger, som en penplotter kan tegne. Du vælger en algoritme, justerer den, til du kan lide resultatet, og downloader en fil i den rigtige størrelse. Alt sker i din browser.

Er du ny, så læs kapitel 1 og lav den første tegning. Resten af kapitlerne kan læses, når du har brug for dem. Navne på knapper og indstillinger står med **fed skrift** og er de samme som i programmet.

## Lav din første tegning {#start}

1. Åbn [urticadesign.github.io/Urtica_OpenPlot](https://urticadesign.github.io/Urtica_OpenPlot/).
2. Vælg sprog i menuen 🌐 øverst.
3. Første gang spørger programmet, hvad du vil tegne. Tryk på et område, for eksempel [[Geometriske mønstre]], og derefter på et billede. Senere kommer du dertil med den grønne knap [[Velg hva du vil tegne]]. [[gen:mathCurves]] er en god start.
4. Tryk på [[🎲 Tilfeldig design]] nogle gange, til du ser noget, du kan lide.
5. Træk i to eller tre skydere under [[Juster tegningen]], og se, hvad der sker på arket.
6. Tryk på [[▶ Simuler]] under tegningen for at se, hvordan plotteren vil tegne den.
7. Tryk på [[Eksporter SVG]]. Filen lægger sig blandt dine downloads.
8. Åbn filen i Inkscape, og plot den. Fremgangsmåden står i [Plot med iDraw og Inkscape](#plott).

> A4-papir og kuglepen er et godt sted at starte.

### Sådan er skærmen delt op {#skjermen}

{{shot:overview}}

| Nr. | Del | Hvad du gør der |
|---|---|---|
| 1 | Start her | Tryk på [[Velg hva du vil tegne]] for at vælge, hvad der skal tegnes. 🔍 går direkte til søgningen, og ☆ gør algoritmen til favorit. |
| 2 | Indstillinger | Alt, der kan justeres. Tryk på en overskrift for at åbne en sektion. |
| 3 | Arket | Viser tegningen, som den bliver på papiret. Den stiplede linje er margenen. |
| 4 | Værktøjer på arket | Zoom, simulering, sammenligning og viskelæder. Knapperne skifter efter, hvilken algoritme du bruger. |
| 5 | Tal om plottet | Antal linjer og penløft, meter streg og beregnet plottetid. |
| 6 | Download | SVG, PDF og PNG. [[Mer ▾]] viser alle formaterne. |

Knib med to fingre, eller brug musehjulet for at zoome. [[Hele arket]] viser hele papiret igen. Træk i skillelinjen mellem panelet og arket for at ændre panelets bredde, og dobbeltklik på den for at få den normale bredde tilbage. På mobilen står tegningen øverst, og knappen ⇕ ændrer dens højde.

### Enkel eller alle indstillinger {#niva}

Øverst i panelet vælger du [[🌱 Enkel]] eller [[🛠 Alle innstillinger]]. Enkel viser de vigtigste indstillinger for hver algoritme og [[Plassering på arket]] med rotation, størrelse og flytning. Tegningen er den samme, og intet går tabt, når du skifter.

Algoritmerne i «Natur og kultur» har også [[Kom i gang]] øverst: Tryk på et udgangspunkt, og alle felterne sættes for dig. Ændr derefter det, du vil. [[🛠 Alle innstillinger]] har de samme felter som [[🌱 Enkel]], og alle de andre.

Nederst i hver sektion står der, hvor mange indstillinger der er skjult. Tryk dér for at vise dem uden at skifte visning. Finder du ikke en indstilling fra vejledningen, så tryk dér, søg efter den, eller skift til [[🛠 Alle innstillinger]]. Terningen lader skjulte indstillinger være, men en ny stil kan have egne værdier for dem.

Forklaringerne er lukket fra start. Tryk på »?« ved navnet på en indstilling for at læse forklaringen, og tryk igen for at lukke den. Knappen ❔ øverst åbner eller lukker alle på én gang. Leder du efter noget bestemt, så skriv det i feltet [[Søk i innstillingene]]. Søgningen finder også indstillinger, der er skjult.

## Vælg og justér en algoritme {#algoritme}

### Find den rigtige algoritme {#finn}

Tryk på [[Velg hva du vil tegne]], og vælg et område: [[Spiraler, kurver og 3D]], [[Geometriske mønstre]], [[Organiske mønstre]], [[Natur og kultur]], [[Foto til tegning]], [[Kart og landskap]], [[Pensel og maling]] eller [[Tekst, kalender og lyd]]. Så vises algoritmerne i området med et billede af hver. Knapperne øverst viser kun én gruppe ad gangen. Søgningen finder algoritmer efter navn eller efter det, de gør. Favoritterne og de senest brugte ligger under områderne. Knappen [[🏠 Hovedside]] øverst over tegningen fører dig altid tilbage til oversigten. [Alle algoritmerne](#alle) vises samlet, med eksempelbilleder.

| Du vil have | Prøv |
|---|---|
| En rolig, matematisk figur | [[gen:mathCurves]], [[gen:harmonograph]], [[gen:spirograph]] |
| Et mønster, der fylder arket | [[gen:truchet]], [[gen:celticKnot]], [[gen:voronoi]] |
| Noget organisk | [[gen:flowField]], [[gen:differentialGrowth]], [[gen:phyllotaxis]] |
| Årringe i en træstamme eller en planke | [[gen:wood]] |
| Årringene i en stamme eller planke, du har taget billede af | [[gen:wood]] |
| Et træ efter art, eller et træ fotograferet mod himlen | [[gen:treeCrown]] |
| Et edderkoppespind, med eller uden dug | [[gen:spiderWeb]] |
| Et blad med alle nerverne | [[gen:leafVeins]] |
| Tørre planter, skærme og frøkapsler | [[gen:seedHeads]] |
| Skiver af løg og rødkål | [[gen:bulbCut]] |
| Kogler med spiraler | [[gen:cones]] |
| Revner i ler, is og rim | [[gen:cracks]] |
| Brosten i buer og vifter | [[gen:cobbles]] |
| Sten: gnejs, marmor og granit | [[gen:stone]] |
| Ringe, bølger og spejling i vand | [[gen:water]] |
| Gange efter barkbiller | [[gen:beetleTracks]] |
| Lav på sten | [[gen:lichen]] |
| Muslinger, snegle og nautil | [[gen:shells]] |
| Blæk på vand i ringe, som suminagashi | [[gen:suminagashi]] |
| Fjer fra fugle og fjerklædte dinosaurer | [[gen:feathers]] |
| Skeletter, kranier og fossiler | [[gen:skeletons]] |
| Søpindsvin, sanddollars og søstjerner | [[gen:seaUrchins]] |
| Et foto som tegning | [[gen:photoSketch]], [[gen:stippling]], [[gen:crossHatching]] |
| Et kort over et sted, du kender | [[gen:topoContours]], [[gen:streetMap]], [[gen:circleMap]] |
| Tekst, brev eller kort | [[gen:textFrame]] |
| Noget at male med pensel | [[gen:brushStrokes]], [[gen:paintFromImage]] |

### Justér med skyderne {#glidebrytere}

- Skyderne går fra lidt til venstre til meget til højre.
- Tryk på tallet for at skrive en værdi. Den må gerne ligge uden for skyderens område.
- ⚠ under en indstilling betyder, at værdien gør beregningen tung.
- ☆ ved en indstilling samler den under [[★ Favoritter]].
- [[↶ Angre]] går ét trin tilbage, ↷ går frem igen, og [[⟲ Nullstill]] sætter alt tilbage til start. Også en nulstilling kan fortrydes.

### Terningen og seed {#seed}

Mange algoritmer bruger tilfældighed, og du kan styre den på to måder:

- **Terningen** ([[🎲 Tilfeldig design]]) vælger nye indstillinger. Det, du har låst med 🔒 eller selv ændret, bevares. [[Glem mine endringer]] slipper dem fri igen, bortset fra det, der er låst.
- **Seed** er tallet, der starter tilfældigheden. Et nyt tal giver en ny variant i samme stil. Samme seed og samme indstillinger giver altid nøjagtig samme tegning.

Nogle algoritmer er ren matematik eller følger et billede. Der ændrer seed ingenting, og programmet gør opmærksom på det.

### Sammenlign to varianter {#sammenlign}

Tryk på [[⇄ Sammenlign]] for at gemme tegningen som variant A. Ændr noget, og tryk igen for at se A og den nye ved siden af hinanden. Så vælger du, hvilken du vil bruge.

### Læg flere tegninger oven på hinanden {#lagstabel}

1. Lav den første tegning.
2. Tryk på [[+ Legg til lag oppå]], og vælg en ny algoritme.
3. Tryk på et lag på listen for at redigere det. Afkrydsningen slår laget til og fra.
4. Under [[Plassering på arket]] kan hvert lag flyttes, roteres og gøres mindre, så flere design kan stå side om side.

Hvert lag får sit eget lagnummer i filen og kan plottes med sin egen pen. Når **[[Behold forrige algoritme som lag når du bytter]]** er krydset af, lægges en ny algoritme ovenpå i stedet for at erstatte den gamle.

### Tips til nogle algoritmer {#tips}

- **[[gen:celticKnot]]:** Vælg en [[Stil]] først. Tryk på [[✂ Endre knuten]] under tegningen, og tryk på et kryds for at gøre det til en vending. Tryk en gang til for at fortryde.
- **[[gen:spaceFilling]]:** Start med få niveauer. Hvert niveau gør linjen meget længere.
- **[[gen:wood]]:** Vælg [[Treslag]] og [[Detaljgrad]] først. Med [[Kreativt: fyll valgte deler med mønster]] kan du for eksempel kun fylde kerneveddet. Øg [[Minste avstand mellom linjene (mm)]], hvis blækket flyder sammen. Med [[Snitt]] vælger du endetræ eller planke. I en planke styrer [[Lengde på buene]] og [[Avstand fra margen]] katedralmønstret, og årringene bøjer sig rundt om knasterne. [[Stående årringer (skåret gjennom margen)]] giver lige linjer, og i eg og bøg vises spejl. Under [[Tørkesprekker]] kan du lade årringene brydes, og [[Etikett med latinsk navn og antall årringer]] skriver navnet nederst på arket.
- **[[gen:wood]] fra foto:** Vælg [[Leses fra et foto]] under [[Årringene kommer fra]], og upload et foto af endetræ, taget lige ovenfra i jævnt lys. Programmet finder marven, barken og årringene og skriver, hvor tydelige de er. Sidder marven forkert, trykker du [[◎ Marg]] på tegningen og trykker midt i den. Med [[◌ Bark]] sætter du punkter lige inden for barken. Træk i [[Foto / tegning]] for at se billedet mod tegningen. Vælg blå kanal under [[Les årringene i]], hvis de er svage. Er billedet af en planke, vælger du det under [[Bildet viser]]. Så følges årringene langs fibrene, også rundt om knaster. Med [[Jevne linjer langs fibrene]] bliver også svage træsorter pæne. Under [[Tegningen viser]] vælger du, om kun fotoet skal tegnes, eller om træet skal fortsætte i en fiktiv del. Den fiktive del bruger årringenes bredder fra fotoet og ligger i egne lag. Træk i [[Fra virkelighet til fantasi (%)]] for at gøre den vildere.
- **[[gen:treeCrown]]:** Vælg [[Art]], så vokser der et træ frem med artens kroneform og grene. [[Variant av trærne]] giver et nyt træ af samme art, og [[Fra virkelighet til fantasi (%)]] giver krøller, kanter eller en stamme, der snor sig. Med [[Legg til]] får træet blade, rødder eller ringe i eget lag. Vælg [[Leses fra et foto]] under [[Treet kommer fra]] for at bruge dit eget billede af et træ mod lys himmel. [[Tegn treet som]] grenværk giver én streg per gren og kontur på stammen og passer til træer uden blade. Silhuet giver et lukket omrids med lysåbninger og passer til træer med blade og til skæremaskine. Fyld silhuetten med [[Fyll i treet]]. [[Detaljnivå]] går fra kun hovedformen til alle kviste. Under [[Tegningen viser]] kan kvistene vokse videre, eller træet kan få blade, rødder eller ringe i egne lag.
- **[[gen:spiderWeb]]:** Vælg [[Art]], så tegnes spindet, som den edderkop bygger det. [[Duggdråper]] lægger dug på trådene i et eget lag, og [[Vind og slitasje]] laver huller. [[Fra virkelighet til fantasi (%)]] gør spindet til buer, blomst, stjerne eller hvirvel. Med [[Nettet kommer fra]] et foto læses eger, fangtråd og dråber fra dit eget billede. Tag det lige forfra mod mørk baggrund.
- **[[gen:leafVeins]]:** [[Detaljnivå]] bestemmer, om kun hovednerven tegnes, eller også sidenerverne, tværnerverne og det fine net. Flere blade kan ligge i rækker, spredt, i en krans eller på en kvist. Med [[Bladet kommer fra]] et foto læses nerverne i dit eget blad. Hold bladet mod lyset, når du tager billedet. Bregner vælges under [[Art]]. [[Hvor utrullet bregna er (%)]] ruller spidsen sammen som hos en ung bregne, og [[Vis undersiden med sporehoper]] tegner sporerne i eget lag. [[Naturlige ulikheter (%)]] gør hvert blad til sit eget individ, og [[Gnag og hull (%)]] giver slidte blade. Med [[Fra virkelighet til fantasi (%)]] vælger du også [[Fantasien går mot]]: ruller, pigge, krusninger eller dybe flige.
- **[[gen:seedHeads]]:** Vælg [[Art]] og [[Antall planter]], og lad [[Vind]] bøje dem. Stænglerne er enkle streger, mens frø og kapsler er lukkede former, der kan fyldes. [[Når noe går foran noe annet]] bestemmer, om det, der er bagved, skjules eller vises. [[Dråper]] lægger dug eller rim på enderne. Egne fotos virker bedst mod lys himmel eller sne.
- **[[gen:bulbCut]]:** Vælg [[Snitt]]: rødkål, løg eller porre, skåret på langs eller på tværs. [[Folder (%)]] styrer, hvor meget bladene krøller sig, og [[Vekstpunkter i løken]] giver flere skud med ringe om hvert. Flyder blækket sammen, øger du [[Minste avstand mellom linjene (mm)]]. Med [[Snittet kommer fra]] et foto læses lagene i dit eget snit. Tør fugten af, og tag billedet lige ovenfra.
- **[[gen:cones]]:** Vælg [[Art]], og træk i [[Hvor åpen kongla er (%)]]. Med 90° i [[Se kongla fra (0° = siden, 90° = stilken)]] ser du skællene som en roset. [[Naturlige ulikheter (%)]] gør skællene forskellige, og under «Form på koglen» kan koglen bøjes, åbne sig skævt og miste skæl. [[Fantasien går mot]] giver ruller, kronblade, pigge eller en vredet kogle. [[Tegn spiralene]] viser spiralerne, der krydser hinanden, for eksempel 8 den ene vej og 13 den anden. [[Fyll i skjellene]] kan fylde hver anden spiral. Egne fotos virker bedst med én kogle mod en rolig baggrund.
- **[[gen:cracks]]:** Under [[Slags]] vælger du tørt ler, is eller rim på rude. [[Ganger leira har vært våt og tørr]] ændrer krydsene: første gang rette vinkler, efter flere runder sekskanter. Sættes [[Bredde på sprekkene (mm)]] til 0, tegnes hver revne som én streg. Med [[Sprekkene kommer fra]] et foto kan du vælge, om revnerne tegnes som streger eller flagerne som lukkede former.
- **[[gen:cobbles]]:** Vælg [[Leggemønster]] og [[Bredde på steinene (mm)]]. [[Slitte hjørner (%)]] gør stenene gamle, og [[Gress i fugene (%)]] laver små totter i et eget lag. Træk i [[Fra virkelighet til fantasi (%)]] for at lade stenene gå i opløsning mod toppen. Egne fotos tages lige ovenfra i lavt lys fra siden.
- **[[gen:stone]]:** Under [[Slags stein]] vælger du gnejs, kvartsårer, klippe, marmor, granit eller rullesten. I gnejs styrer [[Folder (%)]], hvor meget lagene bøjer sig, og [[Antall øyne av feltspat]] lægger store krystaller ind. Med [[Fyll]] får de mørke lag tone. I egne fotos af båndet sten læses grænserne mellem lyst og mørkt; til marmor vælger du årer under [[Tegn det som er lest, som]].
- **[[gen:water]]:** Under [[Vannet viser]] vælger du ringe efter dråber, krusninger, spejling eller lysmønster på bunden. Hvor ringe mødes, lægges bølgerne sammen. I spejlingen gør [[Uro i vannet (%)]] stammerne mere opløste. Med [[Fyll]] skraveres bølgetoppene. Egne fotos virker bedst, når vandet har tydelige lyse og mørke felter.
- **[[gen:beetleTracks]]:** Vælg [[Slags barkbille]]. Hver art har sit eget mønster: stjerne, spadserestok, måge eller vifte. [[Lengde på larvegangene (%)]] og [[Antall larver (%)]] gør mønstret tættere. Med niveau 4 tegnes også fibrene i veddet, i et eget lag. Egne fotos tages lige mod barken i lavt lys fra siden.
- **[[gen:lichen]]:** Under [[Slags lav]] vælger du landkortlav, ringlav eller bladlav. [[Hvor mye av steinen som er dekket (%)]] bestemmer, om pletterne vokser sammen til et kort. [[Bredde på den svarte kanten (mm)]] gør grænserne tykkere. Lukkede pletter kan fyldes med [[Fyll]].
- **[[gen:shells]]:** Vælg [[Slags skjell]], eller forskellige skaller på samme ark. [[Alder (%)]], [[Bredde (%)]] og [[Slitt av havet (%)]] giver naturlige forskelle, og [[Slags fantasi]] giver pigge, løse spiraler og krusede kanter. Med [[Skyggelegging]] kan du trække lyskilden, hvorhen du vil: tryk på «☀ Lys» på tegningen. [[Plassering]] lægger dem på række eller strøet ud som på en strand. [[Antall vekstlinjer]] giver lys eller mørk tone. Egne fotos virker bedst med én skal mod rolig baggrund.
- **[[gen:suminagashi]]:** Vælg, hvor mange [[Steder det dryppes blekk]] og [[Blekkringer på hvert sted]]. [[Pust over vannet (%)]] bøjer ringene, og [[Drag gjennom ringene]] trækker dem ud som med et hårstrå eller en vifte. Ringene krydser aldrig hinanden. Vælg foto under [[Ringene viser]], så kommer der flere streger, hvor billedet er mørkt.
- **[[gen:feathers]]:** Vælg [[Art]], fra skovskade og natugle til påfugl og Microraptor. [[Plassering]] lægger flere fjer på række, i vifte, i krans eller strøet ud. [[Slitasje og glipper i fanen (%)]] gør fjeren mere brugt. Under [[Slags fantasi]] kan enderne rulle sig til spiraler, eller fanen få påfugleøjne.
- **[[gen:skeletons]]:** Vælg [[Art]], fra torsk og kat til Tyrannosaurus, og hele skelettet eller en del under [[Vis]]. [[Myk kroppsholdning (%)]] bøjer nakke, ryg, hale og ben, og [[Avrundede knokler (%)]] gør formerne rundere. [[Skyggelegging]] giver skygge, og lyset flyttes med «☀ Lys» på tegningen. Under [[🛠 Alle innstillinger]] kan knoglerne spredes og lægges i en stenplade, som et fund. Med [[Slags fantasi]] får dyret vinger, flere hoveder eller pigge.
- **[[gen:seaUrchins]]:** Vælg [[Art]]. Listen har søpindsvin, sømus, sanddollars, søstjerner, slangestjerner og søliljer, både nulevende og fossile. [[Pigger på skallet]] viser dyret med pigge eller som en tom skal. Med [[Skyggelegging]] kan du flytte lyset. Under [[🛠 Alle innstillinger]] kan du vælge, hvordan [[Skallet sees]], og lægge fossiler i en stenplade. Med [[Slags fantasi]] får dyrene andre antal stråler, kviste eller spiraler.
- **Lys og skygge i naturmønstrene:** Tryk på «☀ Lys» på tegningen, og træk solen derhen, hvor lyset skal komme fra. Nær midten står lyset højt, og langs cirklen er det lavt. Skyggen får sit eget lag. Den virker for muslinger og snegle, fjer, skeletter, søpindsvin og søstjerner, kogler, vinterstandere, løg og kål, brosten, rullesten, tørt ler, barkbillespor, lav, blade, træer, ringe og krusninger i vand, og for egne fotos af de fleste af dem.
- **[[gen:harmonograph]]:** Små ændringer i afstemningen giver helt nye figurer.
- **[[gen:landscape]] og de andre fiktive verdener:** Skift seed, til du kan lide stedet. Bagefter justerer du detaljerne.
- **[[gen:physarum]] og [[gen:reactionDiffusion]]:** Regner længe. Find udtrykket med få detaljer, og øg detaljerne til sidst.
- **[[gen:jigsaw]] og [[gen:calendar]]:** Kan lægges som lag oven på et andet design.
- **[[gen:jigsaw]]:** Vælg en form under [[Form]], så følger brikkerne formen: kanten bliver kanten af puslespillet, og flere former giver flere puslespil. Drejer, flytter eller skalerer du selve designet, klippes det firkantede puslespil i stedet af formen. Brug derfor indstillingerne for formen til at dreje og flytte den.

## Fra billede til tegning {#bilde}

{{shot:image}}

1. Vælg området [[Foto til tegning]] og en algoritme.
2. Tryk på feltet under [[Bilde]], og vælg et billede, eller træk billedet derhen. Det seneste billede huskes på din enhed.
3. Tryk på [[✨ Foreslå innstillinger ut fra bildet]]. Programmet læser billedet og sætter passende startværdier. Under knappen står der hvorfor, og hvilke andre algoritmer der også passer.
4. Finjustér med skyderne.
5. Zoom ind, og se på stregerne, og tjek plottetiden øverst.
6. Download SVG.

### Vælg algoritme efter billedet {#bildevalg}

| Dit billede | Algoritmer, der passer | Undgå |
|---|---|---|
| Stregtegning, gravure eller håndskrift | [[gen:centerline]] | Uskarpe fotos og støj |
| Portræt eller motiv midt i billedet | [[gen:photoSketch]], [[gen:spiralPortrait]], [[gen:concentricRings]] | Små detaljer langt fra midten |
| Tydeligt lys og skygge | [[gen:stippling]], [[gen:halftone]], [[gen:tspArt]] | Grå baggrund med meget struktur |
| Bløde overgange | [[gen:crossHatching]], [[gen:flowHatching]], [[gen:imageFlow]] | Flade, grå billeder |
| Klare farveflader eller logo | [[gen:vectorize]], [[gen:connectedSketch]] | Mange næsten ens farver |
| Enkelt motiv med mørke omrids | [[gen:stringArt]], [[gen:greedyLines]] | Mange små detaljer |
| Ikon eller lille motiv med få toner | [[gen:crossStitch]] | Detaljerige fotos |

### Farvelæg et foto i flere lag {#fargelag}

Et foto kan blive en præcis stregtegning med løse farver under, ét lag pr. farve.

1. Vælg [[gen:preciseLines]], og indlæs billedet.
2. Vælg [[Antall fargelag]], og tryk på [[Bygg bildet i lag]]. De lag, du havde i forvejen, erstattes. [[↶ Angre]] henter dem tilbage.
3. Tryk på et lag på listen for at ændre dets indstillinger. Farvefeltet ved siden af navnet skifter lagets farve, og ↺ henter farven fra billedet tilbage.
4. Brug ▲ og ▼ til at ændre rækkefølgen. Laget nederst på listen tegnes sidst og ligger øverst på papiret.

| Du vil have | Ændr dette |
|---|---|
| Flere eller færre detaljer i stregen | [[Hvor mange detaljer]] og [[Fineste detalj (grov ← → fin; mm)]] |
| Løsere eller strammere farve | [[Hvor løst det fargelegges (presist ← → løst)]] |
| Tættere farve | [[Avstand mellom strøkene (mm)]] |
| Farve, der ligger lidt ved siden af stregen | [[Forskyv fargen sidelengs (mm)]] |

Et skarpt foto med ensartet baggrund giver det bedste resultat. Plot lyse farver først og stregen til sidst.

### Gør billedet klar {#bildeklar}

Åbn [[Bildejustering (beskjæring, bakgrunn, tone …)]] under billedet.

- **Beskær** til motivet, så det fylder arket.
- **Baggrund:** [[Fjern bakgrunn (papirtone, skygger)]] hjælper, når baggrunden er lys og jævn.
- **Tone:** Mørke områder får mange streger. Er tegningen for mørk, så øg [[Hvitpunkt: så mye av det lyseste blir helt hvitt|short]]. Er den for bleg, så øg [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]].
- **Kontrol:** [[Vis bildet under (kun skjerm)]] viser fotoet svagt under stregerne. Det kommer ikke med i filen.
- **Invertering** giver hvide streger på sort papir. Brug så en hvid gelpen eller en anden dækkende pen.

### Ret et skævt foto op {#rettopp}

Er fotoet taget på skrå, så tryk på [[📐 Rett opp bildet …]] under billedet. Punkterne sættes på fotoet, og resultatet vises ved siden af.

1. Vælg [[Hva skal rettes opp?]]. [[Skjev flate: sett fire hjørner]] passer til bogsider, rammer og gulve. [[Rund ting sett fra siden: sett en oval]] passer til fade, mønter og skålgruber.
2. Træk punkterne på plads. En lup viser stedet under fingeren. Piletasterne flytter det valgte punkt lidt ad gangen.
3. Tryk på [[Bruk bildet]]. Alle billedalgoritmerne bruger nu det oprettede billede. [[Hent originalbildet]] går tilbage.

Højde og bredde beregnes ud fra perspektivet. Er billedet beskåret, kan forholdet blive lidt forkert. Ret det så med [[Høyde i forhold til bredde (%)]] under [[🛠 Alle innstillinger]].

Der findes også:

- [[Buet flate: sett ni punkter]] til en klippe eller en væg, der buer lidt.
- [[Vase eller søyle: brett ut mønsteret]] gør mønstret rundt om en vase fladt.
- [[Kanten brettet ut til en rett frise]] gør kanten på et fad til en lige bort. [[Rett bord: legg den i en ring]] gør det modsatte.
- [[Dybde på skålen (°)]] og [[Sett midten for seg]] giver en rigtigere form på dybe skåle og nærbilleder.

Hver måde har et testbillede, så den kan prøves uden eget foto. Ret billedet op, før du bruger viskelæder eller pensel, for de begynder forfra.

### Fjern noget fra billedet {#viskelaer}

Tryk på [[Viskelær]] under tegningen, og mal over det, der skal væk. [[Gjenopprett]] maler det tilbage. [[⤡ Krymp til det som er igjen]] beskærer billedet til motivet. Tryk på [[✓ Ferdig]], når du er klar. Tegningen beregnes på ny ud fra det viskede billede.

Vil du fjerne streger i selve tegningen, så brug [[Visk linjer]] eller [[Fjern hele linjer]] i en algoritme uden billede.

### Fremhæv eller dæmp et område {#tone}

Bliver et område næsten tomt eller for tæt, kan du male på det:

- [[✚ Forsterk]] giver flere streger eller prikker der, hvor du maler.
- [[− Demp]] giver færre.
- [[○ Fjern maling]] fjerner det, du har malet.

Algoritmen tegner området på ny i samme stil som resten. Indstil [[Størrelse]], [[Styrke]] og [[Myk kant]] nederst. På iPad maler Apple Pencil med det samme, mens to fingre zoomer og flytter. Det malede følger med, når du skifter algoritme, men forsvinder, når du indlæser et nyt billede. I [[gen:centerline]] og [[gen:imageTopography]] har værktøjet kun lille virkning.

### Midterlinje: stregtegninger og gravurer {#midtlinje}

[[gen:centerline]] lægger én linje midt i hver streg. Vælg [[Bildetype]] først, for eksempel ren stregtegning, foto af bogside eller kobberstik. Algoritmen kan også lægge ny skravering på et separat lag:

- Vælg skravering eller krydsskravering under [[Skravering]].
- [[Mengde skravering]] og [[Tonekontrast]] bestemmer, hvor mørkt det bliver.
- [[Vinkelvariasjon (°)|short]], [[Håndskjelving (mm)|short]] og [[Bue i strøkene]] gør skraveringen mere håndtegnet. Med værdien 0 bliver den jævn og mekanisk.

### Kultegning på skift med plotteren {#kulltegning}

[[gen:charcoalGuide]] gør et billede om til tynde blyantstreger. Hver streg står for en tyk kulstreg, som du tegner over i hånden. Tallet ved stregen er tonen: 1 er lysest, og det højeste er mørkest.

1. Prøv kulstiften på et løst ark, og indstil [[Bredeste kullstrek (mm)|short]] og [[Smaleste kullstrek (mm)|short]] efter det, du måler.
2. Vælg [[Antall toner eller farger]]. Med [[Fargede kritt (farger fra bildet)]] er hvert tal en farve. Med [[Detaljer fra bildet (få ← → mange)|short]] vælger du, hvor meget af øjne, kanter og mønstre der kommer med. Flere detaljer giver flere små streger.
3. Vælg [[Antall grupper]]. De mindste streger kommer først, og stregerne i en gruppe ligger så langt fra hinanden, som der er plads til. Listen i panelet viser afstanden. Flere grupper giver mere luft.
4. Skift mellem [[● Kulltegningen]], [[✎ Strekene under]] og [[◐ Begge]] under tegningen. Tryk [[▶ Tur for tur]] for at se, hvordan I skiftes.
5. Download SVG. Hver gruppe er et eget lag. Plot lag 1, fyld stregerne med kul, og plot næste lag på samme ark. Lad arket ligge fast, til alle grupper er færdige.

Kullet vises kun på skærmen. Filen har kun blyantstregerne. [[Pause før hver gruppe]] virker i AxiDraw-udvidelsen. Prøv den på et løst ark, hvis du bruger en anden plotter.

### Én sammenhængende linje {#sammenhengende}

[[gen:connectedSketch]] gør hver farve i billedet til et lag, hvor alle streger hænger sammen. Det passer til linjebroderi og til plotning næsten uden penløft.

1. Vælg [[Antall farger fra bildet (lag)]]. Den lyseste farve regnes som papir.
2. Indstil [[Minste avstand mellom linjene, i mørke områder (mm)|short]], så mørke områder ikke bliver for tætte, og [[Største avstand mellom linjene, i lyse områder (mm)|short]], så lyse områder også får linjer.
3. Vælg under [[Trådene går]], om trådene mellem farveklatterne skal følge konturerne, gå skjult under mørkere farver eller tage den korteste vej.
4. Tryk på [[🧵 Tråder]] under tegningen for at se trådene stiplet, med længde. Tryk på en tråd for at vælge den, eller træk den derhen, hvor den skal gå. Du kan også forbinde den med en anden klat eller fjerne den.

Panelet viser, om hvert lag er én sammenhængende linje. Resultatet downloades som SVG. Vil du have hele billedet som én linje uden krydsninger, så brug [[gen:tspArt]].

I [[gen:tspArt]] bestemmer [[Finhet (grov ← → fin; mm mellom linjene i det mørkeste)|short]], hvor tæt linjen ligger. Omkring 1,5 gange pennens bredde passer ofte. [[Tydelige kanter og detaljer]] får øjne og konturer frem. Med [[✚ Forsterk]] og [[− Demp]] øverst i indstillingerne maler du dele af tegningen stærkere eller svagere. Resten beholder sin tæthed.

## Kort og ture {#kart}

### Lav et kort {#kartlag}

1. Vælg området [[Kart og landskap]] og en kortalgoritme.
2. Vælg et sted under [[Område]] i sektionen [[Kart]]. Til de færdige områder følger der højdedata med.
3. Åbn [[Område, målestokk, form og pynt]], og indstil radius eller målestok, form og hvad der skal skrives på kortet.
4. Vil du have et andet sted, så søg efter det, og tryk på [[Hent kartdata]]. Søgningen dækker Norge, Sverige og Danmark.

| Kort | Data, det kræver |
|---|---|
| [[gen:topoContours]], [[gen:terrainJoy]], [[gen:reliefMap]], [[gen:riverMap]] | Højdedata, følger med de færdige områder |
| [[gen:streetMap]], [[gen:figureGround]] | Gadedata, hentes på nettet eller fra en fil |
| [[gen:gpxTrack]] | En GPX-fil fra en tur |
| [[gen:orienteeringMap]] | Højdedata. Stier og åben mark kræver også gadedata |
| [[gen:seaChart]] | Et kystområde. Ikke til navigation |
| [[gen:worldMap]] | Ingenting, alt følger med |

### Hent selv gadedata {#osm}

Virker [[Hent kartdata]] ikke, kan du downloade en fil og bruge den:

1. Gå til [openstreetmap.org](https://www.openstreetmap.org/), og find stedet.
2. Vælg eksport i menuen øverst, og vælg området manuelt, hvis det er nødvendigt.
3. Download filen `map.osm`. Er området for stort, så vælg et mindre, eller brug [overpass-turbo.eu](https://overpass-turbo.eu/).
4. Vælg det færdige område, der dækker stedet, i Urtica OpenPlot, så får du også højdedata.
5. Tryk på [[Last opp kartfil (.gpx, .osm, .geojson)]], og vælg filen.

I overpass-turbo indsætter du denne forespørgsel, kører den og eksporterer resultatet som GeoJSON eller rå OSM-data. Fjern linjen med `building`, hvis området er større end nogle få kilometer.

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

1. Eksportér turen som GPX fra din turapp, for eksempel Strava, Garmin Connect eller Komoot.
2. Vælg [[gen:gpxTrack]], og upload filen. Kortet flytter sig til turen.
3. Vælg [[Bakgrunn]]: højdekurver, gader eller kystlinje.
4. Slå [[Høydeprofil nederst]] til eller fra.

> Klip starten og slutningen af sporet væk, før du deler kortet, hvis turen begyndte hjemme.

### Brug et gammelt kort eller et luftfoto {#kartbilde}

Vælg [[gen:mapFromImage]], og upload billedet under [[Bilde]]. Hver farve bliver et lag. Smalle streger bliver én linje, og flader får omrids og fyld. Havner to ting i samme farve, så øg antallet af farver. Scan eller fotografér lige ovenfra uden genskin.

### Egne data og QGIS {#qgis}

Du kan lægge beskyttede områder, artsfund eller egne steder på kortet med en GeoJSON-fil. I QGIS højreklikker du på laget, eksporterer objekterne som GeoJSON og vælger koordinatsystemet EPSG:4326 (WGS 84). Får du en besked om koordinaterne, er filen formentlig gemt i UTM og skal eksporteres igen.

Et færdigt kort fra QGIS kan også eksporteres som SVG og åbnes med [[gen:vectorImport]].

| Data | Kilde |
|---|---|
| Beskyttede områder i Norge | [Miljødirektoratet](https://kartkatalog.miljodirektoratet.no/MapService/Details/vern) |
| Artsfund i Norge | [Artskart, Artsdatabanken](https://artskart.artsdatabanken.no/) |
| Højdedata i Norge | [Høyde DTM1, Kartverket](https://data.norge.no/en/datasets/1a7327eb-1fa5-3432-8dea-fc198a5ede13/hoyde-dtm1) |
| Natur og miljø i Danmark | [Danmarks Miljøportal](https://miljoeportal.dk/en/danmarks-miljoeportal-s-systems/arealdata) |

Offentliggør ikke nøjagtige steder for sjældne arter. Tjek licensen for hvert datasæt, og skriv kilden på kortet. Kildeteksten for OpenStreetMap og højdedata indsættes automatisk og bør blive stående, når kortet deles eller sælges.

## Stjerner, lyd og morse {#stjerner}

### Stjernehimlen på en bestemt dag {#stjernekart}

Vælg [[gen:starMap]], og angiv sted, dato, klokkeslæt og tidszone. Kortet viser himlen, som du ser den, når du ligger på ryggen, med nord opad og øst til venstre. Sted og dato skrives under kortet. Alt beregnes uden net.

### Tegn en lyd {#lyd}

1. Vælg [[gen:audioWave]].
2. Upload en lydfil under [[Lyd]], eller tryk på [[● Ta opp]].
3. Vælg [[Uttrykk]], for eksempel lydbølge, spiral, spektrogram eller rytmeprikker.
4. Vælg, hvilken del af lyden der skal tegnes, med [[Start (sekunder)|short]] og [[Lengde (sekunder)|short]].

Lyd kan også lave bølger i stregerne i andre algoritmer. Vælg typen lyd under [[Streker: forstyrrelser, hjørner og noder]].

### Skriv med morse {#morse}

Vælg [[gen:morseCode]], og skriv teksten. Den kan stå i rækker, ringe eller en spiral. Med [[🎤 Snakk inn]] kan du sige teksten i stedet, i browsere der understøtter det. Så sendes lyden til browserens leverandør for at blive tolket.

## Tekst, håndskrift og breve {#tekst}

Alt dette findes i [[gen:textFrame]].

### Skriv en tekst {#skriv}

Skriv i tekstfeltet, og vælg [[Skrift]]. De indbyggede skrifter har én streg pr. bogstav og er lavet til plotter. Læg teksten oven på et andet design med [[+ Legg til lag oppå]].

### Brug din egen skriftfil {#skriftfil}

1. Vælg skrift fra fil under [[Skrift]].
2. Upload en TTF-, OTF- eller WOFF-fil under [[Skrift og håndskrift]].
3. Vælg [[Fyll i bokstavene]], for eksempel parallelle linjer. Kanten rundt om bogstaverne kan slås fra.

Brug kun skrifter, du har lov til at bruge. Skrifter med SIL Open Font License, for eksempel fra Google Fonts, kan bruges frit i egne tegninger.

### Brug din egen håndskrift {#handskrift}

1. Tryk på [[✍ Tegn din egen håndskrift]].
2. Tegn hvert bogstav mellem hjælpelinjerne med finger, pen eller mus.
3. Vælg egen håndskrift under [[Skrift]].
4. Vil du have sammenhængende skrift, så slå det til. Det bliver pænest, når hvert bogstav begynder ved grundlinjen til venstre og slutter til højre.

Download håndskriften som fil, så du har den i behold og kan bruge den på en anden maskine.

### Breve, kort og kuverter {#brev}

Vælg en [[Mal]]. Udfyld afsender, modtager og hilsen, så placeres de rigtigt. Felterne `{dato}`, `{år}`, `{mottaker}` og `{avsender}` erstattes med indholdet. Kuverter findes som papirformat (C4, C5, C6 og DL) under [[Papir & layout]].

## Papir, pen og farver {#papir}

### Vælg papir {#papirvalg}

Under [[Papir & layout]] vælger du format, stående eller liggende, margener og papirtype. Du kan også skrive dit eget format i millimeter. Papirfarven vises på skærmen, så du ser, hvordan penfarverne virker. Programmet starter altid med et hvidt ark.

### Vælg pen {#pennvalg}

Under [[Penntype, pensel og maling]] vælger du, hvad der sidder i plotteren. Valget sætter passende værdier og giver råd. [[Pennetykkelse (mm)]] vælger du under [[Penn, lag & forhåndsvisning]]. Mål gerne på en teststreg.

[[Profil for penn og papir]] husker papir og pen sammen. Vælg en færdig profil, eller gem din egen. Når tjekket er slået til, giver programmet besked, hvis stregerne ligger for tæt til pennen eller papiret.

### Brug flere farver {#farger}

1. Øg [[Antall lag]] under [[Penn, lag & forhåndsvisning]].
2. Vælg en farve til hvert lag, eller vælg et færdigt pennesæt.
3. Vælg [[Lagfordeling (hvilken penn tegner hva)]], hvis farverne skal fordeles på en anden måde, for eksempel hver anden linje eller i zoner.
4. Slå [[Registreringsmerker (på hvert lag)]] til under [[Ramme & merker]], hvis pennene skal ramme nøjagtigt.

Tryk på et lag i oversigten på arket for at skjule det på skærmen. Filen får altid alle lagene med.

[[Fargehjelp]] foreslår farver, der passer sammen, henter farver fra et billede og gør opmærksom på farver, der bliver svære at se på papiret. Lyse farver bør plottes før mørke.

### Vælg en farve i farvecirklen {#fargesirkel}

Tryk på et farvefelt for at åbne farvecirklen:

- Træk i cirklen for at vælge farve, og brug [[Lysstyrke]] til at gøre den lysere eller mørkere.
- Har du en farvekode, så skriv den i feltet [[Fargekode (hex)]].
- Tryk på [[Kopier farge]], åbn et andet farvefelt, og tryk på [[Lim inn farge]] for at bruke den samme farve der.
- [[Ferdig]] beholder farven, og [[Avbryt]] går tilbage til den, du havde.

[[Hele designet i én farge]] giver alle lagene samme farve. Lagene er stadig med hver for sig i SVG-filen.

### Harmoniske proportioner {#proporsjoner}

Under [[Harmoniske proporsjoner]] kan du placere og forme tegningen efter det gyldne snit, tredjedelsreglen og flere andre regler. Hjælpelinjerne vises kun på skærmen. Her finder du også [[Symmetri]], som spejler eller gentager tegningen rundt om midten.

## Form, streger og fyld {#form}

### Tegn mønsteret inde i en form {#formvalg}

1. Åbn [[Form (avgrens mønsteret)]], og vælg en form, for eksempel hjerte, blad eller et ord.
2. Vælg, om mønsteret skal tegnes inde i formen, udenfor eller begge steder.
3. Vælg [[Ved formens kant]]: Linjerne kan klippes eller vende og følge kanten.
4. Justér størrelse, rotation og placering.

Du kan bruge din egen form fra en SVG-fil eller et billede. En sort form på hvid baggrund virker bedst. [[Mange former på arket]] giver et gitter eller en spredning af former.

### Ændr stregerne {#streker}

[[Streker: forstyrrelser, hjørner og noder]] virker på alle algoritmerne.

| Du vil | Brug |
|---|---|
| Få et håndtegnet præg | Håndrystelser eller støj under [[Forstyrrelse 1]] |
| Bøje hele tegningen | Bølger, hvirvel, linse eller ringe i vand |
| Runde skarpe hjørner af | [[Avrunding av hjørner]] |
| Få en tykkere linje, end pennen giver | [[Tykkere strek]] |
| Tegne hver linje dobbelt | [[Doble og flere streker]] |
| Sætte prikker eller ringe i hjørnerne | [[Noder i streken]] |

Op til tre forstyrrelser kan lægges oven på hinanden. De kan begrænses til en del af arket.

### Fyld flader med mønster {#fyll}

1. Åbn [[Fyll og skravering]], og vælg design og fyld eller kun fyld under [[Vis]].
2. Vælg [[Hva fylles]]: rummene mellem stregerne, lukkede former, formen eller hele området.
3. Vælg [[Fyllmønster]], [[Avstand (mm)]] og [[Vinkel (°)]].
4. Under [[Tetthet]] kan fyldet blive tættere nogle steder end andre.

Fyldet får sit eget lag. Går det langsomt, så øg [[Minste form som fylles (mm²)]].

I [[gen:celticKnot]] kan du vælge [[Inni båndet]], [[Rommene mellom båndene]] eller begge. De vigtigste valg står også i panelet for knuden. Det er det samme fyld begge steder, så en ændring det ene sted vises det andet.

Mønstre med eget fyld virker på samme måde, for eksempel [[gen:truchet]], [[gen:mondrian]], [[gen:schotter]], [[gen:voronoi]] og [[gen:lowPoly]]. Slå fyldet til i panelet for mønsteret, og tryk på [[Flere valg for fyllet]] for at give det luft mod kanten, varierende tæthed eller kun fylde nogle af felterne. Så står [[Hva fylles]] på [[Mønsterets egne felt (fliser, ruter, celler …)]].

> Afstanden mellem fyldstregerne bør ikke være mindre end pennens bredde. Ellers kan papiret blive vådt og slidt.

## Ramme, mærker, signatur og kopier {#ramme}

- **Ramme:** Slå [[Vis ramme]] til under [[Ramme & merker]], og vælg [[Rammestil]]. Rammen kan ligge rundt om motivet eller langs arkets kant.
- **Mærker:** Samme sektion har beskæringsmærker, foldemærker, huller til ringbind, skærelinje og en QR-kode med indstillingerne. Prøv at scanne QR-koden, før du plotter meget.
- **Signatur:** Slå [[Skriv signatur i margen]] til under [[Signatur]]. `{år}`, `{dato}` og `{seed}` udfyldes. Du kan også uploade din egen underskrift som SVG.
- **Flere kopier:** [[Flere kopier på arket]] fordeler tegningen i rækker og kolonner, for eksempel til kort. Hver kopi kan være ens eller en ny variant. Skæremærkerne ligger på et separat lag.
- **Serie på ét ark:** [[Serie: hver kopi viser]] i [[Flere kopier på arket]] laver et felt til hvert trin: mere og mere fantasi, nye arter, nye varianter eller nye detaljeniveauer. Navnet på trinnet står under hver tegning, i et eget lag.
- **Harmoniser tegningen:** [[Harmonisering]] i [[Harmoniske proporsjoner]] giver blødere kurver, jævnere tyngde og tydelige hovedlinjer. Slå [[Vis den rå tegningen bak (bare på skjermen)]] til for at sammenligne. Med [[Rå tegning, uendret]] er alt som før.
- **Fliser:** [[Lag en flis]] i [[Flere kopier på arket]] gør mønstret til en flise, der kan gentages, uden at samlingen ses. Vælg antal i [[Fliser i bredden]]: én for at bruge flisen i et andet program, flere for at se dem sammen.
- **Tykke og tynde streger:** [[Tykkelsen langs streken]] i [[Streker: forstyrrelser, hjørner og noder]] kan give tykke hovedlinjer og tynde småstreger, eller en streg, der varierer, som om den er tegnet i hånden. Sæt [[Strektykkelse (mm, 0 = pennens egen)]] først.
- **Udstilling:** [[Utstilling og vegg]] under [[Papir & layout]] giver passepartout, optisk midte og flere paneler på samme ark.

## Pensel og maling {#maling}

1. Vælg pensel, penselpen eller dyppepen som [[Penntype]] under [[Penntype, pensel og maling]].
2. Slå [[Dypp pennen i kar med maling eller blekk]] til.
3. Vælg, hvor ofte plotteren skal dyppe. 40 til 80 mm streg passer til dyppepen, og 100 til 250 mm til pensel med akvarel.
4. Vælg, hvor karrene står. De skal stå inden for det, plotteren kan nå, men uden for tegningen. [[⇲ Gjør plass til karene i margen]] øger margenen præcis nok.
5. Slå [[Tegn plasseringen av karene på eget lag]] til, og plot det lag først med blyant. Sæt karrene på mærkerne.
6. Prøv på et testark, før du bruger godt papir.

Lyse farver males først. Du kan bede om en pause før hvert lag, så malingen kan tørre. Pausen og hastigheden skrives som koder i lagnavnet, se [Koder i lagnavnene](#koder).

**[[gen:paintFromImage]]** deler et billede i nogle få malingsfarver, én pr. lag, med strøg, der følger formen. **[[gen:paintByNumber]]** tegner omrids og tal, som du selv maler, eller lader plotteren male fladerne. Begge giver en farvenøgle med blandingsråd.

## Gør plottet klar, og simulér det {#klargjor}

### Gør plottet kortere {#optimaliser}

Under [[Plotter-optimalisering]] er det vigtigste slået til fra start: Dobbelte linjer fjernes, linjer, der mødes, samles, og rækkefølgen bliver kortest mulig. Lad det være slået til. Tager plottet stadig lang tid, så prøv dette:

- Vælg færre linjer eller større afstand i algoritmen.
- Sæt [[Linjer som henger sammen]] til ét strøg, så pennen løftes sjældnere.
- Vælg den grundige udgave af [[Sortering]].
- Del et langt plot i flere filer med [[Del opp lange plott: høyst minutter per fil (0 = av)|short]].

[[Plottehastighet (mm/s)]] påvirker kun den beregnede tid, ikke plotterens hastighed. Sæt den til det, du bruger, så passer tiden bedre.

### Se plottet, før du starter {#simuler}

{{shot:sim}}

Tryk på [[▶ Simuler]]. Prikken viser pennen: rød, når den tegner, og hvid, når den er løftet. Under [[Simulering av plottet]] vælger du hastighed, lag og visning:

- **Luftbevægelser** viser, hvor pennen flytter sig uden at tegne.
- **Blæk på papir** viser omtrent, hvordan pennen kommer til at se ud.
- **Rækkefølgen i farver** går fra blå først til rød sidst.
- **Tæthed** viser, hvor pennen går over samme sted flere gange. Meget rødt betyder, at papiret kan blive vådt eller slidt. Øg afstanden mellem stregerne.

## Download {#lastned}

| Tast | Knap | Brug den til |
|---|---|---|
| 1 | [[Eksporter SVG]] | Plotning fra Inkscape. Rigtige mål i millimeter og ét lag pr. pen. |
| 2 | [[PDF med innstillinger]] | Arkiv. Forsiden har «PDF» med stor skrift, så filen er let at finde blandt de små billeder i mappen. Tegningen er på side 2, og derefter kommer alle indstillingerne og en indstillingskode. |
| 3 | [[PNG]] | At vise frem eller dele. |

[[Mer ▾]] har flere formater: PDF med kun tegningen, én SVG pr. lag, G-code, HPGL, DXF og flere filer samlet i en zip. Indstillingerne til dem ligger under [[Eksport til andre formater]].

På iPad og iPhone finder du filerne i appen Arkiver. Har du installeret programmet, åbnes delingsarket, hvor du kan arkivere filen. Firefox åbner PDF'er i en ny fane, efter at de er gemt. Det kan ændres i indstillingerne i Firefox, under programmer og PDF.

### Giv designet et navn {#navn}

Skriv et navn i feltet [[Designnavn]] under algoritmevalget. Tegner du en keltisk fletning og kalder den «Fugl i skov», hedder filerne `Fugl-i-skov_keltiske-knuder-og-fletvaerk_enkel-fletning_v01.svg`, `.pdf` og `.png`. Når du ændrer designet, får næste download `v02`. Under [[Versjoner]] kan du hente en tidligere version frem. Billedet gemmes ikke i versionen og skal indlæses igen.

Algoritmen er altid med i filnavnet, og arten eller typen, når den er valgt. Bliver navnet langt, forkortes alt andet først. Indsæt et filnavn i [[Søk etter algoritme]] for at finde algoritmen igen.

Uden designnavn bruges algoritme, type, format, seed, dato og tid. Du kan lave din egen skabelon under [[Filnavn]].

## Plot med iDraw og Inkscape {#plott}

Fremgangsmåden passer også til AxiDraw, NextDraw og andre plottere, der styres fra Inkscape.

### Før det første plot {#forste}

1. Installér Inkscape og den udvidelse, der følger med plotteren. Følg producentens vejledning.
2. Plot [[gen:penTest]] med den pen og det papir, du skal bruge. Se [Læs testarket](#testark).

### Plot en tegning {#plottsteg}

1. Vælg samme papirformat i Urtica OpenPlot som arket, du lægger i plotteren.
2. Download SVG, og åbn filen i Inkscape. Tjek, at dokumentet har den rigtige størrelse.
3. Tape arket fast i alle hjørner. På A3 bør du også tape langs kanterne.
4. Sæt pennen i hjemmepositionen, normalt øverst til venstre.
5. Indstil højden. Når pennen er oppe, skal den gå fri af arket, og når den er nede, skal den lige netop røre.
6. Åbn iDraw-udvidelsen. Har tegningen flere lag, så vælg fanen for lag, og skriv lagnummer 1.
7. Plot. Skift pen, skriv næste lagnummer, og plot igen uden at flytte arket.

### Hastighed og tryk {#fart}

Dette er startværdier. Prøv dem på testarket først.

| Pen | Tegnehastighed | Bemærk |
|---|---|---|
| Kuglepen | 25 til 40 % | For høj hastighed giver hakkede streger |
| Fineliner og gelpen | 30 til 50 % | 50 til 100 ms pause efter sænkning giver en jævnere start |
| Pensel og dyppepen | 10 til 20 % | Sænk langsomt, og vent 150 til 300 ms, så malingen slipper |

På A3 kan lange bevægelser give svaj. Sænk accelerationen, hvis linjerne ryster.

### Koder i lagnavnene {#koder}

Lagene hedder for eksempel `1 Lag 1`. Bruger du pause eller hastighed pr. lag, får navnet også koder: `!` betyder pause før laget, og `+S` efterfulgt af et tal betyder hastighed i procent. Koderne er lavet til AxiDraw-softwaren. Det er ikke bekræftet, at alle versioner af iDraw-udvidelsen forstår dem, så prøv med et lille ark med to lag først.

### Læs testarket {#testark}

- **Skraveringen** viser, hvor tæt linjerne kan ligge, før papiret bliver mættet. Brug den afstand i dine design.
- **Cirklerne** skal være runde og lukke sig.
- **Slør:** Streger, der kommer fra hver sin side, skal mødes på midterlinjen.
- **Blækstart:** Viser, om pennen giver blæk med det samme på korte streger.
- **Indretning:** Krydsene fra hver pen skal ligge oven på hinanden.

## Gem og del {#lagre}

- **Gem på enheden:** Skriv et navn under [[Lagrede oppsett]], og tryk på [[Lagre]]. Vælg opsætningen, og tryk på [[Bruk]] for at hente den.
- **Flyt til en anden maskine:** Tryk på [[Eksporter som fil]], og importér filen på den anden maskine. En SVG fra Urtica OpenPlot kan også importeres.
- **Del med andre:** [[Del lenke]] kopierer et link, der åbner programmet med de samme indstillinger. [[QR-kode (PNG)]] giver det samme som billede.
- **Brug en kode:** Indsæt indstillingskoden fra en PDF, og tryk på [[Bruk koden]].

Opsætningerne gemmes kun i den browser, du bruger. Gem vigtige opsætninger som fil. Billeder følger ikke med i links og koder.

## Andre maskiner {#maskiner}

Denne del er eksperimentel. Test altid i luften eller på et prøvestykke først. Vælg [[🛠 Alle innstillinger]], og åbn [[Eksperimentelt: andre makerspace-maskiner]].

| Maskine | Fil | Husk |
|---|---|---|
| Laserskærer | SVG eller DXF | Snit er røde, og riller er blå. Snitbredden indstilles i laserprogrammet. |
| Vinylskærer | SVG, HPGL eller DXF | Kun lukkede former tages med, så folien kan luges. |
| Klistermærker (print and cut) | Zip med tryk og skærelinje | Margen nok til hjørnemærkerne. |
| Silhouette Cameo | DXF eller SVG | Den gratis udgave af Silhouette Studio læser DXF. |
| CNC-fræser | G-code eller DXF | Hvert lag kan have sin egen dybde. |
| Broderimaskine | PES, DST eller EXP. JEF laves via PES, se under tabellen | Enkle stregtegninger bliver bedst. |

**Broderimaskine fra Janome eller Elna:** Disse maskiner bruger JEF (`.jef`). Urtica OpenPlot laver ikke selv JEF, men en PES-fil kan laves om gratis:

1. Download tegningen som PES.
2. Installér [Ink/Stitch](https://inkstitch.org/), en gratis udvidelse til Inkscape.
3. Åbn PES-filen i Inkscape, og vælg at gemme en kopi.
4. Vælg JEF som filtype. Fremgangsmåden står også [hos Ink/Stitch](https://inkstitch.org/docs/import-export).

Tjek, at tegningen kan være i broderirammen, og sy en prøve først.

Vil du den modsatte vej, åbner [[gen:vectorImport]] en fil fra en anden maskine eller et tegneprogram og tegner den med pen. Lav tekst om til kurver først. Styrer du plotteren uden Inkscape, findes G-code til GRBL, Marlin og Klipper under [[Eksport til andre formater]].

## Installér, og brug uden net {#installer}

Tryk på [[📲 Installer]] øverst. Der står fremgangsmåden for den browser, du bruger. Appen får sit eget ikon og virker uden net efter første start.

| Enhed | Sådan gør du |
|---|---|
| iPhone og iPad | Åbn adressen i Safari, tryk på Del-knappen, og føj den til hjemmeskærmen |
| Android | Tryk på installér-knappen i Chrome |
| Windows, macOS og Linux | Tryk på installér-knappen i Chrome eller Edge |
| Mac med Safari | Føj til Dock fra Arkiv-menuen (macOS 14 og nyere) |
| Firefox på Windows | Føj fanen til proceslinjen fra adressefeltet |
| Firefox på Mac og Linux | Brug zip-filen herunder |

**Uden installation:** Under [[Installer som app og bruk uten nett]] kan du downloade hele programmet som én fil og åbne den med et dobbeltklik. Zip-filen laver også et ikon på skrivebordet. Pak den ud, og læs `LES-MEG.txt`. Bruger du Linux, så gem filen i hjemmemappen.

**På macOS 15 og nyere** kan installationsfilen blive stoppet første gang. Luk beskeden, gå til Anonymitet & sikkerhed i Systemindstillinger, og vælg at åbne filen alligevel.

**Uden net** virker stedsøgning, hentning af kortdata og kortområder, du ikke har åbnet før, ikke. I offline-filen mangler også de færdige kortområder og demobilledet, når du er uden net. Alt andet virker.

**Nye udgaver** kommer af sig selv, når du er på nettet. Er du i gang med noget, spørger programmet først. Den udgave, du bruger, står nederst i panelet. Har du downloadet offline-filen, skal du downloade den igen.

## Privatliv og rettigheder {#personvern}

### Hvad der sendes ud {#data}

Programmet har ingen login og ingen sporing. Billeder, lyd, skrifter og indstillinger bliver i browseren. Der er to undtagelser:

- Stedsøgning og [[Hent kartdata]] sender søgeordet eller kortudsnittet til OpenStreetMap.
- [[🎤 Snakk inn]] kan sende lyden til Google, Microsoft eller Apple, afhængigt af browseren.

### Før du deler en fil {#delefil}

SVG-filen indeholder indstillingerne, også stednavne, datoer og tekst, du har skrevet. Slå [[Lagre innstillingene inne i SVG-filen (kan inneholde steder og tekst du har skrevet)|short]] fra under [[Filnavn]], før du deler filen offentligt. Links, QR-koder og PDF med indstillinger indeholder de samme oplysninger.

Vær forsigtig med kort, ture og stjernekort, der viser, hvor du bor, eller vigtige datoer. [[Glem alt som er lagret på denne enheten]] sletter alt, programmet husker.

### Billeder, du kan bruge {#rettigheter}

Brug egne billeder eller billeder, du har lov til at bruge. En plottertegning lavet ud fra et billede regnes som en bearbejdelse af billedet.

| Mærkning | Hvad det betyder |
|---|---|
| Fri (public domain) eller CC0 | Kan bruges frit, også i ting, du sælger |
| CC BY | Kan bruges og sælges, når du navngiver ophavspersonen |
| CC BY-SA | Som CC BY, men tegningen skal deles med samme licens |
| NC | Kan ikke bruges kommercielt |
| ND | Tegninger lavet ud fra billedet kan ikke deles |
| © eller ingen mærkning | Du skal have tilladelse |

Spørg personer på billedet, før du offentliggør eller sælger. Brug ikke logoer og varemærker på ting, du sælger. Dette er generelle råd, ikke juridisk rådgivning.

Gode steder at lede, hvor du skal tjekke licensen for hvert billede: [Wikimedia Commons](https://commons.wikimedia.org/), [SMK Open](https://open.smk.dk/), [Rijksmuseum](https://www.rijksmuseum.nl/), [The Met](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access), [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/), [DigitaltMuseum](https://digitaltmuseum.no/) og [Openverse](https://openverse.org/).

De tegninger, du laver, er dine.

## Fejlsøgning {#feil}

| Problem | Prøv dette |
|---|---|
| Arket er tomt | Læs beskeden på arket. Nogle algoritmer kræver et billede, en kortfil eller en lydfil. Tjek også, at lagene ikke er skjult. |
| Beregningen tager lang tid | Sænk indstillinger mærket ⚠, eller tryk på [[Avbryt]]. Brug få detaljer, mens du prøver dig frem. |
| Plottet tager for lang tid | Se [Gør plottet kortere](#optimaliser). |
| Tegningen er for mørk eller for tæt | Øg afstanden mellem linjerne, eller brug [[− Demp]] på området. |
| Lyse områder bliver tomme | Brug [[✚ Forsterk]], eller øg [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]]. |
| Baggrunden kommer med | Slå [[Fjern bakgrunn (papirtone, skygger)]] til, eller brug [[Viskelær]]. |
| Stregerne deles i små bidder | Øg [[Hold svake streker sammen]] og [[Lukk glipper opp til (mm)|short]] i [[gen:centerline]]. |
| Mange små pletter | Øg [[Fjern flekker mindre enn (mm²)|short]]. |
| Seed ændrer ingenting | Algoritmen bruger ikke tilfældighed. Ændr indstillingerne i stedet. |
| Kortet mangler gader | Hent gadedata, se [Hent selv gadedata](#osm). |
| Tegningen har forkert størrelse i Inkscape | Tjek papirformatet i begge programmer, og at filen ikke er skaleret ved import. |
| Farverne rammer ikke hinanden | Slå registreringsmærker til, og flyt ikke arket mellem lagene. |
| Kuglepennen starter uden blæk | Brug [[Prøvestrek i margen før hvert lag]] eller [[Startsløyfe for kulepenn (mm, 0 = av)|short]]. |
| Skrivebordsikonet viser browserens logo | Følg rådene under [[Installer som app og bruk uten nett]]. |

Finder du en fejl, eller savner du noget? Brug [[Tilbakemelding]] i panelet, eller skriv til [urticaopenplot@gmail.com](mailto:urticaopenplot@gmail.com). Indstillingskoden lægges ved, så designet kan laves igen.

## Alle algoritmerne {#alle}

Programmet har {{count}} algoritmer i {{groups}} grupper. Billederne viser standardindstillingerne.

{{algorithms}}

## Nyttige værktøjer {#verktoy}

| Du skal lave | Gratis værktøj |
|---|---|
| Beskæring og kontrast i billeder | [GIMP](https://www.gimp.org/), [Photopea](https://www.photopea.com/) |
| Former og underskrift som SVG | [Inkscape](https://inkscape.org/) |
| Kortere lydklip | [Audacity](https://www.audacityteam.org/) |
| 3D-modeller (STL) | [Tinkercad](https://www.tinkercad.com/), [Printables](https://www.printables.com/) |
| Kort og egne kortdata | [QGIS](https://qgis.org/) |
| Bearbejdning af plotterfiler | [vpype](https://github.com/abey79/vpype) |
| Finde flere plotterværktøjer | [awesome-plotters](https://github.com/beardicus/awesome-plotters) |

## Kilder og licens {#kilder}

Algoritmerne er skrevet fra bunden, men bygger på idéer, forskning og kunst fra mange. Tak til alle herunder. Selve programmet har licensen GPL-3.0 (© 2026 Urtica design). Logoet for Urtica design og ikonet for Urtica OpenPlot er ikke en del af licensen.

### Data og kode fra andre {#datakilder}

{{datacredits}}

### Kilder til algoritmerne {#algokilder}

{{credits}}

### Læs mere {#litteratur}

{{literature}}
