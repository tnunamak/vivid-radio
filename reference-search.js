// Let the interpreter identify musical entities. Only search for names and
// titles, never attach the station state, the listener profile or the brief.
const key = s => s.normalize("NFKD").toLowerCase().replace(/[\p{M}\p{P}\p{Z}]/gu, "");
function name(value) {
  return typeof value === "string" && /^[\p{L}\p{M}\p{N} .,’'&+!()$-]{1,80}$/u.test(value)
    ? value.trim() : "";
}

async function searchReferences(queries, signal, search = fetch) {
  if (!Array.isArray(queries)) return [];
  const seen = new Set();
  const results = await Promise.all(queries.slice(0, 3).map(async q => {
    const artist = name(q?.artist), title = name(q?.title);
    if ((!artist && !title) || (q?.artist && !artist) || (q?.title && !title)) return [];
    const term = [artist,title].filter(Boolean).join(" ");
    if (seen.has(term)) return [];
    seen.add(term);
    const timeout = AbortSignal.timeout(3200);
    const url = new URL("https://itunes.apple.com/search");
    url.search = new URLSearchParams({term,entity:"song",limit:16});
    try {
      const response = await search(url, {
        signal:signal ? AbortSignal.any([signal,timeout]) : timeout, redirect:"error",
      });
      if (!response.ok) return [];
      const {results} = await response.json();
      const matches = results.filter(row =>
        typeof row.artistName === "string" && typeof row.trackName === "string" &&
        (!artist || key(artist) === key(row.artistName)) &&
        (!title || key(title) === key(row.trackName)));
      // A title alone can point at several entirely different records.
      if (new Set(matches.map(row=>row.artistId)).size !== 1) return [];
      const titles = new Set();
      return matches.filter(row => {
        if (titles.has(row.trackName)) return false;
        titles.add(row.trackName);
        return true;
      }).slice(0,6).map(row => ({
        artist:row.artistName.slice(0,100), title:row.trackName.slice(0,120),
        album:String(row.collectionName || "").slice(0,120),
        genre:String(row.primaryGenreName || "").slice(0,60),
      }));
    } catch {
      signal?.throwIfAborted();
      return [];
    }
  }));
  return results.flat();
}
module.exports = {searchReferences};
