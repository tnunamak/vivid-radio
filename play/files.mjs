// The files a phone may ask for. The lab server and the station's image both read this list,
// so a tool, a test or a note can never be published by accident.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const ROOT = fileURLToPath(new URL(".", import.meta.url));
// The match in the sea (heart/river): what it plays with, and not its own page, picture and tests.
export const RIVER = /^heart\/river\/(bridge|first|hands|match|remembers|rules|song|sound|view|visit)\.mjs$/;
export const OPEN = new RegExp(RIVER.source + "|" + /^((index|early)\.html|app\.(css|mjs)|climb\.(html|mjs|json)|steps\.json|gather\.mjs|manifest\.webmanifest|(kit|games|space)\/[a-z]+\.mjs|versions\/[a-z]+(-[a-z]+)?\.mjs|art\/[a-z]+\.(webp|png)|demos\/[a-z]+\.json|next\/([a-z]+(-[a-z]+)*\/)?(index\.html|manifest\.webmanifest|[a-z]+(-[a-z]+)*\.mjs))$/.source);
export const files = () => readdirSync(ROOT, { recursive: true }).map(f => f.replaceAll("\\", "/")).filter(f => OPEN.test(f)).sort();
