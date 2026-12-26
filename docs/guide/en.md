# User guide

Urtica OpenPlot makes drawings that a pen plotter can draw. You choose an algorithm, adjust it until you like the result, and download a file in the right size. Everything happens in your browser.

If you are new, read chapter 1 and make your first drawing. The other chapters can be read when you need them. Names of buttons and settings are in **bold** and are the same as in the program.

## Make your first drawing {#start}

1. Open [urticadesign.github.io/Urtica_OpenPlot](https://urticadesign.github.io/Urtica_OpenPlot/).
2. Choose your language in the 🌐 menu at the top.
3. The first time, the program asks what you want to draw. Tap an area, for example [[Geometriske mønstre]], and then a picture. Later you get there with the green button [[Velg hva du vil tegne]]. [[gen:mathCurves]] is a good place to start.
4. Press [[🎲 Tilfeldig design]] a few times until you see something you like.
5. Drag two or three sliders under [[Juster tegningen]] and watch what happens on the sheet.
6. Press [[▶ Simuler]] below the drawing to see how the plotter will draw it.
7. Press [[Eksporter SVG]]. The file is saved with your downloads.
8. Open the file in Inkscape and plot it. The steps are in [Plot with iDraw and Inkscape](#plott).

> A4 paper and a ballpoint pen are a good place to start.

### How the screen is laid out {#skjermen}

{{shot:overview}}

| No. | Part | What you do there |
|---|---|---|
| 1 | Start here | Press [[Velg hva du vil tegne]] to choose what to draw. 🔍 goes straight to the search, and ☆ makes the algorithm a favourite. |
| 2 | Settings | Everything that can be adjusted. Press a heading to open a section. |
| 3 | The sheet | Shows the drawing as it will be on paper. The dashed line is the margin. |
| 4 | Tools on the sheet | Zoom, simulation, comparison and eraser. The buttons change with the algorithm you use. |
| 5 | Plot figures | Number of lines and pen lifts, metres drawn and estimated plot time. |
| 6 | Download | SVG, PDF and PNG. [[Mer ▾]] shows all the formats. |

Pinch with two fingers or use the mouse wheel to zoom. [[Hele arket]] shows the whole sheet again. Drag the divider between the panel and the sheet to change the width of the panel, and double-click it to get the normal width back. On a phone the drawing is at the top, and the ⇕ button changes its height.

### Simple or all settings {#niva}

At the top of the panel you choose [[🌱 Enkel]] or [[🛠 Alle innstillinger]]. Simple shows the most important settings for each algorithm, and [[Plassering på arket]] with rotation, size and position. The drawing is the same, and nothing is lost when you switch.

The algorithms in “Nature and culture” also have [[Kom i gang]] at the top: Press a starting point, and all the fields are set for you. Then change what you like. [[🛠 Alle innstillinger]] has the same fields as [[🌱 Enkel]], and all the others.

At the bottom of each section you see how many settings are hidden. Click there to show them without switching view. If you cannot find a setting mentioned in this guide, click there, search for it or switch to [[🛠 Alle innstillinger]]. The dice leaves hidden settings alone, but a new style can have its own values for them.

The explanations are closed from the start. Press the “?” next to the name of a setting to read its explanation, and press again to close it. The ❔ button at the top opens or closes them all at once. If you are looking for something specific, type it in the [[Søk i innstillingene]] field. The search also finds settings that are hidden.

## Choose and adjust an algorithm {#algoritme}

### Find the right algorithm {#finn}

Press [[Velg hva du vil tegne]] and choose an area: [[Spiraler, kurver og 3D]], [[Geometriske mønstre]], [[Organiske mønstre]], [[Natur og kultur]], [[Foto til tegning]], [[Kart og landskap]], [[Pensel og maling]] or [[Tekst, kalender og lyd]]. The algorithms in the area are shown with a picture of each. The buttons at the top show just one group at a time. The search finds algorithms by name or by what they do. Your favourites and the ones you used recently are below the areas. The button [[🏠 Hovedside]] above the drawing always takes you back to the overview. [All the algorithms](#alle) are shown together, with example pictures.

| You want | Try |
|---|---|
| A calm, mathematical figure | [[gen:mathCurves]], [[gen:harmonograph]], [[gen:spirograph]] |
| A pattern that fills the sheet | [[gen:truchet]], [[gen:celticKnot]], [[gen:voronoi]] |
| Something organic | [[gen:flowField]], [[gen:differentialGrowth]], [[gen:phyllotaxis]] |
| Growth rings in a tree trunk or a board | [[gen:wood]] |
| The rings of a log or board you have photographed | [[gen:wood]] |
| A tree by species, or a tree photographed against the sky | [[gen:treeCrown]] |
| A spider web, with or without dew | [[gen:spiderWeb]] |
| A leaf with all its veins | [[gen:leafVeins]] |
| Dry plants, umbels and seed capsules | [[gen:seedHeads]] |
| Slices of onion and red cabbage | [[gen:bulbCut]] |
| Cones with spirals | [[gen:cones]] |
| Cracks in clay, ice and frost | [[gen:cracks]] |
| Cobblestones in arches and fans | [[gen:cobbles]] |
| Stone: gneiss, marble and granite | [[gen:stone]] |
| Rings, waves and reflections in water | [[gen:water]] |
| Galleries left by bark beetles | [[gen:beetleTracks]] |
| Lichen on stone | [[gen:lichen]] |
| Shells, snails and nautilus | [[gen:shells]] |
| Ink on water in rings, as in suminagashi | [[gen:suminagashi]] |
| Feathers from birds and feathered dinosaurs | [[gen:feathers]] |
| Skeletons, skulls and fossils | [[gen:skeletons]] |
| Sea urchins, sand dollars and starfish | [[gen:seaUrchins]] |
| A photo as a drawing | [[gen:photoSketch]], [[gen:stippling]], [[gen:crossHatching]] |
| A map of a place you know | [[gen:topoContours]], [[gen:streetMap]], [[gen:circleMap]] |
| Text, a letter or a card | [[gen:textFrame]] |
| Something to paint with a brush | [[gen:brushStrokes]], [[gen:paintFromImage]] |

### Adjust with the sliders {#glidebrytere}

- The sliders go from a little on the left to a lot on the right.
- Press the number to type a value. It can also be outside the range of the slider.
- ⚠ below a setting means that the value makes the calculation heavy.
- ☆ next to a setting collects it under [[★ Favoritter]].
- [[↶ Angre]] goes one step back, ↷ goes forward again, and [[⟲ Nullstill]] sets everything back to the start. A reset can also be undone.

### The dice and the seed {#seed}

Many algorithms use randomness, and you can control it in two ways:

- **The dice** ([[🎲 Tilfeldig design]]) chooses new settings. Whatever you have locked with 🔒 or changed yourself is kept. [[Glem mine endringer]] releases them again, except for the locked ones.
- **The seed** is the number that starts the randomness. A new number gives a new variant in the same style. The same seed and the same settings always give exactly the same drawing.

Some algorithms are pure mathematics or follow an image. There the seed changes nothing, and the program tells you so.

### Compare two variants {#sammenlign}

Press [[⇄ Sammenlign]] to keep the drawing as variant A. Change something and press again to see A and the new one side by side. Then choose which one to use.

### Place several drawings on top of each other {#lagstabel}

1. Make the first drawing.
2. Press [[+ Legg til lag oppå]] and choose a new algorithm.
3. Press a layer in the list to edit it. The tick box turns the layer on and off.
4. Under [[Plassering på arket]] each layer can be moved, rotated and made smaller, so several designs can stand side by side.

Each layer gets its own layer number in the file and can be plotted with its own pen. When **[[Behold forrige algoritme som lag når du bytter]]** is ticked, a new algorithm is placed on top instead of replacing the old one.

### Tips for some algorithms {#tips}

- **[[gen:celticKnot]]:** Choose a [[Stil]] first. Press [[✂ Endre knuten]] below the drawing, and press a crossing to turn it into a bend. Press once more to undo it.
- **[[gen:spaceFilling]]:** Start with few levels. Each level makes the line much longer.
- **[[gen:wood]]:** Choose [[Treslag]] and [[Detaljgrad]] first. With [[Kreativt: fyll valgte deler med mønster]] you can fill only the heartwood, for example. Increase [[Minste avstand mellom linjene (mm)]] if the ink runs together. Use [[Snitt]] to choose end grain or a board. In a board, [[Lengde på buene]] and [[Avstand fra margen]] control the cathedral pattern, and the rings bend around the knots. [[Stående årringer (skåret gjennom margen)]] gives straight lines, with ray flecks in oak and beech. Under [[Tørkesprekker]] you can let the rings break, and [[Etikett med latinsk navn og antall årringer]] writes the name at the bottom of the sheet.
- **[[gen:wood]] from a photo:** Choose [[Leses fra et foto]] under [[Årringene kommer fra]], and upload a photo of end grain, taken straight from above in even light. The program finds the pith, the bark and the rings, and tells you how clear they are. If the pith is in the wrong place, press [[◎ Marg]] on the drawing and tap the middle of it. With [[◌ Bark]] you set points just inside the bark. Drag [[Foto / tegning]] to compare the image with the drawing. Choose the blue channel under [[Les årringene i]] if the rings are faint. If the image shows a board, choose that under [[Bildet viser]]. The rings are then followed along the grain, also around knots. [[Jevne linjer langs fibrene]] makes faint woods look good too. Under [[Tegningen viser]] you choose whether only the photo is drawn, or whether the wood continues in a fictional part. The fictional part uses the ring widths from the photo and lies in its own layers. Drag [[Fra virkelighet til fantasi (%)]] to make it wilder.
- **[[gen:treeCrown]]:** Choose [[Art]], and a tree grows with the crown shape and branches of that species. [[Variant av trærne]] gives a new tree of the same species, and [[Fra virkelighet til fantasi (%)]] gives curls, angles or a twisting trunk. With [[Legg til]] the tree gets leaves, roots or rings in their own layer. Choose [[Leses fra et foto]] under [[Treet kommer fra]] to use your own picture of a tree against a bright sky. With [[Tegn treet som]], branches give one line per branch and an outline for the trunk, which suits trees without leaves. A silhouette gives a closed outline with openings for the light, which suits trees with leaves and cutting machines. Fill the silhouette with [[Fyll i treet]]. [[Detaljnivå]] goes from only the main shape to every twig. Under [[Tegningen viser]] the twigs can keep growing, or the tree can get leaves, roots or rings in their own layers.
- **[[gen:spiderWeb]]:** Choose [[Art]], and the web is drawn the way that spider builds it. [[Duggdråper]] puts dew on the threads in its own layer, and [[Vind og slitasje]] makes holes. [[Fra virkelighet til fantasi (%)]] turns the web into arcs, a flower, a star or a swirl. With [[Nettet kommer fra]] set to a photo, spokes, capture thread and drops are read from your own picture. Take it straight from the front against a dark background.
- **[[gen:leafVeins]]:** [[Detaljnivå]] decides whether only the main vein is drawn, or also the side veins, the cross veins and the fine net. Several leaves can lie in rows, scattered, in a wreath or on a twig. With [[Bladet kommer fra]] set to a photo, the veins are read from your own leaf. Hold the leaf against the light when you take the picture. Ferns are chosen under [[Art]]. [[Hvor utrullet bregna er (%)]] curls the tip like a young fern, and [[Vis undersiden med sporehoper]] draws the spores in their own layer. [[Naturlige ulikheter (%)]] makes each leaf an individual, and [[Gnag og hull (%)]] gives worn leaves. With [[Fra virkelighet til fantasi (%)]] you also choose [[Fantasien går mot]]: curls, spikes, frills or deep lobes.
- **[[gen:seedHeads]]:** Choose [[Art]] and [[Antall planter]], and let [[Vind]] bend them. The stems are single lines, while seeds and capsules are closed shapes that can be filled. [[Når noe går foran noe annet]] decides whether what is behind is hidden or shown. [[Dråper]] puts dew or rime on the ends. Your own photos work best against a bright sky or snow.
- **[[gen:bulbCut]]:** Choose [[Snitt]]: red cabbage, onion or leek, cut lengthwise or crosswise. [[Folder (%)]] controls how much the leaves crinkle, and [[Vekstpunkter i løken]] gives several shoots with rings around each. If the ink runs together, raise [[Minste avstand mellom linjene (mm)]]. With [[Snittet kommer fra]] set to a photo, the layers are read from your own cut. Wipe off the moisture and take the picture straight from above.
- **[[gen:cones]]:** Choose [[Art]] and drag [[Hvor åpen kongla er (%)]]. With 90° in [[Se kongla fra (0° = siden, 90° = stilken)]] you see the scales as a rosette. [[Naturlige ulikheter (%)]] makes the scales differ, and under “Shape of the cone” the cone can bend, open unevenly and lose scales. [[Fantasien går mot]] gives curls, petals, spikes or a twisted cone. [[Tegn spiralene]] shows the crossing spirals, for example 8 one way and 13 the other. [[Fyll i skjellene]] can fill every other spiral. Your own photos work best with one cone against a calm background.
- **[[gen:cracks]]:** Under [[Slags]] you choose dry clay, ice or frost on a window. [[Ganger leira har vært våt og tørr]] changes the junctions: right angles the first time, hexagons after more rounds. With [[Bredde på sprekkene (mm)]] at 0, each crack is drawn as one line. With [[Sprekkene kommer fra]] set to a photo, you can choose whether the cracks are drawn as lines or the flakes as closed shapes.
- **[[gen:cobbles]]:** Choose [[Leggemønster]] and [[Bredde på steinene (mm)]]. [[Slitte hjørner (%)]] makes the stones old, and [[Gress i fugene (%)]] adds small tufts in their own layer. Drag [[Fra virkelighet til fantasi (%)]] to let the stones dissolve towards the top. Take your own photos straight from above in low light from the side.
- **[[gen:stone]]:** Under [[Slags stein]] you choose gneiss, quartz veins, bare rock, marble, granite or pebbles. In gneiss, [[Folder (%)]] controls how much the layers bend, and [[Antall øyne av feltspat]] adds large crystals. [[Fyll]] gives the dark layers tone. In your own photos of banded stone, the borders between light and dark are read; for marble, choose veins under [[Tegn det som er lest, som]].
- **[[gen:water]]:** Under [[Vannet viser]] you choose rings from drops, ripples, a reflection or the light pattern on the bottom. Where rings meet, the waves add up. In the reflection, [[Uro i vannet (%)]] breaks up the trunks. [[Fyll]] hatches the wave crests. Your own photos work best when the water has clear light and dark areas.
- **[[gen:beetleTracks]]:** Choose [[Slags barkbille]]. Each species has its own pattern: a star, a walking stick, a gull or a fan. [[Lengde på larvegangene (%)]] and [[Antall larver (%)]] make the pattern denser. Level 4 also draws the wood grain, on a layer of its own. Take your own photos straight towards the bark in low light from the side.
- **[[gen:lichen]]:** Under [[Slags lav]] you choose map lichen, ring lichen or leafy lichen. [[Hvor mye av steinen som er dekket (%)]] decides whether the patches grow together into a map. [[Bredde på den svarte kanten (mm)]] makes the borders thicker. Closed patches can be filled with [[Fyll]].
- **[[gen:shells]]:** Choose [[Slags skjell]], or different shells on the same sheet. [[Alder (%)]], [[Bredde (%)]] and [[Slitt av havet (%)]] give natural differences, and [[Slags fantasi]] gives spikes, loose spirals and frilled edges. With [[Skyggelegging]] you can drag the light source where you want it: press “☀ Light” on the drawing. [[Plassering]] puts them in rows or scattered as on a beach. [[Antall vekstlinjer]] gives a light or dark tone. Your own photos work best with one shell against a calm background.
- **[[gen:suminagashi]]:** Choose the number of [[Steder det dryppes blekk]] and [[Blekkringer på hvert sted]]. [[Pust over vannet (%)]] bends the rings, and [[Drag gjennom ringene]] pulls them out as with a hair or a fan. The rings never cross each other. Choose the photo under [[Ringene viser]] to get more lines where the picture is dark.
- **[[gen:feathers]]:** Choose [[Art]], from jay and tawny owl to peacock and Microraptor. [[Plassering]] places several feathers in rows, in a fan, in a wreath or scattered. [[Slitasje og glipper i fanen (%)]] makes the feather look more used. Under [[Slags fantasi]], the ends can curl into spirals, or the vane can get peacock eyes.
- **[[gen:skeletons]]:** Choose [[Art]], from cod and cat to Tyrannosaurus, and the whole skeleton or a part under [[Vis]]. [[Myk kroppsholdning (%)]] bends the neck, back, tail and legs, and [[Avrundede knokler (%)]] makes the shapes rounder. [[Skyggelegging]] adds shadow, and the light is moved with “☀ Light” on the drawing. Under [[🛠 Alle innstillinger]] the bones can be scattered and set in a stone slab, like a find. With [[Slags fantasi]] the animal gets wings, several heads or spikes.
- **[[gen:seaUrchins]]:** Choose [[Art]]. The list has sea urchins, heart urchins, a sand dollar, starfish, brittle stars and sea lilies, both living and fossil. [[Pigger på skallet]] shows the animal with spines or as an empty shell. With [[Skyggelegging]] you can move the light. Under [[🛠 Alle innstillinger]] you choose how [[Skallet sees]], and can set fossils in a stone slab. With [[Slags fantasi]] the animals get another number of rays, twigs or spirals.
- **Light and shadow in the nature patterns:** Press “☀ Light” on the drawing, and drag the sun to where the light should come from. Near the middle the light is high, and along the circle it is low. The shading gets its own layer. It works for shells, feathers, skeletons, sea urchins and starfish, cones, winter seed heads, onion and cabbage, cobbles, pebbles, dry clay, bark beetle tracks, lichen, leaves, trees, rings and ripples in water, and for your own photos of most of them.
- **[[gen:harmonograph]]:** Small changes in the tuning give completely new figures.
- **[[gen:landscape]] and the other fictional worlds:** Change the seed until you like the place. Then adjust the details.
- **[[gen:physarum]] and [[gen:reactionDiffusion]]:** These take a while to calculate. Find the look with low detail, and increase the detail at the end.
- **[[gen:jigsaw]] and [[gen:calendar]]:** Can be placed as a layer on top of another design.
- **[[gen:jigsaw]]:** Choose a shape under [[Form]] and the pieces follow it: the edge of the shape becomes the edge of the puzzle, and several shapes give several puzzles. If you rotate, move or scale the design itself, the rectangular puzzle is cut off by the shape instead. So use the settings for the shape to rotate and move it.

## From image to drawing {#bilde}

{{shot:image}}

1. Choose the area [[Foto til tegning]] and an algorithm.
2. Press the field under [[Bilde]] and choose an image, or drag the image there. The latest image is remembered on your device.
3. Press [[✨ Foreslå innstillinger ut fra bildet]]. The program reads the image and sets suitable starting values. Below the button it says why, and which other algorithms also fit.
4. Fine-tune with the sliders.
5. Zoom in and look at the lines, and check the plot time at the top.
6. Download the SVG.

### Choose an algorithm for your image {#bildevalg}

| Your image | Algorithms that fit | Avoid |
|---|---|---|
| Line drawing, engraving or handwriting | [[gen:centerline]] | Blurred photos and noise |
| Portrait or subject in the middle | [[gen:photoSketch]], [[gen:spiralPortrait]], [[gen:concentricRings]] | Small details far from the centre |
| Clear light and shadow | [[gen:stippling]], [[gen:halftone]], [[gen:tspArt]] | Grey background with a lot of texture |
| Soft transitions | [[gen:crossHatching]], [[gen:flowHatching]], [[gen:imageFlow]] | Flat, grey images |
| Clear areas of colour or a logo | [[gen:vectorize]], [[gen:connectedSketch]] | Many almost identical colours |
| Simple subject with dark outlines | [[gen:stringArt]], [[gen:greedyLines]] | Many small details |
| Icon or small subject with few tones | [[gen:crossStitch]] | Highly detailed photos |

### Colour a photo in several layers {#fargelag}

A photo can become a precise line drawing with loose colours underneath, one layer per colour.

1. Choose [[gen:preciseLines]] and load the image.
2. Choose [[Antall fargelag]] and press [[Bygg bildet i lag]]. The layers you already had are replaced. [[↶ Angre]] brings them back.
3. Click a layer in the list to change its settings. The colour box next to the name changes the colour of the layer, and ↺ brings back the colour from the image.
4. Use ▲ and ▼ to change the order. The layer at the bottom of the list is drawn last and lies on top on the paper.

| You want | Change this |
|---|---|
| More or less detail in the line | [[Hvor mange detaljer]] and [[Fineste detalj (grov ← → fin; mm)]] |
| Looser or tighter colour | [[Hvor løst det fargelegges (presist ← → løst)]] |
| Denser colour | [[Avstand mellom strøkene (mm)]] |
| Colour that sits slightly beside the line | [[Forskyv fargen sidelengs (mm)]] |

A sharp photo with an even background gives the best result. Plot light colours first and the line last.

### Prepare the image {#bildeklar}

Open [[Bildejustering (beskjæring, bakgrunn, tone …)]] below the image.

- **Crop** to the subject, so it fills the sheet.
- **Background:** [[Fjern bakgrunn (papirtone, skygger)]] helps when the background is light and even.
- **Tone:** Dark areas get many lines. If the drawing is too dark, increase [[Hvitpunkt: så mye av det lyseste blir helt hvitt|short]]. If it is too pale, increase [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]].
- **Check:** [[Vis bildet under (kun skjerm)]] shows the photo faintly beneath the lines. It is not included in the file.
- **Inverting** gives white lines on black paper. Use a white gel pen or another opaque pen.

### Straighten a slanted photo {#rettopp}

If the photo was taken at an angle, press [[📐 Rett opp bildet …]] below the image. The points are set on the photo, and the result is shown beside it.

1. Choose [[Hva skal rettes opp?]]. [[Skjev flate: sett fire hjørner]] suits book pages, frames and floors. [[Rund ting sett fra siden: sett en oval]] suits plates, coins and cup marks.
2. Drag the points into place. A magnifier shows the spot under your finger. The arrow keys move the selected point a little at a time.
3. Press [[Bruk bildet]]. All image algorithms now use the straightened image. [[Hent originalbildet]] goes back.

Height and width are worked out from the perspective. If the image has been cropped, the ratio may be slightly off. Correct it with [[Høyde i forhold til bredde (%)]] under [[🛠 Alle innstillinger]].

There you will also find:

- [[Buet flate: sett ni punkter]] for a rock face or wall that curves a little.
- [[Vase eller søyle: brett ut mønsteret]] flattens the pattern around a vase.
- [[Kanten brettet ut til en rett frise]] turns the rim of a plate into a straight border. [[Rett bord: legg den i en ring]] does the opposite.
- [[Dybde på skålen (°)]] and [[Sett midten for seg]] give a truer shape for deep bowls and close-ups.

Each way has a test image, so it can be tried without your own photo. Straighten the image before you use the eraser or brush, because they start over.

### Remove something from the image {#viskelaer}

Press [[Viskelær]] below the drawing and paint over what should go. [[Gjenopprett]] paints it back. [[⤡ Krymp til det som er igjen]] crops the image to the subject. Press [[✓ Ferdig]] when you are done. The drawing is calculated again from the erased image.

To remove lines in the drawing itself, use [[Visk linjer]] or [[Fjern hele linjer]] in an algorithm without an image.

### Bring out or soften an area {#tone}

If an area turns out almost empty, or too dense, you can paint on it:

- [[✚ Forsterk]] gives more lines or dots where you paint.
- [[− Demp]] gives fewer.
- [[○ Fjern maling]] removes what you have painted.

The algorithm draws the area again in the same style as the rest. Set [[Størrelse]], [[Styrke]] and [[Myk kant]] at the bottom. On iPad, Apple Pencil paints right away, while two fingers zoom and move. The painting stays when you change algorithm, but disappears when you load a new image. In [[gen:centerline]] and [[gen:imageTopography]] the tool has little effect.

### Centreline: line drawings and engravings {#midtlinje}

[[gen:centerline]] places one line in the middle of each stroke. Choose [[Bildetype]] first, for example clean line drawing, photo of a book page or engraving. The algorithm can also add new hatching on a layer of its own:

- Choose hatching or cross-hatching under [[Skravering]].
- [[Mengde skravering]] and [[Tonekontrast]] decide how dark it gets.
- [[Vinkelvariasjon (°)|short]], [[Håndskjelving (mm)|short]] and [[Bue i strøkene]] make the hatching look more hand-drawn. With the value 0 it is even and mechanical.

### Charcoal drawing in turns with the plotter {#kulltegning}

[[gen:charcoalGuide]] turns an image into thin pencil lines. Each line stands for a thick charcoal stroke that you draw over by hand. The number at the line is the tone: 1 is the lightest, and the highest is the darkest.

1. Try the charcoal stick on a loose sheet, and set [[Bredeste kullstrek (mm)|short]] and [[Smaleste kullstrek (mm)|short]] to what you measure.
2. Choose [[Antall toner eller farger]]. With [[Fargede kritt (farger fra bildet)]], each number is a colour. [[Detaljer fra bildet (få ← → mange)|short]] sets how much of eyes, edges and patterns is included. More detail gives more small strokes.
3. Choose [[Antall grupper]]. The smallest strokes come first, and the strokes in a group are as far apart as there is room for. The list in the panel shows the distance. More groups give more space.
4. Switch between [[● Kulltegningen]], [[✎ Strekene under]] and [[◐ Begge]] below the drawing. Press [[▶ Tur for tur]] to see how you take turns.
5. Download the SVG. Each group is a separate layer. Plot layer 1, fill the strokes with charcoal, and plot the next layer on the same sheet. Keep the sheet fixed until all the groups are done.

The charcoal is only shown on the screen. The file only has the pencil lines. [[Pause før hver gruppe]] works in the AxiDraw extension. Test it on a loose sheet if you use another plotter.

### One connected line {#sammenhengende}

[[gen:connectedSketch]] turns each colour in the image into a layer where all the lines are connected. It suits line embroidery, and plotting with almost no pen lifts.

1. Choose [[Antall farger fra bildet (lag)]]. The lightest colour counts as paper.
2. Set [[Minste avstand mellom linjene, i mørke områder (mm)|short]] so dark areas do not get too dense, and [[Største avstand mellom linjene, i lyse områder (mm)|short]] so light areas also get lines.
3. Under [[Trådene går]], choose whether the threads between the patches of colour follow the contours, run hidden under darker colours or take the shortest way.
4. Press [[🧵 Tråder]] below the drawing to see the threads as dashed lines, with their length. Press a thread to select it, or drag it to where it should go. You can also connect it to another patch or remove it.

The panel shows whether each layer is one connected line. The result is downloaded as SVG. If you want the whole image as one line with no crossings, use [[gen:tspArt]].

In [[gen:tspArt]], [[Finhet (grov ← → fin; mm mellom linjene i det mørkeste)|short]] sets how close together the line runs. About 1.5 times the width of your pen often works well. [[Tydelige kanter og detaljer]] brings out eyes and outlines. With [[✚ Forsterk]] and [[− Demp]] at the top of the settings you paint parts of the drawing stronger or lighter. The rest keeps its density.

## Maps and trips {#kart}

### Make a map {#kartlag}

1. Choose the area [[Kart og landskap]] and a map algorithm.
2. Choose a place under [[Område]] in the [[Kart]] section. The ready-made areas come with elevation data.
3. Open [[Område, målestokk, form og pynt]] and set the radius or scale, the shape and what is written on the map.
4. If you want another place, search for it and press [[Hent kartdata]]. The search covers Norway, Sweden and Denmark.

| Map | Data it needs |
|---|---|
| [[gen:topoContours]], [[gen:terrainJoy]], [[gen:reliefMap]], [[gen:riverMap]] | Elevation data, included with the ready-made areas |
| [[gen:streetMap]], [[gen:figureGround]] | Street data, fetched online or from a file |
| [[gen:gpxTrack]] | A GPX file from a trip |
| [[gen:orienteeringMap]] | Elevation data. Paths and open land also need street data |
| [[gen:seaChart]] | A coastal area. Not for navigation |
| [[gen:worldMap]] | Nothing, everything is included |

### Get street data yourself {#osm}

If [[Hent kartdata]] does not work, you can download a file and use that:

1. Go to [openstreetmap.org](https://www.openstreetmap.org/) and find the place.
2. Choose export in the menu at the top, and select the area manually if you need to.
3. Download the file `map.osm`. If the area is too large, choose a smaller one or use [overpass-turbo.eu](https://overpass-turbo.eu/).
4. In Urtica OpenPlot, choose the ready-made area that covers the place, so you get elevation data too.
5. Press [[Last opp kartfil (.gpx, .osm, .geojson)]] and choose the file.

In overpass-turbo, paste this query, run it and export the result as GeoJSON or raw OSM data. Remove the line with `building` if the area is larger than a few kilometres.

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

### Draw a trip {#gpx}

1. Export the trip as GPX from your tracking app, for example Strava, Garmin Connect or Komoot.
2. Choose [[gen:gpxTrack]] and upload the file. The map moves to the trip.
3. Choose [[Bakgrunn]]: contour lines, streets or coastline.
4. Turn [[Høydeprofil nederst]] on or off.

> Cut off the start and the end of the track before you share the map, if the trip began at home.

### Use an old map or an aerial photo {#kartbilde}

Choose [[gen:mapFromImage]] and upload the image under [[Bilde]]. Each colour becomes a layer. Narrow strokes become one line, and areas get outlines and fill. If two things end up in the same colour, increase the number of colours. Scan or photograph from straight above, without glare.

### Your own data and QGIS {#qgis}

You can place protected areas, species records or your own places on the map with a GeoJSON file. In QGIS, right-click the layer, export the features as GeoJSON and choose the coordinate system EPSG:4326 (WGS 84). If you get a message about the coordinates, the file is probably saved in UTM and must be exported again.

A finished map from QGIS can also be exported as SVG and opened with [[gen:vectorImport]].

| Data | Source |
|---|---|
| Protected areas in Norway | [Miljødirektoratet](https://kartkatalog.miljodirektoratet.no/MapService/Details/vern) |
| Species records in Norway | [Artskart, Artsdatabanken](https://artskart.artsdatabanken.no/) |
| Elevation data in Norway | [Høyde DTM1, Kartverket](https://data.norge.no/en/datasets/1a7327eb-1fa5-3432-8dea-fc198a5ede13/hoyde-dtm1) |
| Nature and environment in Denmark | [Danmarks Miljøportal](https://miljoeportal.dk/en/danmarks-miljoeportal-s-systems/arealdata) |

Do not publish exact locations of rare species. Check the licence of each data set, and write the source on the map. The source text for OpenStreetMap and elevation data is added automatically and should stay on when the map is shared or sold.

## Stars, sound and Morse {#stjerner}

### The night sky on a certain day {#stjernekart}

Choose [[gen:starMap]] and set the place, date, time and time zone. The map shows the sky as you see it lying on your back, with north up and east to the left. The place and date are written below the map. Everything is calculated without internet.

### Draw a sound {#lyd}

1. Choose [[gen:audioWave]].
2. Upload an audio file under [[Lyd]], or press [[● Ta opp]].
3. Choose [[Uttrykk]], for example sound wave, spiral, spectrogram or rhythm dots.
4. Choose which part of the sound to draw with [[Start (sekunder)|short]] and [[Lengde (sekunder)|short]].

Sound can also make waves in the lines of other algorithms. Choose the sound type under [[Streker: forstyrrelser, hjørner og noder]].

### Write in Morse code {#morse}

Choose [[gen:morseCode]] and type the text. It can be placed in rows, rings or a spiral. With [[🎤 Snakk inn]] you can say the text instead, in browsers that support it. The sound is then sent to the maker of the browser to be interpreted.

## Text, handwriting and letters {#tekst}

All of this is found in [[gen:textFrame]].

### Write a text {#skriv}

Type in the text field and choose [[Skrift]]. The built-in fonts have one stroke per letter and are made for plotters. Place the text on top of another design with [[+ Legg til lag oppå]].

### Use your own font file {#skriftfil}

1. Choose font from file under [[Skrift]].
2. Upload a TTF, OTF or WOFF file under [[Skrift og håndskrift]].
3. Choose [[Fyll i bokstavene]], for example parallel lines. The outline around the letters can be turned off.

Only use fonts you are allowed to use. Fonts with the SIL Open Font License, for example from Google Fonts, can be used freely in your own drawings.

### Use your own handwriting {#handskrift}

1. Press [[✍ Tegn din egen håndskrift]].
2. Draw each letter between the guide lines with a finger, pen or mouse.
3. Choose your own handwriting under [[Skrift]].
4. If you want joined-up writing, turn it on. It looks best when each letter starts at the baseline on the left and ends on the right.

Download the handwriting as a file, so you keep it safe and can use it on another computer.

### Letters, cards and envelopes {#brev}

Choose a [[Mal]]. Fill in the sender, recipient and greeting, and they are placed correctly. The fields `{dato}`, `{år}`, `{mottaker}` and `{avsender}` are replaced with the content. Envelopes are paper formats (C4, C5, C6 and DL) under [[Papir & layout]].

## Paper, pen and colours {#papir}

### Choose paper {#papirvalg}

Under [[Papir & layout]] you choose the format, portrait or landscape, margins and paper type. You can also type your own format in millimetres. The paper colour is shown on screen, so you can see how the pen colours work. The program always starts with a white sheet.

### Choose a pen {#pennvalg}

Under [[Penntype, pensel og maling]] you choose what is in the plotter. The choice sets suitable values and gives advice. You choose [[Pennetykkelse (mm)]] under [[Penn, lag & forhåndsvisning]]. It is a good idea to measure a test line.

[[Profil for penn og papir]] remembers paper and pen together. Choose a ready-made profile or save your own. When the check is turned on, the program tells you if the lines are too close together for the pen or the paper.

### Use several colours {#farger}

1. Increase [[Antall lag]] under [[Penn, lag & forhåndsvisning]].
2. Choose a colour for each layer, or choose a ready-made pen set.
3. Choose [[Lagfordeling (hvilken penn tegner hva)]] if the colours should be divided in another way, for example every other line or in zones.
4. Turn on [[Registreringsmerker (på hvert lag)]] under [[Ramme & merker]] if the pens must line up exactly.

Press a layer in the overview on the sheet to hide it on screen. The file always includes all the layers.

[[Fargehjelp]] suggests colours that go together, takes colours from an image and warns you about colours that will be hard to see on the paper. Light colours should be plotted before dark ones.

### Choose a colour in the colour wheel {#fargesirkel}

Press a colour field to open the colour wheel:

- Drag in the wheel to choose a colour, and use [[Lysstyrke]] to make it lighter or darker.
- If you have a colour code, type it in the [[Fargekode (hex)]] field.
- Press [[Kopier farge]], open another colour field and press [[Lim inn farge]] to use the same colour there.
- [[Ferdig]] keeps the colour, and [[Avbryt]] goes back to the one you had.

[[Hele designet i én farge]] gives all the layers the same colour. The layers are still separate in the SVG file.

### Harmonic proportions {#proporsjoner}

Under [[Harmoniske proporsjoner]] you can place and shape the drawing by the golden section, the rule of thirds and several other rules. The guide lines are only shown on screen. Here you also find [[Symmetri]], which mirrors or repeats the drawing around the centre.

## Shape, strokes and fill {#form}

### Draw the pattern inside a shape {#formvalg}

1. Open [[Form (avgrens mønsteret)]] and choose a shape, for example a heart, a leaf or a word.
2. Choose whether the pattern is drawn inside the shape, outside it or both.
3. Choose [[Ved formens kant]]: the lines can be clipped, or turn and follow the edge.
4. Adjust the size, rotation and position.

You can use your own shape from an SVG file or an image. A black shape on a white background works best. [[Mange former på arket]] gives a grid or a scatter of shapes.

### Change the strokes {#streker}

[[Streker: forstyrrelser, hjørner og noder]] works on all the algorithms.

| You want to | Use |
|---|---|
| Get a hand-drawn look | Hand tremor or noise under [[Forstyrrelse 1]] |
| Bend the whole drawing | Waves, swirl, lens or ripples in water |
| Round off sharp corners | [[Avrunding av hjørner]] |
| Get a thicker line than the pen gives | [[Tykkere strek]] |
| Draw each line twice | [[Doble og flere streker]] |
| Put dots or rings in the corners | [[Noder i streken]] |

Up to three disturbances can be combined. They can be limited to part of the sheet.

### Fill areas with a pattern {#fyll}

1. Open [[Fyll og skravering]] and choose design and fill, or only fill, under [[Vis]].
2. Choose [[Hva fylles]]: the spaces between the lines, closed shapes, the shape or the whole area.
3. Choose [[Fyllmønster]], [[Avstand (mm)]] and [[Vinkel (°)]].
4. Under [[Tetthet]] the fill can be denser in some places than in others.

The fill gets its own layer. If it is slow, increase [[Minste form som fylles (mm²)]].

In [[gen:celticKnot]] you can choose [[Inni båndet]], [[Rommene mellom båndene]] or both. The most important options are also in the panel for the knot. It is the same fill in both places, so a change in one shows in the other.

Patterns with their own fill work the same way, for example [[gen:truchet]], [[gen:mondrian]], [[gen:schotter]], [[gen:voronoi]] and [[gen:lowPoly]]. Turn on the fill in the panel for the pattern, and press [[Flere valg for fyllet]] to leave a gap towards the edge, vary the density or fill only some of the areas. [[Hva fylles]] is then set to [[Mønsterets egne felt (fliser, ruter, celler …)]].

> The distance between the fill lines should not be smaller than the width of the pen. Otherwise the paper can become wet and worn.

## Frame, marks, signature and copies {#ramme}

- **Frame:** Turn on [[Vis ramme]] under [[Ramme & merker]] and choose [[Rammestil]]. The frame can go around the design or along the edge of the sheet.
- **Marks:** The same section has crop marks, fold marks, holes for ring binders, a cut line and a QR code with the settings. Try scanning the QR code before you plot a lot.
- **Signature:** Turn on [[Skriv signatur i margen]] under [[Signatur]]. `{år}`, `{dato}` and `{seed}` are filled in. You can also upload your own signature as SVG.
- **Several copies:** [[Flere kopier på arket]] arranges the drawing in rows and columns, for example for cards. Each copy can be the same or a new variant. The cutting marks are on a layer of their own.
- **A series on one sheet:** [[Serie: hver kopi viser]] in [[Flere kopier på arket]] makes one cell for each step: more and more fantasy, new species, new variants or new levels of detail. The name of the step is written under each drawing, on a layer of its own.
- **Harmonise the drawing:** [[Harmonisering]] in [[Harmoniske proporsjoner]] gives softer curves, more even weight and clear main lines. Turn on [[Vis den rå tegningen bak (bare på skjermen)]] to compare. With [[Rå tegning, uendret]] everything is as before.
- **Tiles:** [[Lag en flis]] in [[Flere kopier på arket]] turns the pattern into a tile that can be repeated without the seam showing. Choose the number in [[Fliser i bredden]]: one to use the tile in another program, more to see them together.
- **Thick and thin strokes:** [[Tykkelsen langs streken]] in [[Streker: forstyrrelser, hjørner og noder]] can give thick main lines and thin small strokes, or a line that varies as if drawn by hand. Set [[Strektykkelse (mm, 0 = pennens egen)]] first.
- **Exhibition:** [[Utstilling og vegg]] under [[Papir & layout]] gives a mount, optical centre and several panels on the same sheet.

## Brush and paint {#maling}

1. Choose brush, brush pen or dip pen as [[Penntype]] under [[Penntype, pensel og maling]].
2. Turn on [[Dypp pennen i kar med maling eller blekk]].
3. Choose how often the plotter should dip. 40 to 80 mm of line suits a dip pen, and 100 to 250 mm a brush with watercolour.
4. Choose where the wells stand. They must be within reach of the plotter but outside the drawing. [[⇲ Gjør plass til karene i margen]] increases the margin just enough.
5. Turn on [[Tegn plasseringen av karene på eget lag]], and plot that layer first with a pencil. Put the wells on the marks.
6. Try a test sheet before you use good paper.

Light colours are painted first. You can ask for a pause before each layer, so the paint can dry. The pause and the speed are written as codes in the layer name, see [Codes in the layer names](#koder).

**[[gen:paintFromImage]]** divides an image into a few paint colours, one per layer, with strokes that follow the shape. **[[gen:paintByNumber]]** draws outlines and numbers for you to paint, or lets the plotter paint the areas. Both give a colour key with mixing advice.

## Prepare and simulate the plot {#klargjor}

### Make the plot shorter {#optimaliser}

Under [[Plotter-optimalisering]] the most important things are on from the start: duplicate lines are removed, lines that meet are joined, and the order is made as short as possible. Leave this on. If the plot still takes a long time, try this:

- Choose fewer lines or a larger distance in the algorithm.
- Set [[Linjer som henger sammen]] to one stroke, so the pen is lifted less often.
- Choose the thorough version of [[Sortering]].
- Split a long plot into several files with [[Del opp lange plott: høyst minutter per fil (0 = av)|short]].

[[Plottehastighet (mm/s)]] only affects the estimated time, not the speed of the plotter. Set it to what you use, and the time will be more accurate.

### See the plot before you start {#simuler}

{{shot:sim}}

Press [[▶ Simuler]]. The dot shows the pen: red when it is drawing and white when it is lifted. Under [[Simulering av plottet]] you choose speed, layer and view:

- **Air movements** show where the pen moves without drawing.
- **Ink on paper** shows roughly what the pen will look like.
- **The order in colours** goes from blue first to red last.
- **Density** shows where the pen passes the same place several times. A lot of red means the paper may get wet or worn. Increase the distance between the lines.

## Download {#lastned}

| Key | Button | Use it for |
|---|---|---|
| 1 | [[Eksporter SVG]] | Plotting from Inkscape. Correct size in millimetres and one layer per pen. |
| 2 | [[PDF med innstillinger]] | Archive. The cover has «PDF» in large letters, so the file is easy to find among the small pictures in the folder. The drawing is on page 2, followed by all the settings and a settings code. |
| 3 | [[PNG]] | Showing or sharing. |

[[Mer ▾]] has more formats: PDF with only the drawing, one SVG per layer, G-code, HPGL, DXF and several files together in a zip. The settings for these are under [[Eksport til andre formater]].

On iPad and iPhone you find the files in the Files app. If you have installed the program, the share sheet opens, where you can save to Files. Firefox opens PDFs in a new tab after they are saved. This can be changed in the Firefox settings, under applications and PDF.

### Give the design a name {#navn}

Type a name in the [[Designnavn]] field below the algorithm list. If you draw a Celtic plait and call it «Bird in forest», the files are named `Bird-in-forest_celtic-knots-and-interlace_simple-plait_v01.svg`, `.pdf` and `.png`. When you change the design, the next download gets `v02`. Under [[Versjoner]] you can bring back an earlier version. The image is not saved in the version and must be loaded again.

The algorithm is always part of the file name, and so is the species or type when one is chosen. If the name gets long, everything else is shortened first. Paste a file name into [[Søk etter algoritme]] to find the algorithm again.

Without a design name, the algorithm, type, format, seed, date and time are used. You can make your own template under [[Filnavn]].

## Plot with iDraw and Inkscape {#plott}

The steps also work for AxiDraw, NextDraw and other plotters that are controlled from Inkscape.

### Before the first plot {#forste}

1. Install Inkscape and the extension that comes with the plotter. Follow the instructions from the manufacturer.
2. Plot [[gen:penTest]] with the pen and paper you are going to use. See [Read the test sheet](#testark).

### Plot a drawing {#plottsteg}

1. Choose the same paper format in Urtica OpenPlot as the sheet you put in the plotter.
2. Download the SVG and open the file in Inkscape. Check that the document has the right size.
3. Tape the sheet down at all corners. For A3 you should also tape along the edges.
4. Put the pen in the home position, usually at the top left.
5. Set the height. With the pen up it should clear the sheet, and with the pen down it should just touch.
6. Open the iDraw extension. If the drawing has several layers, choose the layers tab and enter layer number 1.
7. Plot. Change the pen, enter the next layer number and plot again without moving the sheet.

### Speed and pressure {#fart}

These are starting values. Try them on the test sheet first.

| Pen | Drawing speed | Note |
|---|---|---|
| Ballpoint pen | 25 to 40 % | Too high a speed gives broken lines |
| Fineliner and gel pen | 30 to 50 % | A pause of 50 to 100 ms after lowering gives a smoother start |
| Brush and dip pen | 10 to 20 % | Lower slowly, and wait 150 to 300 ms for the paint to flow |

On A3, long movements can cause wobble. Lower the acceleration if the lines shake.

### Codes in the layer names {#koder}

The layers have names such as `1 Lag 1`. If you use a pause or speed per layer, the name also gets codes: `!` means a pause before the layer, and `+S` followed by a number means the speed in per cent. The codes are made for the AxiDraw software. It is not confirmed that all versions of the iDraw extension understand them, so try a small sheet with two layers first.

### Read the test sheet {#testark}

- **The hatching** shows how close the lines can be before the paper is saturated. Use that distance in your designs.
- **The circles** should be round and closed.
- **Backlash:** Lines that come from opposite sides should meet on the centre line.
- **Ink start:** Shows whether the pen gives ink right away on short lines.
- **Alignment:** The crosses from each pen should lie on top of each other.

## Save and share {#lagre}

- **Save on the device:** Type a name under [[Lagrede oppsett]] and press [[Lagre]]. Choose the setup and press [[Bruk]] to load it.
- **Move to another computer:** Press [[Eksporter som fil]], and import the file on the other computer. An SVG from Urtica OpenPlot can also be imported.
- **Share with others:** [[Del lenke]] copies a link that opens the program with the same settings. [[QR-kode (PNG)]] gives the same as an image.
- **Use a code:** Paste the settings code from a PDF and press [[Bruk koden]].

The setups are only saved in the browser you use. Keep important setups as a file. Images are not included in links and codes.

## Other machines {#maskiner}

This part is experimental. Always test in the air or on a scrap piece first. Choose [[🛠 Alle innstillinger]] and open [[Eksperimentelt: andre makerspace-maskiner]].

| Machine | File | Remember |
|---|---|---|
| Laser cutter | SVG or DXF | Cuts are red and scores are blue. The width of the cut is set in the laser software. |
| Vinyl cutter | SVG, HPGL or DXF | Only closed shapes are included, so the vinyl can be weeded. |
| Stickers (print and cut) | Zip with print and cut line | Enough margin for the corner marks. |
| Silhouette Cameo | DXF or SVG | The free version of Silhouette Studio reads DXF. |
| CNC router | G-code or DXF | Each layer can have its own depth. |
| Embroidery machine | PES, DST or EXP. JEF is made from PES, see below the table | Simple line drawings work best. |

**Embroidery machine from Janome or Elna:** These machines use JEF (`.jef`). Urtica OpenPlot does not make JEF itself, but a PES file can be converted for free:

1. Download the drawing as PES.
2. Install [Ink/Stitch](https://inkstitch.org/), a free extension for Inkscape.
3. Open the PES file in Inkscape and choose to save a copy.
4. Choose JEF as the file type. The steps are also described [by Ink/Stitch](https://inkstitch.org/docs/import-export).

Check that the drawing fits the embroidery hoop, and sew a sample first.

To go the other way, [[gen:vectorImport]] opens a file from another machine or a drawing program and draws it with a pen. Convert text to paths first. If you control the plotter without Inkscape, there is G-code for GRBL, Marlin and Klipper under [[Eksport til andre formater]].

## Install and use offline {#installer}

Press [[📲 Installer]] at the top. It shows the steps for the browser you use. The app gets its own icon and works offline after the first start.

| Device | What to do |
|---|---|
| iPhone and iPad | Open the address in Safari, press the Share button and add it to the Home Screen |
| Android | Press the install button in Chrome |
| Windows, macOS and Linux | Press the install button in Chrome or Edge |
| Mac with Safari | Add to Dock from the File menu (macOS 14 and later) |
| Firefox on Windows | Add the tab to the taskbar from the address bar |
| Firefox on Mac and Linux | Use the zip file below |

**Without installing:** Under [[Installer som app og bruk uten nett]] you can download the whole program as one file and open it with a double-click. The zip file also makes an icon on the desktop. Unpack it and read `LES-MEG.txt`. If you use Linux, save the file in your home folder.

**On macOS 15 and later** the installer may be blocked the first time. Close the message, go to Privacy & Security in System Settings and choose to open the file anyway.

**Offline**, place search, fetching map data and map areas you have not opened before do not work. In the offline file, the ready-made map areas and the demo image are also missing when you are offline. Everything else works.

**New versions** arrive automatically when you are online. If you are in the middle of something, the program asks first. The version you use is shown at the bottom of the panel. If you downloaded the offline file, you must download it again.

## Privacy and rights {#personvern}

### What is sent out {#data}

The program has no login and no tracking. Images, sound, fonts and settings stay in the browser. There are two exceptions:

- Place search and [[Hent kartdata]] send the search word or the map area to OpenStreetMap.
- [[🎤 Snakk inn]] may send the sound to Google, Microsoft or Apple, depending on the browser.

### Before you share a file {#delefil}

The SVG file contains the settings, including place names, dates and text you have written. Turn off [[Lagre innstillingene inne i SVG-filen (kan inneholde steder og tekst du har skrevet)|short]] under [[Filnavn]] before you share the file publicly. Links, QR codes and PDFs with settings contain the same information.

Be careful with maps, trips and star maps that show where you live or important dates. [[Glem alt som er lagret på denne enheten]] deletes everything the program remembers.

### Images you can use {#rettigheter}

Use your own images, or images you are allowed to use. A plotter drawing made from an image counts as an adaptation of the image.

| Label | What it means |
|---|---|
| Public domain or CC0 | Can be used freely, also in things you sell |
| CC BY | Can be used and sold when you name the creator |
| CC BY-SA | As CC BY, but the drawing must be shared under the same licence |
| NC | Cannot be used commercially |
| ND | Drawings made from the image cannot be shared |
| © or no label | You need permission |

Ask people in the picture before you publish or sell. Do not use logos and trademarks on things you sell. This is general advice, not legal advice.

Good places to look, where you must check the licence of each image: [Wikimedia Commons](https://commons.wikimedia.org/), [SMK Open](https://open.smk.dk/), [Rijksmuseum](https://www.rijksmuseum.nl/), [The Met](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access), [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/), [DigitaltMuseum](https://digitaltmuseum.no/) and [Openverse](https://openverse.org/).

The drawings you make are yours.

## Troubleshooting {#feil}

| Problem | Try this |
|---|---|
| The sheet is empty | Read the message on the sheet. Some algorithms need an image, a map file or an audio file. Also check that the layers are not hidden. |
| The calculation takes a long time | Lower settings marked ⚠, or press [[Avbryt]]. Use low detail while you experiment. |
| The plot takes too long | See [Make the plot shorter](#optimaliser). |
| The drawing is too dark or too dense | Increase the distance between the lines, or use [[− Demp]] on the area. |
| Light areas are empty | Use [[✚ Forsterk]], or increase [[Svartpunkt: så mye av det mørkeste blir helt mørkt|short]]. |
| The background is included | Turn on [[Fjern bakgrunn (papirtone, skygger)]], or use [[Viskelær]]. |
| The lines are broken into small pieces | Increase [[Hold svake streker sammen]] and [[Lukk glipper opp til (mm)|short]] in [[gen:centerline]]. |
| Many small specks | Increase [[Fjern flekker mindre enn (mm²)|short]]. |
| The seed changes nothing | The algorithm does not use randomness. Change the settings instead. |
| The map has no streets | Get street data, see [Get street data yourself](#osm). |
| The drawing has the wrong size in Inkscape | Check the paper format in both programs, and that the file was not scaled on import. |
| The colours do not line up | Turn on registration marks, and do not move the sheet between the layers. |
| The ballpoint pen starts without ink | Use [[Prøvestrek i margen før hvert lag]] or [[Startsløyfe for kulepenn (mm, 0 = av)|short]]. |
| The desktop icon shows the browser logo | Follow the advice under [[Installer som app og bruk uten nett]]. |

Found a bug, or missing something? Use [[Tilbakemelding]] in the panel, or write to [urticaopenplot@gmail.com](mailto:urticaopenplot@gmail.com). The settings code is included, so the design can be made again.

## All the algorithms {#alle}

The program has {{count}} algorithms in {{groups}} groups. The pictures show the default settings.

{{algorithms}}

## Useful tools {#verktoy}

| You want to make | Free tool |
|---|---|
| Cropping and contrast in images | [GIMP](https://www.gimp.org/), [Photopea](https://www.photopea.com/) |
| Shapes and signature as SVG | [Inkscape](https://inkscape.org/) |
| Shorter sound clips | [Audacity](https://www.audacityteam.org/) |
| 3D models (STL) | [Tinkercad](https://www.tinkercad.com/), [Printables](https://www.printables.com/) |
| Maps and your own map data | [QGIS](https://qgis.org/) |
| Further work on plotter files | [vpype](https://github.com/abey79/vpype) |
| Finding more plotter tools | [awesome-plotters](https://github.com/beardicus/awesome-plotters) |

## Sources and licence {#kilder}

The algorithms are written from scratch, but build on ideas, research and art from many people. Thanks to everyone below. The program itself has the licence GPL-3.0 (© 2026 Urtica design). The Urtica design logo and the Urtica OpenPlot icon are not part of the licence.

### Data and code from others {#datakilder}

{{datacredits}}

### Sources for the algorithms {#algokilder}

{{credits}}

### Read more {#litteratur}

{{literature}}
