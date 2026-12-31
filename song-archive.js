// Songs that left rotation keep their page, cover and beats on the station's
// disk. Their audio lives in object storage, and the disk holds a limited
// working copy. Without storage settings every song simply stays on the disk.
const fs = require("node:fs");
const path = require("node:path");
const {Readable} = require("node:stream");
const {createHash, randomUUID} = require("node:crypto");

const NOTE = "audio.stored.json"; // beside meta.json: where the audio is kept, and what it must hash to
const SETTINGS = ["ENDPOINT","REGION","BUCKET","ACCESS_KEY","SECRET_KEY"].map(name => "JAM_S3_" + name);
const MAX_BYTES = 256 * 1024 * 1024;
const IN_USE_MS = 60 * 60 * 1000;
const sha = bytes => createHash("sha256").update(bytes).digest("hex");

function createRemote(env = process.env, timeoutMs = 20000) {
  const missing = SETTINGS.filter(name => !env[name]);
  if (missing.length === SETTINGS.length) return null;
  if (missing.length) throw Error("Song storage needs " + missing.join(", "));
  const [endpoint, region, bucket, accessKeyId, secretAccessKey] = SETTINGS.map(name => env[name]);
  const {AwsClient} = require("aws4fetch");
  const client = new AwsClient({accessKeyId, secretAccessKey, region, service:"s3", retries:1});
  const send = async (key, init, signal = AbortSignal.timeout(timeoutMs)) => {
    const reply = await client.fetch(new URL(`/${bucket}/${key}`, endpoint).href, {...init, signal});
    if (!reply.ok) {
      await reply.body?.cancel();
      throw Object.assign(Error(`song storage answered ${reply.status}`),
        // One lost song is no reason to give up on storage as a whole.
        init.method === "GET" && reply.status === 404 && {code:"BAD_COPY"});
    }
    return reply;
  };
  return {
    // The digest is part of the signature, so storage refuses damaged bytes.
    put: async (key, bytes) => { await (await send(key, {method:"PUT", body:bytes,
      headers:{"X-Amz-Content-Sha256":sha(bytes)}})).arrayBuffer(); },
    /** The stored bytes as they arrive. Only silence ends a slow transfer. */
    get: async function* (key) {
      const quiet = new AbortController();
      const listen = () => setTimeout(() => quiet.abort(Error("song storage went quiet")), timeoutMs);
      let timer = listen();
      try {
        const reply = await send(key, {method:"GET"}, quiet.signal);
        for await (const chunk of reply.body) { clearTimeout(timer); yield chunk; timer = listen(); }
      } finally { clearTimeout(timer); quiet.abort(); }
    },
  };
}

/** `busy` names the songs that must stay on the disk: on air, queued or recently aired. */
function createSongArchive({library, remote, limitBytes, busy = () => [], now = Date.now, log = console.warn}) {
  if (remote && !(limitBytes >= 0)) throw Error("JAM_LIBRARY_DISK_MB must be a number of megabytes");
  const used = new Map(), fetching = new Map(), lost = new Set();
  let trouble = false, sweeping = null, counts = {stored:0, onDisk:0, bytesOnDisk:0};
  const saved = dir => path.dirname(path.resolve(dir)) === path.resolve(library);
  const plain = file => typeof file === "string" && file === path.basename(file) && file !== NOTE;

  function note(dir, file) {
    if (!saved(dir)) return null;
    try {
      const kept = JSON.parse(fs.readFileSync(path.join(dir, NOTE), "utf8"));
      return kept.file === file && Number.isSafeInteger(kept.size) && /^[a-f0-9]{64}$/.test(kept.sha256) ? kept : null;
    } catch { return null; }
  }
  /** The audio's size wherever it is, or null when the song has none. */
  function size(dir, file) {
    if (!plain(file)) return null;
    try { return fs.statSync(path.join(dir, file)).size; }
    catch { return note(dir, file)?.size ?? null; }
  }
  /** Whether the song can start now. Storage that just failed does not count. */
  function ready(dir, file) {
    if (!plain(file)) return false;
    return fs.existsSync(path.join(dir, file)) || Boolean(remote && !trouble && !lost.has(path.basename(dir)) && note(dir, file));
  }
  /** For the shared timeline, which must never wait: whether the audio is on the disk.
      A stored song is skipped this time and fetched for the next. */
  function onDisk(dir, file) {
    if (!plain(file)) return false;
    if (fs.existsSync(path.join(dir, file))) return true;
    if (fetching.size < 2 && ready(dir, file)) local(dir, file).catch(() => {});
    return false;
  }
  async function reach(action) {
    try { const value = await action(); trouble = false; return value; }
    catch (error) {
      if (error.code === "BAD_COPY") { trouble = false; throw error; } // it did answer
      if (!trouble) log("[jam] song storage unavailable:", error.message);
      trouble = true;
      throw error;
    }
  }
  const objectKey = (dir, kept) => `songs/${path.basename(dir)}/${kept.sha256}`;
  /** Passes the stored bytes on as they arrive, and throws at the end unless they were the right ones. */
  async function download(dir, kept, take = () => {}) {
    const wrong = () => Object.assign(Error("stored song does not match its note"), {code:"BAD_COPY"});
    await reach(async () => {
      const digest = createHash("sha256");
      let bytes = 0;
      for await (const chunk of remote.get(objectKey(dir, kept))) {
        bytes += chunk.length;
        if (bytes > kept.size) throw wrong();
        digest.update(chunk);
        await take(chunk);
      }
      if (bytes !== kept.size || digest.digest("hex") !== kept.sha256) throw wrong();
    });
  }
  // One transfer serves everybody who asks for the song. `at` is the file that
  // grows, and `grown` settles at each step and at the end.
  function transfer(dir, file, kept) {
    const full = path.join(dir, file), part = path.join(dir, `.${randomUUID()}.part`);
    const job = {at:part, bytes:0, error:null, ended:false};
    let wake;
    const wait = () => { job.grown = new Promise(resolve => { wake = resolve; }); };
    const step = () => { const told = wake; wait(); told(); };
    wait();
    job.done = (async () => {
      const handle = await fs.promises.open(part, "wx");
      try {
        await download(dir, kept, async chunk => {
          await handle.appendFile(chunk);
          job.bytes += chunk.length;
          step();
        });
        await handle.close();
        fs.renameSync(part, full);
        job.at = full;
        lost.delete(path.basename(dir));
      } finally {
        await handle.close();
        if (job.at === part) await fs.promises.rm(part, {force:true});
      }
    })().catch(error => {
      if (error.code === "BAD_COPY") lost.add(path.basename(dir));
      job.error = error;
      throw error;
    }).finally(() => { job.ended = true; fetching.delete(full); step(); });
    job.done.catch(() => {}); // a listener who left has nobody to tell
    fetching.set(full, job);
    return job;
  }
  /** The transfer that brings a song only storage has, or null when the disk has it. */
  function bring(dir, file) {
    const full = path.join(dir, file);
    if (saved(dir)) used.set(path.basename(dir), now());
    if (fs.existsSync(full)) return null;
    const kept = plain(file) && note(dir, file);
    if (!kept) throw Object.assign(Error("no audio"), {code:"ENOENT"});
    if (!remote) throw Error("song storage is not set up");
    return fetching.get(full) || transfer(dir, file, kept);
  }
  /** A path that can be read now. Fetches the whole song first when only storage has it. */
  async function local(dir, file) {
    await bring(dir, file)?.done;
    return path.join(dir, file);
  }
  /** For a listener: {file} when the disk has the song. Otherwise {size, read}
      as soon as its first bytes are here; read(start, end) keeps pace with the rest. */
  async function open(dir, file) {
    const job = bring(dir, file), full = path.join(dir, file);
    if (!job) return {file:full};
    while (!job.bytes && !job.ended) await job.grown;
    if (job.error) throw job.error;
    const total = size(dir, file);
    async function* read(start, end) {
      if (job.error) throw job.error;
      const fd = fs.openSync(job.at, "r"); // no pause since the check, so the file is there
      try {
        for (let from = start; from <= end;) {
          // The last byte waits for the check, so a damaged song never ends well.
          const grown = job.grown, sound = job.ended ? total : Math.min(job.bytes, total - 1);
          const ready = Math.min(end + 1, sound) - from;
          if (job.error) throw job.error;
          if (ready > 0) {
            const chunk = Buffer.allocUnsafe(Math.min(ready, 65536));
            const count = await new Promise((resolve, reject) =>
              fs.read(fd, chunk, 0, chunk.length, from, (error, n) => error ? reject(error) : resolve(n)));
            if (!count) throw Error("song ended early");
            from += count;
            yield chunk.subarray(0, count);
          } else if (job.ended) throw Error("song ended early");
          else await grown;
        }
      } finally { fs.closeSync(fd); }
    }
    return {size:total, read:(start, end) => Readable.from(read(start, end), {objectMode:false})};
  }

  // The signed digest makes storage refuse damaged bytes. pass() reads the copy
  // back before the disk gives up its own.
  async function store(dir, file) {
    const bytes = await fs.promises.readFile(path.join(dir, file));
    const kept = {file, size:bytes.length, sha256:sha(bytes)};
    await reach(() => remote.put(objectKey(dir, kept), bytes));
    const temporary = path.join(dir, `.${randomUUID()}.part`);
    const handle = await fs.promises.open(temporary, "wx");
    try { await handle.writeFile(JSON.stringify(kept)); await handle.sync(); } finally { await handle.close(); }
    await fs.promises.rename(temporary, path.join(dir, NOTE));
    // The note must outlast a power cut before the audio may go.
    const folder = await fs.promises.open(dir, "r");
    try { await folder.sync(); } finally { await folder.close(); }
    return kept;
  }
  // Runs without a pause between its checks and the removal, so that no
  // listener can ask for the song in between.
  function release(song) {
    const {id, dir, file, stat} = song, kept = note(dir, file), full = path.join(dir, file);
    if (!kept || new Set(busy()).has(id) || now() - (used.get(id) ?? 0) < IN_USE_MS) return false;
    const current = fs.statSync(full);
    if (current.size !== kept.size || current.mtimeMs !== stat.mtimeMs || current.ino !== stat.ino) return false;
    fs.unlinkSync(full);
    return true;
  }
  async function survey() {
    const songs = [];
    for (const id of await fs.promises.readdir(library)) {
      if (!/^[a-f0-9]{16}$/.test(id)) continue;
      const dir = path.join(library, id);
      try {
        const {file} = JSON.parse(await fs.promises.readFile(path.join(dir, "meta.json"), "utf8"));
        if (!plain(file)) continue;
        for (const name of await fs.promises.readdir(dir)) if (/^\.[a-f0-9-]{36}\.part$/.test(name)) {
          const left = path.join(dir, name); // a fetch that a restart cut off
          if (now() - (await fs.promises.stat(left)).mtimeMs > IN_USE_MS) await fs.promises.rm(left, {force:true});
        }
        const stat = await fs.promises.lstat(path.join(dir, file)).catch(() => null);
        if (stat?.isFile() || note(dir, file)) songs.push({id, dir, file, stat});
      } catch { /* no metadata: not a song */ }
    }
    return songs;
  }
  async function pass() {
    const songs = await survey();
    const present = songs.filter(song => song.stat);
    let bytes = present.reduce((sum, song) => sum + song.stat.size, 0);
    const tally = () => { counts = {stored:songs.filter(song => note(song.dir, song.file)).length,
      onDisk:present.length, bytesOnDisk:bytes}; };
    tally();
    // One damaged song must not hold up the others. Storage that is away stops the pass.
    const each = async (song, action) => {
      try { return await action(); }
      catch (error) {
        if (trouble) throw error;
        log("[jam] song", song.id, "stays on the disk:", error.message);
      }
    };
    if (trouble) {
      const known = songs.find(song => note(song.dir, song.file));
      if (known) await each(known, () => download(known.dir, note(known.dir, known.file)));
    }
    for (const song of present) if (!note(song.dir, song.file))
      await each(song, async () => { await store(song.dir, song.file); counts.stored++; });
    // A shared song's audio has a second name on the disk, so removing one frees nothing.
    const order = present.filter(song => song.stat.nlink === 1)
      .sort((a, b) => (used.get(a.id) ?? a.stat.mtimeMs) - (used.get(b.id) ?? b.stat.mtimeMs));
    for (const song of order) {
      if (bytes <= limitBytes) break;
      // The last look before the only local copy goes: storage must still return it.
      const released = await each(song, async () => {
        const kept = note(song.dir, song.file);
        if (!kept) return false;
        const here = await fs.promises.readFile(path.join(song.dir, song.file));
        try {
          if (sha(here) !== kept.sha256) throw Object.assign(Error("the disk has other bytes than its note"), {code:"BAD_COPY"});
          await download(song.dir, kept);
        } catch (error) {
          // Forget the note, so that the next pass stores what the disk has.
          if (error.code === "BAD_COPY") await fs.promises.rm(path.join(song.dir, NOTE), {force:true});
          throw error;
        }
        return release(song);
      });
      if (!released) continue;
      bytes -= song.stat.size;
      present.splice(present.indexOf(song), 1);
    }
    tally();
  }
  const sweep = () => remote ? sweeping ||= pass().finally(() => { sweeping = null; }) : Promise.resolve();
  function start() {
    if (!remote) return;
    const turn = () => sweep().catch(error => log("[jam] song storage pass stopped:", error.message))
      .finally(() => setTimeout(turn, (trouble ? 1 : 10) * 60000).unref());
    setTimeout(turn, 5 * 60000).unref(); // by then a deploy has stopped the copy of the station before this one
  }
  return {size, ready, onDisk, local, open, sweep, start, status:() => ({enabled:Boolean(remote), trouble, lost:lost.size, ...counts})};
}

module.exports = {createSongArchive, createRemote};
