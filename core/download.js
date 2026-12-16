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
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return true;
}
