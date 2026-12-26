// generators/credits.js
// Takk og kilder: hvem algoritmene, ideene og dataene kommer fra, med lenker.
// Algoritmene er skrevet fra bunnen av i dette prosjektet. Ideer og matematiske metoder er ikke
// beskyttet av opphavsrett, men de som fant dem opp og forklarte dem, skal krediteres.
// Data og kode fra andre er brukt etter lisensene deres (se DATA_CREDITS og LICENSES/).

const W = (page) => `https://en.wikipedia.org/wiki/${page}`;

const PERLIN = ['Ken Perlin: Perlin-støy (1983) og simplex-støy', W('Perlin_noise')];
const MARCHING = ['Lorensen og Cline: Marching Squares, 2D-utgaven av Marching Cubes (1987)', W('Marching_squares')];
const DELAUNAY = ['Boris Delaunay (1934) og Bowyer–Watson-algoritmen (1981)', W('Delaunay_triangulation')];
const HIDDEN = ['Skjult linjefjerning med dybdebuffer (Wolfgang Straßer og Ed Catmull, 1974)', W('Z-buffering')];
const SOBEL = ['Kantdeteksjon: Sobel (1968), Marr–Hildreth/DoG (1980) og John Canny (1986)', W('Canny_edge_detector')];
const HATCH = ['Skravering etter tone: tradisjonell grafikk og kobberstikk', W('Hatching')];
const RK4 = ['Runge–Kutta-integrasjon (Carl Runge og Martin Kutta, ca. 1900)', W('Runge%E2%80%93Kutta_methods')];

/** id → liste med [tekst, lenke] */
export const ALGO_CREDITS = {
  joyPlot: [
    ['Harold D. Craft: plott av pulsaren CP 1919 (1970), kjent fra Peter Savilles omslag til «Unknown Pleasures» (1979). Algoritmen lager egne linjer og gjenskaper ikke omslaget.', W('PSR_B1919%2B21')],
    PERLIN,
  ],
  flowField: [PERLIN, ['Tyler Hobbs: essayet «Flow Fields» om strømningsfelt i generativ kunst', 'https://www.tylerxhobbs.com/words/flow-fields'], ['Jobard og Lefer: jevnt fordelte strømlinjer (1997)', W('Streamlines,_streaklines,_and_pathlines')]],
  schotter: [['Georg Nees: «Schotter» (1968), en av de første datamaskintegningene', W('Georg_Nees')], ['Vera Molnár: «(Des)Ordres» og annen tidlig algoritmisk kunst', W('Vera_Moln%C3%A1r')]],
  noiseTopo: [PERLIN, MARCHING, ['Inigo Quilez: domenevridning (domain warping)', 'https://iquilezles.org/articles/warp/']],
  moire: [['Moiré-mønstre: interferens mellom to linjemønstre', W('Moir%C3%A9_pattern')]],
  spirograph: [['Hypotrokoider og epitrokoider (matematikk fra 1600-tallet)', W('Hypotrochoid')], ['Guido Grandi: rosekurver (1723)', W('Rose_(mathematics)')], ['Denys Fisher laget tegneleken Spirograph (1965). Spirograph er et registrert varemerke som tilhører en annen eier; dette programmet er ikke knyttet til det.', W('Spirograph')]],
  lissajous: [['Jules Antoine Lissajous (1857) og Nathaniel Bowditch (1815)', W('Lissajous_curve')]],
  mathCurves: [['Johan Gielis: superformelen (American Journal of Botany, 2003). Patentet US 7 620 527 er utløpt.', W('Superformula')], ['Temple H. Fay: sommerfuglkurven (1989)', W('Butterfly_curve_(transcendental)')], ['Gabriel Lamé: superellipsen (1818)', W('Superellipse')], ['Étienne Pascal: limaçon; Jakob Bernoulli: logaritmisk spiral', W('Lima%C3%A7on')]],
  modularCircle: [['Mary Everest Boole: kurvesøm (curve stitching), ca. 1900', W('Mary_Everest_Boole')], ['Gangetabell modulo n og kardioiden (Mathologer, «Times Tables, Mandelbrot and the Heart of Mathematics», 2015)', 'https://www.youtube.com/watch?v=qhbuKbxJsk8']],
  fractals: [['Benoît Mandelbrot (1980) og Gaston Julia (1918)', W('Mandelbrot_set')], ['Albert E. Bosman: Pythagoras-treet (1942)', W('Pythagoras_tree_(fractal)')], ['Apollonios fra Perga og Descartes\' sirkelteorem (1643)', W('Apollonian_gasket')], MARCHING],
  torusKnot: [['Torusknuter og knuteteori (Peter Guthrie Tait, 1800-tallet)', W('Torus_knot')], ['Lissajous-knuter (Bogle, Hearst, Jones og Stoilov, 1994)', W('Lissajous_knot')], ['Kløverbladknuten (formel fra knuteteorien)', W('Trefoil_knot')], ['Borromeiske ringer', W('Borromean_rings')], ['Hopf-lenken (Heinz Hopf, 1931)', W('Hopf_link')]],
  maze: [['Labyrintgenerering med dybde-først-søk (recursive backtracker); Jamis Buck: «Mazes for Programmers» (2015)', 'https://www.jamisbuck.org/mazes/']],
  cellularAutomaton: [['Stephen Wolfram: elementære cellulære automater (1983)', W('Elementary_cellular_automaton')], ['John Horton Conway: Game of Life (1970)', W("Conway%27s_Game_of_Life")]],
  crossStitch: [['Korssting: tradisjonell broderiteknikk', W('Cross-stitch')], ['Ink/Stitch: fri broderiutvidelse for Inkscape (GPL-3.0), inspirasjon for metodene; ingen kode er brukt', 'https://inkstitch.org/']],
  brushStrokes: [PERLIN, ['Tyler Hobbs: essayet «Flow Fields»', 'https://www.tylerxhobbs.com/words/flow-fields']],
  enso: [['Ensō: sirkelen i zen-buddhistisk kalligrafi (japansk tradisjon)', W('Ens%C5%8D')]],
  watercolorWash: [['Tyler Hobbs: «A Guide to Simulating Watercolor Paint with Generative Art» (2017), metoden med deformerte mangekanter i tynne lag', 'https://www.tylerxhobbs.com/words/a-guide-to-simulating-watercolor-paint-with-generative-art']],
  brushDabs: [['Helmut Vogel: modell for solsikkens frømønster (fyllotaksis, 1979)', W('Fermat%27s_spiral')]],
  truchet: [['Sébastien Truchet (1704) og Cyril Stanley Smith (1987)', W('Truchet_tiles')]],
  tenPrint: [['Commodore 64-programmet «10 PRINT CHR$(205.5+RND(1)); : GOTO 10» og boka av Nick Montfort m.fl. (2012)', 'https://10print.org/']],
  voronoi: [['Georgij Voronoj (1908): Voronoi-diagram', W('Voronoi_diagram')], DELAUNAY],
  mondrian: [['Inspirert av Piet Mondrian (1872–1944). Ingen av verkene hans er kopiert.', W('Piet_Mondrian')]],
  spaceFilling: [['Giuseppe Peano (1890), David Hilbert (1891), Bill Gosper (1973) og Wacław Sierpiński', W('Space-filling_curve')], ['Gosper-kurven', W('Gosper_curve')], ['Moore-kurven', W('Moore_curve')], ['Sierpinski-kurven', W('Sierpi%C5%84ski_curve')], ['Helge von Koch: Koch-snøfnugget (1904)', W('Koch_snowflake')], ['Kvadratisk Koch-kurve / Minkowski-pølse', W('Minkowski_sausage')], ['Paul Lévy: Lévy C-kurven', W('L%C3%A9vy_C_curve')], ['Dragekurven og terdragen', W('Dragon_curve')]],
  circlePacking: [['Sirkelpakking', W('Circle_packing')]],
  differentialGrowth: [['Anders Hoff (inconvergent): «Differential Line»', 'https://inconvergent.net/generative/differential-line/'], ['Jason Webb: eksperimenter med differensiell vekst', 'https://github.com/jasonwebb/2d-differential-growth-experiments']],
  spaceColonization: [['Runions, Lane og Prusinkiewicz: «Modeling Trees with a Space Colonization Algorithm» (2007)', 'http://algorithmicbotany.org/papers/colonization.egwnp2007.html'], ['Jason Webb: eksperimenter med romkolonisering', 'https://github.com/jasonwebb/2d-space-colonization-experiments']],
  lSystem: [['Aristid Lindenmayer (1968) og boka «The Algorithmic Beauty of Plants» (Prusinkiewicz og Lindenmayer, 1990)', 'http://algorithmicbotany.org/papers/#abop'], ['L-system', W('L-system')]],
  wood: [
    ['Lars Sandved Dalen (NIBIO) i Store norske leksikon: vedanatomi (ringporet og spredtporet ved, margstråler)', 'https://snl.no/vedanatomi'],
    ['Store norske leksikon: yteved (synlig kjerneved i furu og eik, ikke i gran og bjørk)', 'https://snl.no/yteved'],
    ['Schoch, Heller, Schweingruber og Kienast (WSL): «Wood anatomy of central European Species» (2004)', 'https://static.wsl.ch/land/products/dendro/key.pdf'],
    ['Penn State Extension: årringer i flatskårne planker (katedralmønster)', 'https://extension.psu.edu/what-exactly-are-growth-rings'],
    ['Øyvind Stranna Larsen i Store norske leksikon: kvist i trevirke', 'https://snl.no/kvist_-_i_trevirke'],
    ['Marco Carrer med flere: skjev vekst og smale årringer i einer (Ecology, 2025)', 'https://doi.org/10.1002/ecy.4514'],
    PERLIN,
  ],
  phyllotaxis: [['Helmut Vogel: «A better way to construct the sunflower head» (1979)', 'https://doi.org/10.1016/0025-5564(79)90080-4'], ['Fyllotaksis og Fibonacci-spiraler', W('Phyllotaxis')], ['Prusinkiewicz og Lindenmayer: «The Algorithmic Beauty of Plants», kap. 4 (1990)', 'http://algorithmicbotany.org/papers/#abop']],
  substrate: [['Jared Tarbell: «Substrate» (2003)', 'http://www.complexification.net/gallery/machines/substrate/']],
  physarum: [['Jeff Jones: «Characteristics of pattern formation and evolution in approximations of Physarum transport networks» (2010)', 'https://doi.org/10.1162/artl.2010.16.2.16202'], ['Sage Jenson: «physarum»', 'https://cargocollective.com/sagejenson/physarum'], MARCHING],
  dla: [['Witten og Sander: diffusjonsbegrenset aggregering (1981)', W('Diffusion-limited_aggregation')], ['Paul Bourke: «DLA – Diffusion Limited Aggregation»', 'https://paulbourke.net/fractals/dla/']],
  boids: [['Craig Reynolds: «Boids» (1987)', 'https://www.red3d.com/cwr/boids/']],
  sandLines: [['Anders Hoff (inconvergent): «Sand Spline»', 'https://inconvergent.net/generative/sand-spline/'], ['Japanske steinhager (karesansui)', W('Japanese_rock_garden')]],
  reactionDiffusion: [['Alan Turing: «The Chemical Basis of Morphogenesis» (1952)', W('Turing_pattern')], ['Gray–Scott-modellen og Karl Sims sin veiledning', 'https://www.karlsims.com/rd.html'], MARCHING],
  wireframe3d: [HIDDEN],
  vectorImport: [
    ['SVG 1.1 (W3C): baner, kurver og buer', 'https://www.w3.org/TR/SVG11/paths.html'],
    ['DXF-formatet (Autodesk, 1982)', W('AutoCAD_DXF')],
    ['G-code (RS-274) og LinuxCNC-dokumentasjonen', 'https://linuxcnc.org/docs/html/gcode.html'],
    ['HPGL (Hewlett-Packard Graphics Language)', W('HP-GL')],
    ['Broderiformatene DST, EXP og PES: beskrivelsen i pyembroidery av Tatarize og bidragsytere (MIT-lisens). Koden her er skrevet på nytt.', 'https://github.com/EmbroidePy/pyembroidery'],
    ['Carl de Boor: B-spline-evaluering (1972)', W('De_Boor%27s_algorithm')],
  ],
  meshModel: [HIDDEN, ['Platonske og arkimediske legemer (koordinater fra Wikipedia)', W('Archimedean_solid')], ['Karl Menger: Menger-svampen (1926)', W('Menger_sponge')], ['STL-formatet (3D Systems, 1987)', W('STL_(file_format)')], ['Henri Gouraud: myk skygge (1971)', W('Gouraud_shading')]],
  isometric: [['Isometrisk projeksjon', W('Isometric_projection')], HIDDEN, ['Henri Gouraud: myk skygge (1971)', W('Gouraud_shading')]],
  attractors: [['Edward Lorenz (1963), Otto Rössler (1976), René Thomas og flere', W('Lorenz_system')], ['Paul Bourke: Clifford- og de Jong-attraktorer', 'https://paulbourke.net/fractals/clifford/'], RK4],
  chladni: [['Ernst Chladni (1787): klangfigurer på vibrerende plater', W('Ernst_Chladni')]],
  fieldLines: [['Michael Faraday: feltlinjer', W('Field_line')], RK4],
  opArt: [['Inspirert av op-art (Bridget Riley, Victor Vasarely m.fl.). Ingen verk er kopiert.', W('Op_art')]],
  tessellation: [['Roger Penrose: Penrose-fliser (1974). Patentet (1979) er utløpt.', W('Penrose_tiling')], ['Jeff Preshing: forklaring av Robinson-trekanter', 'https://preshing.com/20110831/penrose-tiling-explained/'], ['E. H. Hankin (1925) og Craig S. Kaplan: islamske stjernemønstre fra polygoner', 'https://cs.uwaterloo.ca/~csk/publications/Papers/kaplan_2005.pdf']],
  celticKnot: [
    ['George Bain (1951), Peter Cromwell og Christian Mercat: keltiske knuter som medialgraf', W('Celtic_knot')],
    ['Triquetra og Salomos knute: tradisjonelle motiver (fri kulturarv)', W('Triquetra')],
    ['Triskele og spiraler fra La Tène-kunsten', W('Triskelion')],
    ['Meander og nøkkelmønstre (gresk nøkkel, keltisk nøkkelmønster)', W('Meander_(art)')],
    ['Keltisk kors med ring', W('Celtic_cross')],
  ],
  textFrame: [['Egen énstrekskrift, inspirert av Allen V. Hersheys plotterskrifter (1967). Ingen Hershey-data er brukt.', W('Hershey_fonts')]],
  photoSketch: [SOBEL, HATCH],
  vectorize: [MARCHING, ['Stuart Lloyd: k-means-gruppering av farger (1957)', W('K-means_clustering')]],
  paintFromImage: [['Stuart Lloyd: k-means-klynging av farger (1957)', W('K-means_clustering')], ['CIE L*a*b*-fargerom (1976)', W('CIELAB_color_space')], ['Gunilla Borgefors: avstandskart med chamfer-metoden (1986), strøk som følger formen', W('Distance_transform')], ['Bruno Jobard og Wilfrid Lefer: jevnt fordelte strømlinjer (1997)', W('Streamlines,_streaklines,_and_pathlines')], ['Kubelka–Munk: modell for blanding av pigmenter (forenklet)', W('Kubelka%E2%80%93Munk_theory')]],
  paintByNumber: [['Dan Robbins og Palmer Paint Company: maling etter tall (1950)', W('Paint_by_number')], ['Stuart Lloyd: k-means-klynging av farger (1957)', W('K-means_clustering')], ['Gunilla Borgefors: avstandskart med chamfer-metoden (1986), plassering av tallene', W('Distance_transform')], ['Kubelka–Munk: modell for blanding av pigmenter (forenklet)', W('Kubelka%E2%80%93Munk_theory')]],
  mapFromImage: [['Stuart Lloyd: k-means-klynging av farger (1957)', W('K-means_clustering')], ['CIE L*a*b*-fargerom (1976)', W('CIELAB_color_space')], ['Skjelettering (tynning) for smale streker', W('Topological_skeleton')], ['Morfologisk åpning skiller streker fra flater', W('Opening_(morphology)')], MARCHING],
  centerline: [['Skjelettering (tynning) av strektegninger', W('Topological_skeleton')], SOBEL],
  squiggleCam: [['Maksim Surguy: SquiggleCam, som navnet og ideen kommer fra. Koden her er skrevet på nytt.', 'https://github.com/msurguy/SquiggleCam']],
  spiralPortrait: [['Spiralportretter er en kjent penplotter-teknikk; arkimedisk spiral', W('Archimedean_spiral')]],
  rhythm: [['Proporsjon og rytme i design: Le Corbusier, «Le Modulor» (1948), og Fibonacci-rekken', W('Modulor')], ['Det gylne snitt', W('Golden_ratio')]],
  concentricRings: [['Konsentriske ringer modulert av bildet (penplotter-tradisjon)', W('Halftone')]],
  halftone: [['Halvtone: William Fox Talbot (1852) og trykketeknikken', W('Halftone')]],
  stippling: [['Adrian Secord: «Weighted Voronoi Stippling» (2002)', 'https://www.cs.ubc.ca/labs/imager/tr/2002/secord2002b/'], ['Stuart Lloyd: Lloyd-relaksering', W('Lloyd%27s_algorithm')]],
  shortStrokes: [['Skravering og «hatching» i tegning og grafikk', W('Hatching')], ['Kontur- og gradientretning: Sobel-operatoren', W('Sobel_operator')]],
  preciseLines: [SOBEL, ['Silvano Di Zenzo: «A note on the gradient of a multi-image» (1986), kanter fra alle fargekanalene samlet', 'https://doi.org/10.1016/0734-189X(86)90223-9'], ['Gabriel Taubin: glatting uten krymping (1995)', 'https://doi.org/10.1145/218380.218473']],
  colorLayer: [['Stuart Lloyd: k-means-klynging av farger (1957)', W('K-means_clustering')], ['CIE L*a*b*-fargerom (1976)', W('CIELAB_color_space')], ['Gunilla Borgefors: avstandskart med chamfer-metoden (1986), strøk som følger formen', W('Distance_transform')], HATCH],
  connectedSketch: [['Redwork-broderi (linjen går tilbake over strek som finnes)', W('Redwork')], ['Konturlinjer fra avstandskart (marching squares)', W('Marching_squares')], ['Minste utspente tre (Kruskal) for trådene', W('Kruskal%27s_algorithm')], ['Korteste vei (Dijkstra)', W('Dijkstra%27s_algorithm')], ['Farger fra bildet med k-means', W('K-means_clustering')]],
  tspArt: [['Robert Bosch og Craig S. Kaplan: TSP-kunst (2005)', 'https://archive.bridgesmathart.org/2005/bridges2005-301.html'], ['Handelsreisendes problem', W('Travelling_salesman_problem')]],
  imageFlow: [['Jobard og Lefer: jevnt fordelte strømlinjer (1997)', W('Streamlines,_streaklines,_and_pathlines')], PERLIN],
  stringArt: [['Petros Vrellis: «A New Way to Knit» (2016), strengkunst med datamaskin', 'https://artof01.com/vrellis/works/knit.html'], ['Strengkunst', W('String_art')]],
  lowPoly: [DELAUNAY],
  crossHatching: [HATCH],
  flowHatching: [HATCH],
  greedyLines: [['Grådig linjesøk, som i strengkunst og «linedraw»-verktøy for plottere', W('Greedy_algorithm')]],
  scribbleSketch: [HATCH],
  imageTopography: [MARCHING],
  topoContours: [MARCHING, ['Høydedata fra Kartverket, Copernicus og USGS (se «Takk og kilder»)', 'https://registry.opendata.aws/terrain-tiles/']],
  terrainJoy: [['Ridge lines som i Joy Plot', W('PSR_B1919%2B21')], ['Høydedata fra Kartverket, Copernicus og USGS (se «Takk og kilder»)', 'https://registry.opendata.aws/terrain-tiles/']],
  coastline: [MARCHING, ['Høydedata fra Kartverket, Copernicus og USGS (se «Takk og kilder»)', 'https://registry.opendata.aws/terrain-tiles/']],
  streetMap: [['Kartdata © OpenStreetMap-bidragsytere (ODbL)', 'https://www.openstreetmap.org/copyright']],
  figureGround: [['Giambattista Nolli: figur-grunn-kartet over Roma (1748)', W('Giambattista_Nolli')], ['Kartdata © OpenStreetMap-bidragsytere (ODbL)', 'https://www.openstreetmap.org/copyright']],
  gpxTrack: [['GPX-formatet (TopoGrafix)', 'https://www.topografix.com/gpx.asp'], ['Kartdata © OpenStreetMap-bidragsytere (ODbL)', 'https://www.openstreetmap.org/copyright']],
  worldMap: [['Natural Earth: kyst, landegrenser, innsjøer og elver (fri bruk, public domain)', 'https://www.naturalearthdata.com/about/terms-of-use/'], ['Equal Earth-projeksjonen: Šavrič, Patterson og Jenny (2018)', 'https://doi.org/10.1080/13658816.2018.1504949'], ['Natural Earth-projeksjonen: Tom Patterson', 'https://www.shadedrelief.com/NE_proj/'], ['Mollweide-, Mercator- og Lambert-projeksjonene', W('List_of_map_projections')]],
  orienteeringMap: [['IOF: International Specification for Orienteering Maps (ISOM 2017-2), farger og symboler (forenklet)', 'https://omapwiki.orienteering.sport/specifications/isom/'], ['Orienteringskart', W('Orienteering_map')], ['Kartdata © OpenStreetMap-bidragsytere (ODbL)', 'https://www.openstreetmap.org/copyright']],
  seaChart: [['Sjøkart og dybdekurver', W('Nautical_chart')], ['Bunnkartlegging (batymetri)', W('Bathymetry')], ['Kompassrose', W('Compass_rose')]],
  reliefMap: [['Johann Georg Lehmann: bakkestreker (1799)', W('Hachure_map')], ['Eduard Imhof: «Cartographic Relief Presentation» (1965/1982)', 'https://doi.org/10.1515/9783110844016'], ['Skyggelegging av terreng', W('Terrain_cartography')]],
  riverMap: [["J. F. O'Callaghan og D. M. Mark (1984): vannføring fra høydedata (D8)", 'https://doi.org/10.1016/S0734-189X(84)80011-0'], ['R. Barnes, C. Lehman og D. Mulla (2014): «Priority-flood», fylling av groper', 'https://doi.org/10.1016/j.cageo.2013.04.024'], ['Kartdata © OpenStreetMap-bidragsytere (ODbL)', 'https://www.openstreetmap.org/copyright']],
  circleMap: [['Kartdata © OpenStreetMap-bidragsytere (ODbL)', 'https://www.openstreetmap.org/copyright']],
  starMap: [['Olaf Frohn: d3-celestial (BSD-3), som stjernene, stjernebildene og Melkeveien er hentet fra', 'https://github.com/ofrohn/d3-celestial'], ['ESA: Hipparcos-katalogen', 'https://www.cosmos.esa.int/web/hipparcos'], ['Jean Meeus: «Astronomical Algorithms» (stjernetid og koordinater)', W('Jean_Meeus')]],
  audioWave: [['Web Audio API (W3C)', 'https://www.w3.org/TR/webaudio/'], ['Spektrogram og Fourier-transform', W('Spectrogram')], ['Anslagsdeteksjon (rytme) fra endring i lydstyrke', W('Onset_(audio)')], ['Tonehøyde fra spekteret (toppfrekvens)', W('Pitch_detection_algorithm')], ['Oscilloskop med forsinket kopi (Takens 1981)', W("Takens's_theorem")]],
  morseCode: [['Morsekode: Samuel Morse og Alfred Vail (1830- og 1840-årene)', W('Morse_code')], ['Internasjonal morsekode, ITU-R M.1677-1', 'https://www.itu.int/rec/R-REC-M.1677-1-200910-I/'], ['Web Speech API (talegjenkjenning)', 'https://webaudio.github.io/web-speech-api/']],
  jigsaw: [['Puslespill: John Spilsbury lagde de første (1760-årene)', W('Jigsaw_puzzle')], ['Idé til puslespill og kalender som plotterark: Plotcaster (Click Clack Labs)', 'https://www.plotcaster.com']],
  calendar: [['Ukenummer etter ISO 8601 (uke 1 har årets første torsdag)', W('ISO_week_date')], ['Idé til puslespill og kalender som plotterark: Plotcaster (Click Clack Labs)', 'https://www.plotcaster.com']],
  penTest: [['Nonius-skala: Pierre Vernier (1631)', W('Vernier_scale')]],
  harmonograph: [['Hugh Blackburn (1844) og harmonografen', W('Harmonograph')]],
  pintograph: [['Pintograf (lissajous-tegnemaskin)', W('Harmonograph')]],
  cycloidMachine: [['Cycloid Drawing Machine av Joe Freedman (2015)', 'https://www.kickstarter.com/projects/1765367532/cycloid-drawing-machine'], ['Guilloché', W('Guilloch%C3%A9')]],
  epicycles: [['Ptolemaios: episykler; Fourier-rekker', W('Deferent_and_epicycle')], ['Peter Maurer: Maurer-roser (1987)', W('Maurer_rose')]],
  guilloche: [['Guilloché: graveringsmønstre på urskiver og pengesedler', W('Guilloch%C3%A9')]],
  chaosPendulum: [['Dobbelpendel', W('Double_pendulum')], RK4],
  landscape: [PERLIN, ['Ridge lines og skjult linjefjerning', W('Hidden-line_removal')]],
  fantasyMap: [PERLIN, MARCHING, ['Martin O\'Leary: «Generating fantasy maps»', 'https://mewo2.com/notes/terrain/']],
  skyline: [['Skjult linjefjerning med horisontmetoden', W('Hidden-line_removal')]],
  metroMap: [['Harry Beck: London Underground-kartet (1931), oktilineære linjer', W('Harry_Beck')]],
  cityMap: [['Watabou: «Medieval Fantasy City Generator», inspirasjon til genererte byer', 'https://watabou.github.io/'], PERLIN],
};

/** Felles motorer som brukes av mange algoritmer. */
export const ENGINE_CREDITS = [
  ['Tommy Ettinger: Mulberry32 tilfeldighetsgenerator (CC0, fri bruk)', 'https://gist.github.com/tommyettinger/46a874533244883189143505d203312c'],
  ['Cohen–Sutherland linjeklipping (1967)', W('Cohen%E2%80%93Sutherland_algorithm')],
  ['Ramer–Douglas–Peucker forenkling av linjer (1972–73)', W('Ramer%E2%80%93Douglas%E2%80%93Peucker_algorithm')],
  PERLIN,
  MARCHING,
];

/** Designlære: harmoniske proporsjoner og farger. */
export const DESIGN_CREDITS = [
  ['Inspirasjon: Plot Lab av Lenka Planietová (flere generatorer i samme tegning, hvert lag plassert for seg)', 'https://plotlab.studio/about'],
  ['Inspirasjon: Plotcaster av Click Clack Labs (puslespill, kalender, Marlin- og Klipper-G-code)', 'https://www.plotcaster.com'],
  ['Det gylne snitt (Euklid: «Elementer», bok VI)', W('Golden_ratio')],
  ['Fibonacci-tallene (Leonardo av Pisa, «Liber Abaci», 1202)', W('Fibonacci_sequence')],
  ['Sølvsnittet og Pell-tallene', W('Silver_ratio')],
  ['Det plastiske tallet og Padovan-tallene (Dom Hans van der Laan, 1928)', W('Plastic_ratio')],
  ['Rot-rektangler og A-formatene (ISO 216)', W('ISO_216')],
  ['Tredjedelsregelen (John Thomas Smith, 1797)', W('Rule_of_thirds')],
  ['Pythagoreiske musikalske forhold: oktav, kvint og kvart', W('Pythagorean_tuning')],
  ['Le Corbusier: Modulor (1948)', W('Modulor')],
  ['Jay Hambidge: dynamisk symmetri, «The Elements of Dynamic Symmetry» (1926)', W('Jay_Hambidge')],
  ['Islamsk geometrisk ornamentikk', W('Islamic_geometric_patterns')],
  ['Vesica piscis i gotisk arkitektur', W('Vesica_piscis')],
  ['Den gylne vinkelen (137,5°) og bladstillinger', W('Golden_angle')],
  ['Fargeblindhet-visningen: Machado, Oliveira og Fernandes, «A Physiologically-based Model for Simulation of Color Vision Deficiency» (IEEE TVCG, 2009)', 'https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html'],
  ['Symmetrigrupper: speiling, rotasjon og kalejdoskop (rosettgrupper)', W('Point_groups_in_two_dimensions')],
  ['Logaritmisk spiral (Jacob Bernoulli, «spira mirabilis»)', W('Logarithmic_spiral')],
  ['Johannes Itten: «Kunst der Farbe» (1961), fargekontrastene', W('Johannes_Itten')],
  ['Josef Albers: «Interaction of Color» (1963)', W('Josef_Albers')],
  ['Fargeharmonier og fargesirkelen', W('Color_scheme')],
  ['CIE L*a*b* og fargeforskjell ΔE', W('Color_difference')],
  ['Kontrastforhold (W3C WCAG 2.2)', 'https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio'],
  ['Optisk midte og visuell balanse (ACM SIGGRAPH: «Balance in composition»)', 'https://education.siggraph.org/static/HyperGraph/design/composition/balance_in_composition.htm'],
];

/** Data og kode fra andre, med lisens. */
export const DATA_CREDITS = [
  ['QR-koder: «QR Code Generator for JavaScript» av Kazuhiko Arase (MIT-lisens). «QR Code» er et registrert varemerke for DENSO WAVE.', 'https://github.com/kazuhikoarase/qrcode-generator'],
  ['p5.js (Processing Foundation), LGPL-2.1: forhåndsvisningen på skjermen', 'https://p5js.org/'],
  ['opentype.js av Frederik De Bleser og bidragsytere (MIT-lisens, med tiny-inflate av Devon Govett): leser skriftfiler (TTF, OTF, WOFF) til «Skrift fra fil»', 'https://github.com/opentypejs/opentype.js'],
  ['SIL Open Font License: skrifter med denne lisensen kan brukes fritt i egne tegninger', 'https://openfontlicense.org/'],
  ['d3-celestial av Olaf Frohn, BSD-3-Clause: stjernedata, stjernebilder og Melkeveien (lisensteksten ligger i LICENSES/)', 'https://github.com/ofrohn/d3-celestial'],
  ['Høydedata fra Terrain Tiles (Tilezen/Mapzen) på AWS Open Data: «Norway terrain data © Kartverket» (CC BY 4.0); «Europe terrain data produced using Copernicus data and information funded by the European Union – EU-DEM layers»; SRTM og GMTED2010 «courtesy of the U.S. Geological Survey»; ETOPO1 (NOAA)', 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md'],
  ['Natural Earth (naturalearthdata.com): kyst, grenser, innsjøer og elver i verdenskartet, fri bruk (public domain)', 'https://www.naturalearthdata.com/about/terms-of-use/'],
  ['OpenStreetMap: kartdata © OpenStreetMap-bidragsytere, lisens ODbL. Stedssøk med Nominatim og gatedata med Overpass følger bruksreglene deres.', 'https://www.openstreetmap.org/copyright'],
  ['Demolyden er laget av programmet selv. Demobildet (ammonitt-gravyr) er lastet opp av eieren av prosjektet.', ''],
];

export function creditsFor(id) {
  return ALGO_CREDITS[id] || [];
}
