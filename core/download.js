// core/download.js
// Lagrer en fil hos brukeren. Vanlig nettleser: <a download>.
// Publisert som Claude-artifact: bruker plattformens «downloads»-funksjon,
// fordi vanlige nedlastinger er sperret i den innebygde rammen.

let claudeDownloads; // undefined = ikke sjekket, null = ikke tilgjengelig

async function getClaudeDownloads() {
  if (claudeDownloads !== undefined) return claudeDownloads;
  if (!window.claude?.use) return (claudeDownloads = null);
  try {
    claudeDownloads = await Promise.race([
      window.claude.use('downloads'),
      new Promise((r) => setTimeout(() => r(null), 4000)),
    ]);
  } catch {
    claudeDownloads = null;
  }
  return claudeDownloads;
}

function isIosStandalone() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
  return ios && standalone;
}

/** data: string | Blob */
export async function saveFile(filename, data, mime = 'application/octet-stream') {
  const dl = await getClaudeDownloads();
  if (dl) {
    try {
      await dl.save({ filename, data });
      return true;
    } catch (err) {
      console.warn('[penplotter] Nedlasting avvist eller feilet:', err);
      return false;
    }
  }
  // Installert app på iPad/iPhone: nedlastinger fra blob virker dårlig der (kjente WebKit-feil),
  // så delingsarket brukes i stedet. Der velges «Arkiver i Filer».
  if (isIosStandalone() && typeof File === 'function' && navigator.canShare) {
    try {
      const file = new File([data], filename, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return true;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return false;
      console.warn('[penplotter] Deling feilet, prøver vanlig nedlasting:', err);
    }
  }
  // Alltid application/octet-stream: Safari på iPad og iPhone åpner ellers PDF, SVG og tekst
  // i en ny fane i stedet for å laste ned, selv med download-attributtet. Filnavnet tar vare på typen.
  const blob = new Blob([data], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  // Firefox på datamaskin lagrer PDF-en og åpner den i tillegg i en ny fane, fordi «Åpne i Firefox» er
  // Firefox sin egen standard for PDF. Det styres av filendelsen, så siden kan ikke slå det av; appen forklarer det.
  if (/\.pdf$/i.test(filename) && /Firefox\//.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent)) {
    window.dispatchEvent(new CustomEvent('urtica:firefox-pdf'));
  }
  return true;
}
