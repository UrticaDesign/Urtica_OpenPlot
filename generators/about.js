// generators/about.js
// Korte fagtekster som vises i panelet under bildealgoritmene (Urtica 25. des., steg 5):
// om prikkekunst og om å forberede bildet. Hver kilde har lenke (etikkregel: kreditér med lenke).

const W = (page) => `https://en.wikipedia.org/wiki/${page}`;

/** Om prikkekunst: hvor teknikkene kommer fra. Hvert punkt er [tekst, [lenketekst, url]]. */
export const ABOUT_DOT_ART = {
  title: 'Om prikkekunst',
  items: [
    ['Punktering (stippling): tegnere og gravører bygger opp skygge med tusenvis av prikker. Brukes fortsatt i vitenskapelig illustrasjon.', ['Stippling', W('Stippling')]],
    ['Pointillisme: Georges Seurat og Paul Signac malte med små prikker av rene farger fra 1880-årene. Øyet blander fargene på avstand.', ['Pointillisme', W('Pointillism')]],
    ['Halvtone og Ben-Day-prikker: trykkerier gjør gråtoner om til prikker av ulik størrelse. Benjamin Day laget prikkrasteret i 1879, og Roy Lichtenstein gjorde det kjent i popkunsten.', ['Ben-Day-prikker', W('Ben-Day_dots')]],
    ['Spiraler og sirkler som prikker: en prikk kan tegnes som en liten spiral eller sirkel i ett strøk, så pennen fyller flaten uten å løftes. Det gir en jevnere sort med kulepenn.', null],
    ['Aboriginsk prikkekunst fra Australia, kjent fra Papunya Tula-bevegelsen fra 1971, bærer historier og kunnskap som tilhører bestemte folk. Bruk prikker som teknikk, men ikke kopier motiver, symboler eller fortellinger. Kjøp gjerne fra kunstsentre som eies av aboriginske kunstnere.', ['Papunya Tula', W('Papunya_Tula')]],
  ],
};

/** Slik forbereder du bildet: gjelder alle bildealgoritmer. */
export const PREPARE_IMAGE = {
  title: 'Slik forbereder du bildet',
  items: [
    ['Beskjær til motivet, så det fyller bildet. Bruk beskjæring i «Bilde» eller et annet program først.', null],
    ['Jevnt lys og en rolig, lys bakgrunn gir best resultat. «Fjern bakgrunn» hjelper på ensfargede bakgrunner.', null],
    ['Mørkt i bildet blir mange streker eller prikker. Er alt for mørkt, hev hvitpunktet; er alt for blekt, hev svartpunktet i tonekurven.', null],
    ['Prøv først med færre punkter eller streker, og øk når helheten ser riktig ut. Prikkene bør ikke være mindre enn pennens strekbredde.', null],
    ['Bildet behandles bare i nettleseren din. Spør om lov før du plotter et bilde av andre, og bruk bare bilder du har rett til å bruke.', null],
  ],
};

/** Hvilke algoritmer som får teksten om prikkekunst. */
export const DOT_ART_IDS = ['stippling', 'halftone', 'crossStitch', 'tspArt'];
