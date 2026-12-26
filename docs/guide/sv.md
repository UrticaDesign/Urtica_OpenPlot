# Bruksanvisning

Urtica OpenPlot gör teckningar som en pennplotter kan rita. Du väljer en algoritm, justerar den tills du gillar resultatet och laddar ner en fil i rätt storlek. Allt sker i din webbläsare.

Om du är ny kan du läsa kapitel 1 och göra den första teckningen. Resten av kapitlen kan du läsa när du behöver dem. Namn på knappar och inställningar står med **fet stil** och är desamma som i programmet.

## Gör din första teckning {#start}

1. Öppna [urticadesign.github.io/Urtica_OpenPlot](https://urticadesign.github.io/Urtica_OpenPlot/).
2. Välj språk i menyn 🌐 högst upp.
3. Första gången frågar programmet vad du vill rita. Tryck på ett område, till exempel [[Geometriske mønstre]], och sedan på en bild. Senare kommer du dit med den gröna knappen [[Velg hva du vil tegne]]. [[gen:mathCurves]] är en bra början.
4. Tryck på [[🎲 Tilfeldig design]] några gånger tills du ser något du gillar.
5. Dra i två eller tre reglage under [[Juster tegningen]] och se vad som händer på arket.
6. Tryck på [[▶ Simuler]] under teckningen för att se hur plottern kommer att rita den.
7. Tryck på [[Eksporter SVG]]. Filen hamnar bland dina hämtade filer.
8. Öppna filen i Inkscape och plotta den. Stegen finns i [Plotta med iDraw och Inkscape](#plott).

> A4-papper och en kulspetspenna är ett bra sätt att börja.

### Så är skärmen uppdelad {#skjermen}

{{shot:overview}}

| Nr | Del | Vad du gör där |
|---|---|---|
| 1 | Börja här | Tryck på [[Velg hva du vil tegne]] för att välja vad som ska ritas. 🔍 går direkt till sökningen, och ☆ gör algoritmen till favorit. |
| 2 | Inställningar | Allt som kan justeras. Tryck på en rubrik för att öppna en sektion. |
| 3 | Arket | Visar teckningen som den blir på papperet. Den streckade linjen är marginalen. |
| 4 | Verktyg på arket | Zoom, simulering, jämförelse och suddgummi. Knapparna ändras efter vilken algoritm du använder. |
| 5 | Siffror om plotten | Antal linjer och pennlyft, meter streck och beräknad plottid. |
| 6 | Nedladdning | SVG, PDF och PNG. [[Mer ▾]] visar alla format. |

Nyp med två fingrar eller använd mushjulet för att zooma. [[Hele arket]] visar hela papperet igen. Dra i skiljelinjen mellan panelen och arket för att ändra panelens bredd, och dubbelklicka på den för att få tillbaka den vanliga bredden. På mobilen står teckningen högst upp, och knappen ⇕ ändrar höjden på den.

### Enkel eller alla inställningar {#niva}

Högst upp i panelen väljer du [[🌱 Enkel]] eller [[🛠 Alle innstillinger]]. Enkel visar de viktigaste inställningarna för varje algoritm och [[Plassering på arket]] med rotation, storlek och flyttning. Teckningen är densamma, och inget går förlorat när du byter.

Algoritmerna i ”Natur och kultur” har också [[Kom i gang]] överst: Tryck på en utgångspunkt, så ställs alla fält in åt dig. Ändra sedan det du vill. [[🛠 Alle innstillinger]] har samma fält som [[🌱 Enkel]], och alla de andra.

Längst ner i varje sektion står det hur många inställningar som är dolda. Tryck där för att visa dem utan att byta visning. Hittar du inte en inställning från bruksanvisningen, tryck där, sök efter den eller byt till [[🛠 Alle innstillinger]]. Tärningen låter dolda inställningar vara, men en ny stil kan ha egna värden för dem.

Förklaringarna är stängda från start. Tryck på ”?” vid namnet på en inställning för att läsa förklaringen, och tryck igen för att stänga den. Knappen ❔ högst upp öppnar eller stänger alla på en gång. Letar du efter något särskilt, skriv det i fältet [[Søk i innstillingene]]. Sökningen hittar även inställningar som är dolda.

## Välj och justera en algoritm {#algoritme}

### Hitta rätt algoritm {#finn}

Tryck på [[Velg hva du vil tegne]] och välj ett område: [[Spiraler, kurver og 3D]], [[Geometriske mønstre]], [[Organiske mønstre]], [[Natur og kultur]], [[Foto til tegning]], [[Kart og landskap]], [[Pensel og maling]] eller [[Tekst, kalender og lyd]]. Då visas algoritmerna i området med en bild av varje. Knapparna överst visar bara en grupp i taget. Sökningen hittar algoritmer efter namn eller efter vad de gör. Favoriterna och de senast använda ligger under områdena. Knappen [[🏠 Hovedside]] ovanför teckningen tar dig alltid tillbaka till översikten. [Alla algoritmer](#alle) visas samlat, med exempelbilder.

| Du vill ha | Prova |
|---|---|
| En lugn, matematisk figur | [[gen:mathCurves]], [[gen:harmonograph]], [[gen:spirograph]] |
| Ett mönster som fyller arket | [[gen:truchet]], [[gen:celticKnot]], [[gen:voronoi]] |
| Något organiskt | [[gen:flowField]], [[gen:differentialGrowth]], [[gen:phyllotaxis]] |
| Årsringar i en trädstam eller en planka | [[gen:wood]] |
| Årsringarna i en stock eller planka du har fotograferat | [[gen:wood]] |
| Ett träd efter art, eller ett träd fotograferat mot himlen | [[gen:treeCrown]] |
| Ett spindelnät, med eller utan dagg | [[gen:spiderWeb]] |
| Ett blad med alla nerver | [[gen:leafVeins]] |
| Torra växter, flockar och frökapslar | [[gen:seedHeads]] |
| Skivor av lök och rödkål | [[gen:bulbCut]] |
| Kottar med spiraler | [[gen:cones]] |
| Sprickor i lera, is och rimfrost | [[gen:cracks]] |
| Gatsten i bågar och solfjädrar | [[gen:cobbles]] |
| Sten: gnejs, marmor och granit | [[gen:stone]] |
| Ringar, vågor och spegling i vatten | [[gen:water]] |
| Gångar efter barkborrar | [[gen:beetleTracks]] |
| Lav på sten | [[gen:lichen]] |
| Musslor, snäckor och nautilus | [[gen:shells]] |
| Bläck på vatten i ringar, som suminagashi | [[gen:suminagashi]] |
| Fjädrar från fåglar och befjädrade dinosaurier | [[gen:feathers]] |
| Skelett, skallar och fossil | [[gen:skeletons]] |
| Sjöborrar, sanddollar och sjöstjärnor | [[gen:seaUrchins]] |
| Ett foto som teckning | [[gen:photoSketch]], [[gen:stippling]], [[gen:crossHatching]] |
| En karta över en plats du känner till | [[gen:topoContours]], [[gen:streetMap]], [[gen:circleMap]] |
| Text, brev eller kort | [[gen:textFrame]] |
| Något att måla med pensel | [[gen:brushStrokes]], [[gen:paintFromImage]] |

### Justera med reglagen {#glidebrytere}

- Reglagen går från lite till vänster till mycket till höger.
- Tryck på siffran för att skriva in ett värde. Det kan också ligga utanför reglagets område.
- ⚠ under en inställning betyder att värdet gör beräkningen tung.
- ☆ vid en inställning samlar den under [[★ Favoritter]].
- [[↶ Angre]] går ett steg bakåt, ↷ går framåt igen, och [[⟲ Nullstill]] ställer tillbaka allt till början. Även en återställning kan ångras.

### Tärningen och seed {#seed}

Många algoritmer använder slump, och du kan styra den på två sätt:

- **Tärningen** ([[🎲 Tilfeldig design]]) väljer nya inställningar. Det du har låst med 🔒 eller ändrat själv behålls. [[Glem mine endringer]] släpper dem fria igen, utom det som är låst.
- **Seed** är talet som startar slumpen. Ett nytt tal ger en ny variant i samma stil. Samma seed och samma inställningar ger alltid exakt samma teckning.

Vissa algoritmer är ren matematik eller följer en bild. Där ändrar seed ingenting, och programmet talar om det.

### Jämför två varianter {#sammenlign}

Tryck på [[⇄ Sammenlign]] för att spara teckningen som variant A. Ändra något och tryck igen för att se A och den nya sida vid sida. Sedan väljer du vilken du vill använda.

### Lägg flera teckningar ovanpå varandra {#lagstabel}

1. Gör den första teckningen.
2. Tryck på [[+ Legg til lag oppå]] och välj en ny algoritm.
3. Tryck på ett lager i listan för att redigera det. Kryssrutan slår på och av lagret.
4. Under [[Plassering på arket]] kan varje lager flyttas, roteras och göras mindre, så att flera designer kan stå sida vid sida.

Varje lager får ett eget lagernummer i filen och kan plottas med en egen penna. När **[[Behold forrige algoritme som lag når du bytter]]** är ikryssad läggs en ny algoritm ovanpå i stället för att ersätta den gamla.

### Tips för några algoritmer {#tips}

- **[[gen:celticKnot]]:** Välj en [[Stil]] först. Tryck på [[✂ Endre knuten]] under teckningen, och tryck på en korsning för att göra den till en vändning. Tryck en gång till för att ångra.
- **[[gen:spaceFilling]]:** Börja med få nivåer. Varje nivå gör linjen mycket längre.
- **[[gen:wood]]:** Välj [[Treslag]] och [[Detaljgrad]] först. Med [[Kreativt: fyll valgte deler med mønster]] kan du till exempel fylla bara kärnveden. Öka [[Minste avstand mellom linjene (mm)]] om bläcket flyter ihop. Med [[Snitt]] väljer du ändträ eller planka. I en planka styr [[Lengde på buene]] och [[Avstand fra margen]] katedralmönstret, och årsringarna böjer sig runt kvistarna. [[Stående årringer (skåret gjennom margen)]] ger raka linjer, och i ek och bok syns speglar. Under [[Tørkesprekker]] kan du låta årsringarna brytas, och [[Etikett med latinsk navn og antall årringer]] skriver namnet längst ned på arket.
- **[[gen:wood]] från foto:** Välj [[Leses fra et foto]] under [[Årringene kommer fra]] och ladda upp ett foto av ändträ, taget rakt uppifrån i jämnt ljus. Programmet hittar märgen, barken och årsringarna och skriver hur tydliga de är. Sitter märgen fel trycker du på [[◎ Marg]] på ritningen och trycker mitt i den. Med [[◌ Bark]] sätter du punkter precis innanför barken. Dra i [[Foto / tegning]] för att se bilden mot ritningen. Välj blå kanal under [[Les årringene i]] om de är svaga. Visar bilden en planka väljer du det under [[Bildet viser]]. Då följs årsringarna längs fibrerna, även runt kvistar. Med [[Jevne linjer langs fibrene]] blir även svaga träslag fina. Under [[Tegningen viser]] väljer du om bara fotot ska ritas eller om träet ska fortsätta i en fiktiv del. Den fiktiva delen använder årsringarnas bredder från fotot och ligger i egna lager. Dra i [[Fra virkelighet til fantasi (%)]] för att göra den vildare.
- **[[gen:treeCrown]]:** Välj [[Art]], så växer det fram ett träd med artens kronform och grenar. [[Variant av trærne]] ger ett nytt träd av samma art, och [[Fra virkelighet til fantasi (%)]] ger krullar, kanter eller en stam som skruvar sig. Med [[Legg til]] får trädet blad, rötter eller ringar i ett eget lager. Välj [[Leses fra et foto]] under [[Treet kommer fra]] för att använda din egen bild av ett träd mot ljus himmel. [[Tegn treet som]] grenverk ger ett streck per gren och kontur på stammen och passar träd utan blad. Siluett ger en sluten kontur med ljusöppningar och passar träd med blad och skärmaskin. Fyll siluetten med [[Fyll i treet]]. [[Detaljnivå]] går från bara huvudformen till alla kvistar. Under [[Tegningen viser]] kan kvistarna växa vidare, eller så kan trädet få blad, rötter eller ringar i egna lager.
- **[[gen:spiderWeb]]:** Välj [[Art]], så ritas nätet som den spindeln bygger det. [[Duggdråper]] lägger dagg på trådarna i ett eget lager, och [[Vind og slitasje]] gör hål. [[Fra virkelighet til fantasi (%)]] gör om nätet till bågar, blomma, stjärna eller virvel. Med [[Nettet kommer fra]] ett foto läses ekrar, fångsttråd och droppar från din egen bild. Ta den rakt framifrån mot mörk bakgrund.
- **[[gen:leafVeins]]:** [[Detaljnivå]] bestämmer om bara huvudnerven ritas, eller även sidonerverna, tvärnerverna och det fina nätet. Flera blad kan ligga i rader, utspridda, i en krans eller på en kvist. Med [[Bladet kommer fra]] ett foto läses nerverna i ditt eget blad. Håll bladet mot ljuset när du tar bilden. Ormbunkar väljs under [[Art]]. [[Hvor utrullet bregna er (%)]] rullar ihop spetsen som hos en ung ormbunke, och [[Vis undersiden med sporehoper]] ritar sporerna i ett eget lager. [[Naturlige ulikheter (%)]] gör varje blad till en egen individ, och [[Gnag og hull (%)]] ger slitna blad. Med [[Fra virkelighet til fantasi (%)]] väljer du också [[Fantasien går mot]]: rullar, taggar, krusningar eller djupa flikar.
- **[[gen:seedHeads]]:** Välj [[Art]] och [[Antall planter]], och låt [[Vind]] böja dem. Stjälkarna är enkla streck, medan frön och kapslar är slutna former som kan fyllas. [[Når noe går foran noe annet]] avgör om det som är bakom döljs eller visas. [[Dråper]] lägger dagg eller rimfrost på ändarna. Egna foton fungerar bäst mot ljus himmel eller snö.
- **[[gen:bulbCut]]:** Välj [[Snitt]]: rödkål, lök eller purjolök, delad på längden eller tvären. [[Folder (%)]] styr hur mycket bladen veckar sig, och [[Vekstpunkter i løken]] ger flera skott med ringar runt vart och ett. Flyter bläcket ihop ökar du [[Minste avstand mellom linjene (mm)]]. Med [[Snittet kommer fra]] ett foto läses lagren i ditt eget snitt. Torka av fukten och ta bilden rakt ovanifrån.
- **[[gen:cones]]:** Välj [[Art]] och dra i [[Hvor åpen kongla er (%)]]. Med 90° i [[Se kongla fra (0° = siden, 90° = stilken)]] ser du fjällen som en rosett. [[Naturlige ulikheter (%)]] gör fjällen olika, och under ”Kottens form” kan kotten böjas, öppna sig snett och tappa fjäll. [[Fantasien går mot]] ger rullar, kronblad, taggar eller en vriden kotte. [[Tegn spiralene]] visar spiralerna som korsar varandra, till exempel 8 åt ena hållet och 13 åt andra. [[Fyll i skjellene]] kan fylla varannan spiral. Egna foton fungerar bäst med en kotte mot lugn bakgrund.
- **[[gen:cracks]]:** Under [[Slags]] väljer du torr lera, is eller rimfrost på fönster. [[Ganger leira har vært våt og tørr]] ändrar korsningarna: räta vinklar första gången, sexkanter efter fler omgångar. Sätts [[Bredde på sprekkene (mm)]] till 0 ritas varje spricka som ett streck. Med [[Sprekkene kommer fra]] ett foto kan du välja om sprickorna ritas som streck eller flagorna som slutna former.
- **[[gen:cobbles]]:** Välj [[Leggemønster]] och [[Bredde på steinene (mm)]]. [[Slitte hjørner (%)]] gör stenarna gamla, och [[Gress i fugene (%)]] ger små tuvor i ett eget lager. Dra i [[Fra virkelighet til fantasi (%)]] för att låta stenarna lösas upp mot toppen. Egna foton tas rakt ovanifrån i lågt ljus från sidan.
- **[[gen:stone]]:** Under [[Slags stein]] väljer du gnejs, kvartsådror, berghäll, marmor, granit eller rullsten. I gnejs styr [[Folder (%)]] hur mycket lagren böjer sig, och [[Antall øyne av feltspat]] lägger in stora kristaller. Med [[Fyll]] får de mörka lagren ton. I egna foton av bandad sten läses gränserna mellan ljust och mörkt; för marmor väljer du ådror under [[Tegn det som er lest, som]].
- **[[gen:water]]:** Under [[Vannet viser]] väljer du ringar efter droppar, krusningar, spegling eller ljusmönster på botten. Där ringar möts läggs vågorna ihop. I speglingen gör [[Uro i vannet (%)]] stammarna mer upplösta. Med [[Fyll]] skrafferas vågtopparna. Egna foton fungerar bäst när vattnet har tydliga ljusa och mörka fält.
- **[[gen:beetleTracks]]:** Välj [[Slags barkbille]]. Varje art har sitt eget mönster: stjärna, promenadkäpp, mås eller solfjäder. [[Lengde på larvegangene (%)]] och [[Antall larver (%)]] gör mönstret tätare. Med nivå 4 ritas även fibrerna i veden, i ett eget lager. Egna foton tas rakt mot barken i lågt ljus från sidan.
- **[[gen:lichen]]:** Under [[Slags lav]] väljer du kartlav, ringlav eller bladlav. [[Hvor mye av steinen som er dekket (%)]] avgör om fläckarna växer ihop till en karta. [[Bredde på den svarte kanten (mm)]] gör gränserna tjockare. Slutna fläckar kan fyllas med [[Fyll]].
- **[[gen:shells]]:** Välj [[Slags skjell]], eller olika skal på samma ark. [[Alder (%)]], [[Bredde (%)]] och [[Slitt av havet (%)]] ger naturliga skillnader, och [[Slags fantasi]] ger taggar, lösa spiraler och krusiga kanter. Med [[Skyggelegging]] kan du dra ljuskällan dit du vill: tryck på ”☀ Ljus” på teckningen. [[Plassering]] lägger dem på rad eller utspridda som på en strand. [[Antall vekstlinjer]] ger ljus eller mörk ton. Egna foton fungerar bäst med ett skal mot lugn bakgrund.
- **[[gen:suminagashi]]:** Välj antal [[Steder det dryppes blekk]] och [[Blekkringer på hvert sted]]. [[Pust over vannet (%)]] böjer ringarna, och [[Drag gjennom ringene]] drar ut dem som med ett hårstrå eller en solfjäder. Ringarna korsar aldrig varandra. Välj foto under [[Ringene viser]], så blir det fler streck där bilden är mörk.
- **[[gen:feathers]]:** Välj [[Art]], från nötskrika och kattuggla till påfågel och Microraptor. [[Plassering]] lägger flera fjädrar på rad, i solfjäder, i krans eller utspridda. [[Slitasje og glipper i fanen (%)]] gör fjädern mer använd. Under [[Slags fantasi]] kan ändarna rulla sig till spiraler, eller fanet få påfågelögon.
- **[[gen:skeletons]]:** Välj [[Art]], från torsk och katt till Tyrannosaurus, och hela skelettet eller en del under [[Vis]]. [[Myk kroppsholdning (%)]] böjer nacke, rygg, svans och ben, och [[Avrundede knokler (%)]] gör formerna rundare. [[Skyggelegging]] ger skugga, och ljuset flyttas med ”☀ Ljus” på ritningen. Under [[🛠 Alle innstillinger]] kan benen spridas och läggas i en stenplatta, som ett fynd. Med [[Slags fantasi]] får djuret vingar, flera huvuden eller taggar.
- **[[gen:seaUrchins]]:** Välj [[Art]]. Listan har sjöborrar, sjömöss, sanddollar, sjöstjärnor, ormstjärnor och sjöliljor, både nu levande och fossila. [[Pigger på skallet]] visar djuret med taggar eller som ett tomt skal. Med [[Skyggelegging]] kan du flytta ljuset. Under [[🛠 Alle innstillinger]] kan du välja hur [[Skallet sees]], och lägga fossil i en stenplatta. Med [[Slags fantasi]] får djuren andra antal strålar, kvistar eller spiraler.
- **Ljus och skugga i naturmönstren:** Tryck på ”☀ Ljus” på teckningen och dra solen dit ljuset ska komma ifrån. Nära mitten står ljuset högt, och längs cirkeln är det lågt. Skuggan får ett eget lager. Den fungerar för musslor och snäckor, fjädrar, skelett, sjöborrar och sjöstjärnor, kottar, vinterståndare, lök och kål, gatsten, rullsten, torr lera, barkborrespår, lav, blad, träd, ringar och krusningar i vatten, och för egna foton av de flesta av dem.
- **[[gen:harmonograph]]:** Små ändringar i stämningen ger helt nya figurer.
- **[[gen:landscape]] och de andra påhittade världarna:** Byt seed tills du gillar platsen. Justera sedan detaljerna.
- **[[gen:physarum]] och [[gen:reactionDiffusion]]:** Tar tid att beräkna. Hitta uttrycket med låg detalj, och öka detaljen till sist.
- **[[gen:jigsaw]] och [[gen:calendar]]:** Kan läggas som lager ovanpå en annan design.
- **[[gen:jigsaw]]:** Välj en form under [[Form]] så följer bitarna formen: formens kant blir pusslets kant, och flera former ger flera pussel. Om du vrider, flyttar eller skalar själva designen klipps det rektangulära pusslet av formen i stället. Använd därför inställningarna för formen när du vill vrida och flytta den.

## Från bild till teckning {#bilde}

{{shot:image}}

1. Välj området [[Foto til tegning]] och en algoritm.
2. Tryck på fältet under [[Bilde]] och välj en bild, eller dra dit bilden. Den senaste bilden sparas på din enhet.
3. Tryck på [[✨ Foreslå innstillinger ut fra bildet]]. Programmet läser bilden och ställer in lämpliga startvärden. Under knappen står det varför, och vilka andra algoritmer som också passar.
4. Finjustera med reglagen.
5. Zooma in och titta på strecken, och kontrollera plottiden högst upp.
6. Ladda ner SVG.

### Välj algoritm efter bilden {#bildevalg}

| Din bild | Algoritmer som passar | Undvik |
|---|---|---|
| Streckteckning, gravyr eller handstil | [[gen:centerline]] | Oskarpa foton och brus |
| Porträtt eller motiv mitt i bilden | [[gen:photoSketch]], [[gen:spiralPortrait]], [[gen:concentricRings]] | Små detaljer långt från mitten |
| Tydligt ljus och skugga | [[gen:stippling]], [[gen:halftone]], [[gen:tspArt]] | Grå bakgrund med mycket struktur |
| Mjuka övergångar | [[gen:crossHatching]], [[gen:flowHatching]], [[gen:imageFlow]] | Platta, grå bilder |
| Tydliga färgytor eller logotyp | [[gen:vectorize]], [[gen:connectedSketch]] | Många nästan lika färger |
| Enkelt motiv med mörka konturer | [[gen:stringArt]], [[gen:greedyLines]] | Många små detaljer |
| Ikon eller litet motiv med få toner | [[gen:crossStitch]] | Detaljrika foton |

### Färglägg ett foto i flera lager {#fargelag}

Ett foto kan bli en exakt streckteckning med lösa färger under, ett lager per färg.

1. Välj [[gen:preciseLines]] och läs in bilden.
2. Välj [[Antall fargelag]] och tryck på [[Bygg bildet i lag]]. Lagren du hade tidigare ersätts. [[↶ Angre]] hämtar tillbaka dem.
3. Tryck på ett lager i listan för att ändra dess inställningar. Färgrutan bredvid namnet byter lagrets färg, och ↺ hämtar tillbaka färgen från bilden.
4. Använd ▲ och ▼ för att ändra ordningen. Lagret längst ner i listan ritas sist och ligger överst på papperet.

| Du vill ha | Ändra detta |
|---|---|
| Fler eller färre detaljer i strecket | [[Hvor mange detaljer]] och [[Fineste detalj (grov ← → fin; mm)]] |
| Lösare eller stramare färg | [[Hvor løst det fargelegges (presist ← → løst)]] |
| Tätare färg | [[Avstand mellom strøkene (mm)]] |
| Färg som ligger lite bredvid strecket | [[Forskyv fargen sidelengs (mm)]] |

Ett skarpt foto med jämn bakgrund ger bäst resultat. Plotta ljusa färger först och strecket sist.

### Förbered bilden {#bildeklar}

Öppna [[Bildejustering (beskjæring, bakgrunn, tone …)]] under bilden.

- **Beskär** till motivet så att det fyller arket.
- **Bakgrund:** [[Fjern bakgrunn (papirtone, skygger)]] hjälper när bakgrunden är ljus och jämn.
- **Ton:** Mörka områden får många streck. Är teckningen för mörk, öka [[Hvitpunkt: så mye av det lyseste blir helt hvitt|short]]. Är den för blek, öka [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]].
- **Kontroll:** [[Vis bildet under (kun skjerm)]] visar fotot svagt under strecken. Det kommer inte med i filen.
- **Invertering** ger vita streck på svart papper. Använd då en vit gelpenna eller någon annan täckande penna.

### Räta upp ett snett foto {#rettopp}

Är fotot taget snett, tryck på [[📐 Rett opp bildet …]] under bilden. Punkterna sätts på fotot, och resultatet visas bredvid.

1. Välj [[Hva skal rettes opp?]]. [[Skjev flate: sett fire hjørner]] passar för boksidor, ramar och golv. [[Rund ting sett fra siden: sett en oval]] passar för fat, mynt och skålgropar.
2. Dra punkterna på plats. En lupp visar stället under fingret. Piltangenterna flyttar den valda punkten lite i taget.
3. Tryck på [[Bruk bildet]]. Alla bildalgoritmer använder nu den uppriktade bilden. [[Hent originalbildet]] går tillbaka.

Höjd och bredd räknas ut från perspektivet. Är bilden beskuren kan förhållandet bli lite fel. Rätta det då med [[Høyde i forhold til bredde (%)]] under [[🛠 Alle innstillinger]].

Där finns också:

- [[Buet flate: sett ni punkter]] för en berghäll eller en vägg som buktar lite.
- [[Vase eller søyle: brett ut mønsteret]] gör mönstret runt en vas platt.
- [[Kanten brettet ut til en rett frise]] gör kanten på ett fat till en rak bård. [[Rett bord: legg den i en ring]] gör tvärtom.
- [[Dybde på skålen (°)]] och [[Sett midten for seg]] ger riktigare form på djupa skålar och närbilder.

Varje sätt har en testbild, så att det kan provas utan eget foto. Räta upp bilden innan du använder suddgummi eller pensel, för de börjar om.

### Ta bort något från bilden {#viskelaer}

Tryck på [[Viskelær]] under teckningen och måla över det som ska bort. [[Gjenopprett]] målar tillbaka det. [[⤡ Krymp til det som er igjen]] beskär bilden till motivet. Tryck på [[✓ Ferdig]] när du är klar. Teckningen beräknas på nytt från den suddade bilden.

Vill du ta bort streck i själva teckningen, använd [[Visk linjer]] eller [[Fjern hele linjer]] i en algoritm utan bild.

### Lyft fram eller dämpa ett område {#tone}

Blir ett område nästan tomt, eller för tätt, kan du måla på det:

- [[✚ Forsterk]] ger fler streck eller prickar där du målar.
- [[− Demp]] ger färre.
- [[○ Fjern maling]] tar bort det du har målat.

Algoritmen ritar området på nytt i samma stil som resten. Ställ in [[Størrelse]], [[Styrke]] och [[Myk kant]] längst ner. På iPad målar Apple Pencil direkt, medan två fingrar zoomar och flyttar. Det målade följer med när du byter algoritm, men försvinner när du laddar in en ny bild. I [[gen:centerline]] och [[gen:imageTopography]] har verktyget liten verkan.

### Mittlinje: streckteckningar och gravyrer {#midtlinje}

[[gen:centerline]] lägger en linje mitt i varje streck. Välj [[Bildetype]] först, till exempel ren streckteckning, foto av boksida eller kopparstick. Algoritmen kan också lägga ny skuggning på ett eget lager:

- Välj skuggning eller korsskuggning under [[Skravering]].
- [[Mengde skravering]] och [[Tonekontrast]] bestämmer hur mörkt det blir.
- [[Vinkelvariasjon (°)|short]], [[Håndskjelving (mm)|short]] och [[Bue i strøkene]] gör skuggningen mer handritad. Med värdet 0 blir den jämn och mekanisk.

### Kolteckning turvis med plottern {#kulltegning}

[[gen:charcoalGuide]] gör om en bild till tunna blyertsstreck. Varje streck står för ett tjockt kolstreck som du ritar över för hand. Siffran vid strecket är tonen: 1 är ljusast, och den högsta är mörkast.

1. Prova kolstiftet på ett löst ark, och ställ in [[Bredeste kullstrek (mm)|short]] och [[Smaleste kullstrek (mm)|short]] efter det du mäter.
2. Välj [[Antall toner eller farger]]. Med [[Fargede kritt (farger fra bildet)]] är varje siffra en färg. Med [[Detaljer fra bildet (få ← → mange)|short]] väljer du hur mycket av ögon, kanter och mönster som kommer med. Fler detaljer ger fler små streck.
3. Välj [[Antall grupper]]. De minsta strecken kommer först, och strecken i en grupp ligger så långt från varandra som det finns plats för. Listan i panelen visar avståndet. Fler grupper ger mer luft.
4. Växla mellan [[● Kulltegningen]], [[✎ Strekene under]] och [[◐ Begge]] under teckningen. Tryck [[▶ Tur for tur]] för att se hur ni turas om.
5. Ladda ner SVG. Varje grupp är ett eget lager. Plotta lager 1, fyll strecken med kol, och plotta nästa lager på samma ark. Låt arket ligga fast tills alla grupper är klara.

Kolet visas bara på skärmen. Filen har bara blyertsstrecken. [[Pause før hver gruppe]] fungerar i AxiDraw-tillägget. Prova den på ett löst ark om du använder en annan plotter.

### En sammanhängande linje {#sammenhengende}

[[gen:connectedSketch]] gör varje färg i bilden till ett lager där alla streck hänger ihop. Det passar för linjebroderi och för plottning nästan utan pennlyft.

1. Välj [[Antall farger fra bildet (lag)]]. Den ljusaste färgen räknas som papper.
2. Ställ in [[Minste avstand mellom linjene, i mørke områder (mm)|short]] så att mörka områden inte blir för täta, och [[Største avstand mellom linjene, i lyse områder (mm)|short]] så att även ljusa områden får linjer.
3. Välj under [[Trådene går]] om trådarna mellan färgfläckarna ska följa konturerna, gå dolda under mörkare färger eller ta den kortaste vägen.
4. Tryck på [[🧵 Tråder]] under teckningen för att se trådarna streckade, med längd. Tryck på en tråd för att välja den, eller dra den dit den ska gå. Du kan också koppla den till en annan fläck eller ta bort den.

Panelen visar om varje lager är en sammanhängande linje. Resultatet laddas ner som SVG. Vill du ha hela bilden som en linje utan korsningar, använd [[gen:tspArt]].

I [[gen:tspArt]] bestämmer [[Finhet (grov ← → fin; mm mellom linjene i det mørkeste)|short]] hur tätt linjen ligger. Omkring 1,5 gånger pennans bredd passar ofta. [[Tydelige kanter og detaljer]] lyfter fram ögon och konturer. Med [[✚ Forsterk]] och [[− Demp]] överst i inställningarna målar du delar av teckningen starkare eller svagare. Resten behåller sin täthet.

## Kartor och turer {#kart}

### Gör en karta {#kartlag}

1. Välj området [[Kart og landskap]] och en kartalgoritm.
2. Välj en plats under [[Område]] i sektionen [[Kart]]. Till de färdiga områdena följer höjddata med.
3. Öppna [[Område, målestokk, form og pynt]] och ställ in radie eller skala, form och vad som ska skrivas på kartan.
4. Vill du ha en annan plats, sök efter den och tryck på [[Hent kartdata]]. Sökningen täcker Norge, Sverige och Danmark.

| Karta | Data den behöver |
|---|---|
| [[gen:topoContours]], [[gen:terrainJoy]], [[gen:reliefMap]], [[gen:riverMap]] | Höjddata, följer med de färdiga områdena |
| [[gen:streetMap]], [[gen:figureGround]] | Gatudata, hämtas på nätet eller från en fil |
| [[gen:gpxTrack]] | En GPX-fil från en tur |
| [[gen:orienteeringMap]] | Höjddata. Stigar och öppen mark behöver också gatudata |
| [[gen:seaChart]] | Ett kustområde. Inte för navigering |
| [[gen:worldMap]] | Ingenting, allt följer med |

### Hämta gatudata själv {#osm}

Fungerar inte [[Hent kartdata]] kan du ladda ner en fil och använda den:

1. Gå till [openstreetmap.org](https://www.openstreetmap.org/) och hitta platsen.
2. Välj export i menyn högst upp, och välj området manuellt om det behövs.
3. Ladda ner filen `map.osm`. Är området för stort, välj ett mindre eller använd [overpass-turbo.eu](https://overpass-turbo.eu/).
4. Välj det färdiga område som täcker platsen i Urtica OpenPlot, så får du höjddata också.
5. Tryck på [[Last opp kartfil (.gpx, .osm, .geojson)]] och välj filen.

I overpass-turbo klistrar du in den här frågan, kör den och exporterar resultatet som GeoJSON eller rå OSM-data. Ta bort raden med `building` om området är större än några kilometer.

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

### Rita en tur {#gpx}

1. Exportera turen som GPX från din turapp, till exempel Strava, Garmin Connect eller Komoot.
2. Välj [[gen:gpxTrack]] och ladda upp filen. Kartan flyttar sig till turen.
3. Välj [[Bakgrunn]]: höjdkurvor, gator eller kustlinje.
4. Slå på eller av [[Høydeprofil nederst]].

> Klipp bort början och slutet av spåret innan du delar kartan, om turen började hemma.

### Använd en gammal karta eller ett flygfoto {#kartbilde}

Välj [[gen:mapFromImage]] och ladda upp bilden under [[Bilde]]. Varje färg blir ett lager. Smala streck blir en linje, och ytor får kontur och fyllning. Hamnar två saker i samma färg, öka antalet färger. Skanna eller fotografera rakt uppifrån, utan reflexer.

### Egna data och QGIS {#qgis}

Du kan lägga skyddade områden, artfynd eller egna platser på kartan med en GeoJSON-fil. I QGIS högerklickar du på lagret, exporterar objekten som GeoJSON och väljer koordinatsystemet EPSG:4326 (WGS 84). Får du ett meddelande om koordinaterna är filen troligen sparad i UTM och måste exporteras på nytt.

En färdig karta från QGIS kan också exporteras som SVG och öppnas med [[gen:vectorImport]].

| Data | Källa |
|---|---|
| Skyddade områden i Norge | [Miljødirektoratet](https://kartkatalog.miljodirektoratet.no/MapService/Details/vern) |
| Artfynd i Norge | [Artskart, Artsdatabanken](https://artskart.artsdatabanken.no/) |
| Höjddata i Norge | [Høyde DTM1, Kartverket](https://data.norge.no/en/datasets/1a7327eb-1fa5-3432-8dea-fc198a5ede13/hoyde-dtm1) |
| Natur och miljö i Danmark | [Danmarks Miljøportal](https://miljoeportal.dk/en/danmarks-miljoeportal-s-systems/arealdata) |

Publicera inte exakta platser för sällsynta arter. Kontrollera licensen för varje datamängd, och skriv källan på kartan. Källtexten för OpenStreetMap och höjddata läggs in automatiskt och bör stå kvar när kartan delas eller säljs.

## Stjärnor, ljud och morse {#stjerner}

### Stjärnhimlen en viss dag {#stjernekart}

Välj [[gen:starMap]] och ange plats, datum, klockslag och tidszon. Kartan visar himlen som du ser den när du ligger på rygg, med norr uppåt och öster till vänster. Plats och datum skrivs under kartan. Allt beräknas utan nät.

### Rita ett ljud {#lyd}

1. Välj [[gen:audioWave]].
2. Ladda upp en ljudfil under [[Lyd]], eller tryck på [[● Ta opp]].
3. Välj [[Uttrykk]], till exempel ljudvåg, spiral, spektrogram eller rytmprickar.
4. Välj vilken del av ljudet som ska ritas med [[Start (sekunder)|short]] och [[Lengde (sekunder)|short]].

Ljud kan också göra vågor i strecken i andra algoritmer. Välj typen ljud under [[Streker: forstyrrelser, hjørner og noder]].

### Skriv med morse {#morse}

Välj [[gen:morseCode]] och skriv texten. Den kan stå i rader, ringar eller en spiral. Med [[🎤 Snakk inn]] kan du säga texten i stället, i webbläsare som stöder det. Då skickas ljudet till webbläsarens leverantör för att tolkas.

## Text, handstil och brev {#tekst}

Allt detta finns i [[gen:textFrame]].

### Skriv en text {#skriv}

Skriv i textfältet och välj [[Skrift]]. De inbyggda typsnitten har ett streck per bokstav och är gjorda för plotter. Lägg texten ovanpå en annan design med [[+ Legg til lag oppå]].

### Använd en egen typsnittsfil {#skriftfil}

1. Välj typsnitt från fil under [[Skrift]].
2. Ladda upp en TTF-, OTF- eller WOFF-fil under [[Skrift og håndskrift]].
3. Välj [[Fyll i bokstavene]], till exempel parallella linjer. Kanten runt bokstäverna kan slås av.

Använd bara typsnitt som du får använda. Typsnitt med SIL Open Font License, till exempel från Google Fonts, kan användas fritt i egna teckningar.

### Använd din egen handstil {#handskrift}

1. Tryck på [[✍ Tegn din egen håndskrift]].
2. Rita varje bokstav mellan hjälplinjerna med finger, penna eller mus.
3. Välj egen handstil under [[Skrift]].
4. Vill du ha sammanhängande skrift, slå på det. Det blir finast när varje bokstav börjar vid grundlinjen till vänster och slutar till höger.

Ladda ner handstilen som fil, så att du har den kvar och kan använda den på en annan dator.

### Brev, kort och kuvert {#brev}

Välj en [[Mal]]. Fyll i avsändare, mottagare och hälsning, så placeras de rätt. Fälten `{dato}`, `{år}`, `{mottaker}` och `{avsender}` byts ut mot innehållet. Kuvert finns som pappersformat (C4, C5, C6 och DL) under [[Papir & layout]].

## Papper, penna och färger {#papir}

### Välj papper {#papirvalg}

Under [[Papir & layout]] väljer du format, stående eller liggande, marginaler och papperstyp. Du kan också skriva in ett eget format i millimeter. Pappersfärgen visas på skärmen, så att du ser hur pennfärgerna fungerar. Programmet börjar alltid med ett vitt ark.

### Välj penna {#pennvalg}

Under [[Penntype, pensel og maling]] väljer du vad som sitter i plottern. Valet ställer in lämpliga värden och ger råd. [[Pennetykkelse (mm)]] väljer du under [[Penn, lag & forhåndsvisning]]. Mät gärna på ett provstreck.

[[Profil for penn og papir]] sparar papper och penna tillsammans. Välj en färdig profil eller spara en egen. När kontrollen är på säger programmet till om strecken ligger för tätt för pennan eller papperet.

### Använd flera färger {#farger}

1. Öka [[Antall lag]] under [[Penn, lag & forhåndsvisning]].
2. Välj en färg för varje lager, eller välj ett färdigt pennset.
3. Välj [[Lagfordeling (hvilken penn tegner hva)]] om färgerna ska fördelas på ett annat sätt, till exempel varannan linje eller i zoner.
4. Slå på [[Registreringsmerker (på hvert lag)]] under [[Ramme & merker]] om pennorna måste träffa exakt.

Tryck på ett lager i översikten på arket för att dölja det på skärmen. Filen får alltid med alla lager.

[[Fargehjelp]] föreslår färger som passar ihop, hämtar färger från en bild och säger till om färger som blir svåra att se på papperet. Ljusa färger bör plottas före mörka.

### Välj en färg i färgcirkeln {#fargesirkel}

Tryck på ett färgfält för att öppna färgcirkeln:

- Dra i cirkeln för att välja färg, och använd [[Lysstyrke]] för att göra den ljusare eller mörkare.
- Har du en färgkod, skriv den i fältet [[Fargekode (hex)]].
- Tryck på [[Kopier farge]], öppna ett annat färgfält och tryck på [[Lim inn farge]] för att använda samma färg där.
- [[Ferdig]] behåller färgen, och [[Avbryt]] går tillbaka till den du hade.

[[Hele designet i én farge]] ger alla lager samma färg. Lagren finns fortfarande kvar var för sig i SVG-filen.

### Harmoniska proportioner {#proporsjoner}

Under [[Harmoniske proporsjoner]] kan du placera och forma teckningen efter gyllene snittet, tredjedelsregeln och flera andra regler. Hjälplinjerna visas bara på skärmen. Här finns också [[Symmetri]], som speglar eller upprepar teckningen runt mitten.

## Form, streck och fyllning {#form}

### Rita mönstret inuti en form {#formvalg}

1. Öppna [[Form (avgrens mønsteret)]] och välj en form, till exempel hjärta, blad eller ett ord.
2. Välj om mönstret ska ritas inuti formen, utanför eller på båda ställena.
3. Välj [[Ved formens kant]]: linjerna kan klippas, eller vända och följa kanten.
4. Justera storlek, rotation och placering.

Du kan använda en egen form från en SVG-fil eller en bild. En svart form på vit bakgrund fungerar bäst. [[Mange former på arket]] ger ett rutnät eller en spridning av former.

### Ändra strecken {#streker}

[[Streker: forstyrrelser, hjørner og noder]] fungerar på alla algoritmer.

| Du vill | Använd |
|---|---|
| Få en handritad känsla | Handdarrning eller brus under [[Forstyrrelse 1]] |
| Böja hela teckningen | Vågor, virvel, lins eller ringar på vatten |
| Runda av skarpa hörn | [[Avrunding av hjørner]] |
| Få en tjockare linje än pennan ger | [[Tykkere strek]] |
| Rita varje linje dubbelt | [[Doble og flere streker]] |
| Sätta prickar eller ringar i hörnen | [[Noder i streken]] |

Upp till tre störningar kan läggas ovanpå varandra. De kan begränsas till en del av arket.

### Fyll ytor med mönster {#fyll}

1. Öppna [[Fyll og skravering]] och välj design och fyllning, eller bara fyllning, under [[Vis]].
2. Välj [[Hva fylles]]: rummen mellan strecken, slutna former, formen eller hela området.
3. Välj [[Fyllmønster]], [[Avstand (mm)]] och [[Vinkel (°)]].
4. Under [[Tetthet]] kan fyllningen bli tätare på vissa ställen än på andra.

Fyllningen får ett eget lager. Går det långsamt, öka [[Minste form som fylles (mm²)]].

I [[gen:celticKnot]] kan du välja [[Inni båndet]], [[Rommene mellom båndene]] eller båda. De viktigaste valen finns också i panelen för knuten. Det är samma fyllning på båda ställena, så en ändring på det ena stället syns på det andra.

Mönster med egen fyllning fungerar på samma sätt, till exempel [[gen:truchet]], [[gen:mondrian]], [[gen:schotter]], [[gen:voronoi]] och [[gen:lowPoly]]. Slå på fyllningen i panelen för mönstret och tryck på [[Flere valg for fyllet]] för att ge den luft mot kanten, varierande täthet eller fylla bara några av fälten. Då står [[Hva fylles]] på [[Mønsterets egne felt (fliser, ruter, celler …)]].

> Avståndet mellan fyllningens streck bör inte vara mindre än pennans bredd. Annars kan papperet bli blött och slitet.

## Ram, märken, signatur och kopior {#ramme}

- **Ram:** Slå på [[Vis ramme]] under [[Ramme & merker]] och välj [[Rammestil]]. Ramen kan ligga runt motivet eller längs arkets kant.
- **Märken:** Samma sektion har skärmärken, vikmärken, hål för ringpärm, klipplinje och en QR-kod med inställningarna. Prova att skanna QR-koden innan du plottar mycket.
- **Signatur:** Slå på [[Skriv signatur i margen]] under [[Signatur]]. `{år}`, `{dato}` och `{seed}` fylls i. Du kan också ladda upp din egen namnteckning som SVG.
- **Flera kopior:** [[Flere kopier på arket]] fördelar teckningen i rader och kolumner, till exempel för kort. Varje kopia kan vara likadan eller en ny variant. Klippmärkena ligger på ett eget lager.
- **Serie på ett ark:** [[Serie: hver kopi viser]] i [[Flere kopier på arket]] gör en ruta för varje steg: mer och mer fantasi, nya arter, nya varianter eller nya detaljnivåer. Stegets namn står under varje teckning, i ett eget lager.
- **Harmonisera teckningen:** [[Harmonisering]] i [[Harmoniske proporsjoner]] ger mjukare kurvor, jämnare tyngd och tydliga huvudlinjer. Slå på [[Vis den rå tegningen bak (bare på skjermen)]] för att jämföra. Med [[Rå tegning, uendret]] är allt som förut.
- **Plattor:** [[Lag en flis]] i [[Flere kopier på arket]] gör mönstret till en platta som kan upprepas utan att skarven syns. Välj antal i [[Fliser i bredden]]: en för att använda plattan i ett annat program, fler för att se dem tillsammans.
- **Tjocka och tunna streck:** [[Tykkelsen langs streken]] i [[Streker: forstyrrelser, hjørner og noder]] kan ge tjocka huvudlinjer och tunna småstreck, eller ett streck som varierar som om det är ritat för hand. Ställ in [[Strektykkelse (mm, 0 = pennens egen)]] först.
- **Utställning:** [[Utstilling og vegg]] under [[Papir & layout]] ger passepartout, optisk mitt och flera paneler på samma ark.

## Pensel och färg {#maling}

1. Välj pensel, penselpenna eller doppenna som [[Penntype]] under [[Penntype, pensel og maling]].
2. Slå på [[Dypp pennen i kar med maling eller blekk]].
3. Välj hur ofta plottern ska doppa. 40 till 80 mm streck passar för doppenna, och 100 till 250 mm för pensel med akvarell.
4. Välj var kopparna står. De måste stå inom plotterns räckvidd men utanför teckningen. [[⇲ Gjør plass til karene i margen]] ökar marginalen precis lagom.
5. Slå på [[Tegn plasseringen av karene på eget lag]], och plotta det lagret först med blyerts. Ställ kopparna på märkena.
6. Prova på ett testark innan du använder bra papper.

Ljusa färger målas först. Du kan be om paus före varje lager så att färgen hinner torka. Pausen och farten skrivs som koder i lagernamnet, se [Koder i lagernamnen](#koder).

**[[gen:paintFromImage]]** delar in en bild i några få målarfärger, en per lager, med drag som följer formen. **[[gen:paintByNumber]]** ritar konturer och siffror som du målar själv, eller låter plottern måla ytorna. Båda ger en färgnyckel med blandningsråd.

## Förbered och simulera plotten {#klargjor}

### Gör plotten kortare {#optimaliser}

Under [[Plotter-optimalisering]] är det viktigaste påslaget från början: dubbla linjer tas bort, linjer som möts slås ihop och ordningen blir så kort som möjligt. Låt det vara på. Tar plotten ändå lång tid, prova detta:

- Välj färre linjer eller större avstånd i algoritmen.
- Ställ in [[Linjer som henger sammen]] på ett drag, så att pennan lyfts mer sällan.
- Välj den grundliga varianten av [[Sortering]].
- Dela en lång plott i flera filer med [[Del opp lange plott: høyst minutter per fil (0 = av)|short]].

[[Plottehastighet (mm/s)]] påverkar bara den beräknade tiden, inte plotterns fart. Ställ in den på det du använder, så stämmer tiden bättre.

### Se plotten innan du börjar {#simuler}

{{shot:sim}}

Tryck på [[▶ Simuler]]. Pricken visar pennan: röd när den ritar och vit när den är lyft. Under [[Simulering av plottet]] väljer du fart, lager och vy:

- **Luftrörelser** visar var pennan flyttar sig utan att rita.
- **Bläck på papper** visar ungefär hur pennan kommer att se ut.
- **Ordningen i färger** går från blått först till rött sist.
- **Täthet** visar var pennan går över samma ställe flera gånger. Mycket rött betyder att papperet kan bli blött eller slitet. Öka avståndet mellan strecken.

## Ladda ner {#lastned}

| Tangent | Knapp | Använd den till |
|---|---|---|
| 1 | [[Eksporter SVG]] | Plottning från Inkscape. Rätt mått i millimeter och ett lager per penna. |
| 2 | [[PDF med innstillinger]] | Arkiv. Framsidan har ”PDF” i stor text, så filen är lätt att hitta bland de små bilderna i mappen. Teckningen finns på sidan 2, och sedan kommer alla inställningar och en inställningskod. |
| 3 | [[PNG]] | Att visa upp eller dela. |

[[Mer ▾]] har fler format: PDF med bara teckningen, en SVG per lager, G-code, HPGL, DXF och flera filer samlade i en zip. Inställningarna för dem finns under [[Eksport til andre formater]].

På iPad och iPhone hittar du filerna i appen Filer. Har du installerat programmet öppnas delningsbladet, där du kan spara i Filer. Firefox öppnar PDF-filer i en ny flik när de har sparats. Det kan ändras i inställningarna i Firefox, under program och PDF.

### Ge designen ett namn {#navn}

Skriv ett namn i fältet [[Designnavn]] under algoritmvalet. Ritar du en keltisk fläta och kallar den ”Fågel i skog” heter filerna `Fagel-i-skog_keltiska-knutar-och-flatverk_enkel-flata_v01.svg`, `.pdf` och `.png`. När du ändrar designen får nästa nedladdning `v02`. Under [[Versjoner]] kan du ta fram en tidigare version. Bilden sparas inte i versionen och måste laddas in på nytt.

Algoritmen finns alltid med i filnamnet, och arten eller typen när den är vald. Blir namnet långt förkortas allt annat först. Klistra in ett filnamn i [[Søk etter algoritme]] för att hitta algoritmen igen.

Utan designnamn används algoritm, typ, format, seed, datum och tid. Du kan göra en egen mall under [[Filnavn]].

## Plotta med iDraw och Inkscape {#plott}

Stegen passar också för AxiDraw, NextDraw och andra plottrar som styrs från Inkscape.

### Före den första plotten {#forste}

1. Installera Inkscape och tillägget som följer med plottern. Följ tillverkarens anvisningar.
2. Plotta [[gen:penTest]] med den penna och det papper du ska använda. Se [Läs av testarket](#testark).

### Plotta en teckning {#plottsteg}

1. Välj samma pappersformat i Urtica OpenPlot som arket du lägger i plottern.
2. Ladda ner SVG och öppna filen i Inkscape. Kontrollera att dokumentet har rätt storlek.
3. Tejpa fast arket i alla hörn. På A3 bör du också tejpa längs kanterna.
4. Sätt pennan i hemläget, vanligen högst upp till vänster.
5. Ställ in höjden. Med pennan uppe ska den gå fri från arket, och med pennan nere ska den nätt och jämnt röra vid det.
6. Öppna iDraw-tillägget. Har teckningen flera lager, välj fliken för lager och skriv lagernummer 1.
7. Plotta. Byt penna, skriv nästa lagernummer och plotta igen utan att flytta arket.

### Fart och tryck {#fart}

Detta är startvärden. Prova dem på testarket först.

| Penna | Ritfart | Observera |
|---|---|---|
| Kulspetspenna | 25 till 40 % | För hög fart ger hackiga streck |
| Fineliner och gelpenna | 30 till 50 % | 50 till 100 ms paus efter sänkning ger jämnare start |
| Pensel och doppenna | 10 till 20 % | Sänk långsamt, och vänta 150 till 300 ms så att färgen släpper |

På A3 kan långa rörelser ge svaj. Sänk accelerationen om linjerna skakar.

### Koder i lagernamnen {#koder}

Lagren heter till exempel `1 Lag 1`. Använder du paus eller fart per lager får namnet också koder: `!` betyder paus före lagret, och `+S` följt av ett tal betyder fart i procent. Koderna är gjorda för AxiDraw-programvaran. Det är inte bekräftat att alla versioner av iDraw-tillägget förstår dem, så prova med ett litet ark med två lager först.

### Läs av testarket {#testark}

- **Skuggningen** visar hur tätt linjerna kan ligga innan papperet blir mättat. Använd det avståndet i dina designer.
- **Cirklarna** ska vara runda och slutna.
- **Glapp:** Streck som kommer från varsin sida ska mötas på mittlinjen.
- **Bläckstart:** Visar om pennan ger bläck direkt på korta streck.
- **Inpassning:** Korsen från varje penna ska ligga ovanpå varandra.

## Spara och dela {#lagre}

- **Spara på enheten:** Skriv ett namn under [[Lagrede oppsett]] och tryck på [[Lagre]]. Välj inställningen och tryck på [[Bruk]] för att hämta den.
- **Flytta till en annan dator:** Tryck på [[Eksporter som fil]], och importera filen på den andra datorn. En SVG från Urtica OpenPlot kan också importeras.
- **Dela med andra:** [[Del lenke]] kopierar en länk som öppnar programmet med samma inställningar. [[QR-kode (PNG)]] ger samma sak som bild.
- **Använd en kod:** Klistra in inställningskoden från en PDF och tryck på [[Bruk koden]].

Det du sparar finns bara i den webbläsare du använder. Spara det viktiga som fil också. Bilder följer inte med i länkar och koder.

## Andra maskiner {#maskiner}

Den här delen är experimentell. Testa alltid i luften eller på en provbit först. Välj [[🛠 Alle innstillinger]] och öppna [[Eksperimentelt: andre makerspace-maskiner]].

| Maskin | Fil | Tänk på |
|---|---|---|
| Laserskärare | SVG eller DXF | Snitt är röda och ritsar är blå. Snittbredden ställs in i laserprogrammet. |
| Vinylskärare | SVG, HPGL eller DXF | Bara slutna former tas med, så att folien kan rensas. |
| Klistermärken (print and cut) | Zip med tryck och skärlinje | Tillräcklig marginal för hörnmärkena. |
| Silhouette Cameo | DXF eller SVG | Gratisversionen av Silhouette Studio läser DXF. |
| CNC-fräs | G-code eller DXF | Varje lager kan ha sitt eget djup. |
| Broderimaskin | PES, DST eller EXP. JEF görs via PES, se under tabellen | Enkla linjeteckningar blir bäst. |

**Broderimaskin från Janome eller Elna:** De här maskinerna använder JEF (`.jef`). Urtica OpenPlot gör inte JEF självt, men en PES-fil kan göras om gratis:

1. Ladda ner teckningen som PES.
2. Installera [Ink/Stitch](https://inkstitch.org/), ett gratis tillägg till Inkscape.
3. Öppna PES-filen i Inkscape och välj att spara en kopia.
4. Välj JEF som filtyp. Stegen beskrivs också [hos Ink/Stitch](https://inkstitch.org/docs/import-export).

Kontrollera att teckningen får plats i broderbågen och sy ett prov först.

Vill du gå åt andra hållet öppnar [[gen:vectorImport]] en fil från en annan maskin eller ett ritprogram och ritar den med penna. Gör om text till kurvor först. Styr du plottern utan Inkscape finns G-code för GRBL, Marlin och Klipper under [[Eksport til andre formater]].

## Installera och använd utan nät {#installer}

Tryck på [[📲 Installer]] högst upp. Där står stegen för den webbläsare du använder. Appen får en egen ikon och fungerar utan nät efter första starten.

| Enhet | Gör så här |
|---|---|
| iPhone och iPad | Öppna adressen i Safari, tryck på Dela-knappen och lägg till den på hemskärmen |
| Android | Tryck på installationsknappen i Chrome |
| Windows, macOS och Linux | Tryck på installationsknappen i Chrome eller Edge |
| Mac med Safari | Lägg till i Dock från Arkiv-menyn (macOS 14 och senare) |
| Firefox på Windows | Lägg till fliken i aktivitetsfältet från adressfältet |
| Firefox på Mac och Linux | Använd zip-filen nedan |

**Utan installation:** Under [[Installer som app og bruk uten nett]] kan du ladda ner hela programmet som en fil och öppna den med ett dubbelklick. Zip-filen gör också en ikon på skrivbordet. Packa upp den och läs `LES-MEG.txt`. Använder du Linux, spara filen i hemmappen.

**På macOS 15 och senare** kan installationsfilen stoppas första gången. Stäng meddelandet, gå till Integritet och säkerhet i Systeminställningar och välj att öppna filen ändå.

**Utan nät** fungerar inte platssökning, hämtning av kartdata och kartområden som du inte har öppnat tidigare. I offline-filen saknas också de färdiga kartområdena och demobilden när du är utan nät. Allt annat fungerar.

**Nya utgåvor** kommer automatiskt när du är på nätet. Håller du på med något frågar programmet först. Utgåvan du använder står längst ner i panelen. Har du laddat ner offline-filen måste du ladda ner den på nytt.

## Integritet och rättigheter {#personvern}

### Vad som skickas ut {#data}

Programmet har ingen inloggning och ingen spårning. Bilder, ljud, typsnitt och inställningar stannar i webbläsaren. Det finns två undantag:

- Platssökning och [[Hent kartdata]] skickar sökordet eller kartutsnittet till OpenStreetMap.
- [[🎤 Snakk inn]] kan skicka ljudet till Google, Microsoft eller Apple, beroende på webbläsaren.

### Innan du delar en fil {#delefil}

SVG-filen innehåller inställningarna, även platsnamn, datum och text du har skrivit. Slå av [[Lagre innstillingene inne i SVG-filen (kan inneholde steder og tekst du har skrevet)|short]] under [[Filnavn]] innan du delar filen offentligt. Länkar, QR-koder och PDF med inställningar innehåller samma uppgifter.

Var försiktig med kartor, turer och stjärnkartor som visar var du bor eller viktiga datum. [[Glem alt som er lagret på denne enheten]] raderar allt som programmet har sparat.

### Bilder du kan använda {#rettigheter}

Använd egna bilder, eller bilder som du får använda. En plotterteckning som görs från en bild räknas som en bearbetning av bilden.

| Märkning | Vad det betyder |
|---|---|
| Fri (public domain) eller CC0 | Kan användas fritt, även i saker du säljer |
| CC BY | Kan användas och säljas när du anger upphovspersonen |
| CC BY-SA | Som CC BY, men teckningen måste delas med samma licens |
| NC | Får inte användas kommersiellt |
| ND | Teckningar gjorda från bilden får inte delas |
| © eller ingen märkning | Du måste ha tillstånd |

Fråga personer på bilden innan du publicerar eller säljer. Använd inte logotyper och varumärken på saker du säljer. Detta är allmänna råd, inte juridisk rådgivning.

Bra ställen att leta på, där du måste kontrollera licensen för varje bild: [Wikimedia Commons](https://commons.wikimedia.org/), [SMK Open](https://open.smk.dk/), [Rijksmuseum](https://www.rijksmuseum.nl/), [The Met](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access), [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/), [DigitaltMuseum](https://digitaltmuseum.no/) och [Openverse](https://openverse.org/).

Teckningarna du gör är dina.

## Felsökning {#feil}

| Problem | Prova detta |
|---|---|
| Arket är tomt | Läs meddelandet på arket. Vissa algoritmer behöver en bild, en kartfil eller en ljudfil. Kontrollera också att lagren inte är dolda. |
| Beräkningen tar lång tid | Sänk inställningar märkta ⚠, eller tryck på [[Avbryt]]. Använd låg detalj medan du provar dig fram. |
| Plotten tar för lång tid | Se [Gör plotten kortare](#optimaliser). |
| Teckningen är för mörk eller för tät | Öka avståndet mellan linjerna, eller använd [[− Demp]] på området. |
| Ljusa områden blir tomma | Använd [[✚ Forsterk]], eller öka [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]]. |
| Bakgrunden kommer med | Slå på [[Fjern bakgrunn (papirtone, skygger)]], eller använd [[Viskelær]]. |
| Strecken delas upp i små bitar | Öka [[Hold svake streker sammen]] och [[Lukk glipper opp til (mm)|short]] i [[gen:centerline]]. |
| Många små fläckar | Öka [[Fjern flekker mindre enn (mm²)|short]]. |
| Seed ändrar ingenting | Algoritmen använder inte slump. Ändra inställningarna i stället. |
| Kartan saknar gator | Hämta gatudata, se [Hämta gatudata själv](#osm). |
| Teckningen har fel storlek i Inkscape | Kontrollera pappersformatet i båda programmen, och att filen inte har skalats vid importen. |
| Färgerna träffar inte varandra | Slå på registreringsmärken, och flytta inte arket mellan lagren. |
| Kulspetspennan börjar utan bläck | Använd [[Prøvestrek i margen før hvert lag]] eller [[Startsløyfe for kulepenn (mm, 0 = av)|short]]. |
| Skrivbordsikonen visar webbläsarens logotyp | Följ råden under [[Installer som app og bruk uten nett]]. |

Hittar du ett fel, eller saknar du något? Använd [[Tilbakemelding]] i panelen, eller skriv till [urticaopenplot@gmail.com](mailto:urticaopenplot@gmail.com). Inställningskoden bifogas, så att designen kan göras på nytt.

## Alla algoritmer {#alle}

Programmet har {{count}} algoritmer i {{groups}} grupper. Bilderna visar standardinställningarna.

{{algorithms}}

## Användbara verktyg {#verktoy}

| Du ska göra | Gratis verktyg |
|---|---|
| Beskärning och kontrast i bilder | [GIMP](https://www.gimp.org/), [Photopea](https://www.photopea.com/) |
| Former och namnteckning som SVG | [Inkscape](https://inkscape.org/) |
| Kortare ljudklipp | [Audacity](https://www.audacityteam.org/) |
| 3D-modeller (STL) | [Tinkercad](https://www.tinkercad.com/), [Printables](https://www.printables.com/) |
| Kartor och egna kartdata | [QGIS](https://qgis.org/) |
| Bearbetning av plotterfiler | [vpype](https://github.com/abey79/vpype) |
| Hitta fler plotterverktyg | [awesome-plotters](https://github.com/beardicus/awesome-plotters) |

## Källor och licens {#kilder}

Algoritmerna är skrivna från grunden, men bygger på idéer, forskning och konst från många. Tack till alla nedan. Själva programmet har licensen GPL-3.0 (© 2026 Urtica design). Logotypen för Urtica design och ikonen för Urtica OpenPlot ingår inte i licensen.

### Data och kod från andra {#datakilder}

{{datacredits}}

### Källor till algoritmerna {#algokilder}

{{credits}}

### Läs mer {#litteratur}

{{literature}}
