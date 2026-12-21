#!/usr/bin/env node
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const API = "https://musicbrainz.org/ws/2";
const USER_AGENT = process.env.MYAI_CATALOG_USER_AGENT ||
  "MyAI-Music/0.2.0 (discography metadata indexer; https://github.com/compmoy47-sudo/MyAI-music)";
const args = process.argv.slice(2);

function option(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

function parseCsv(text) {
  const rows = [];
  let row = [], value = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"' && value.length === 0) quoted = true;
    else if (char === ",") { row.push(value.trim()); value = ""; }
    else if (char === "\n") { row.push(value.trim()); if (row.some(Boolean)) rows.push(row); row = []; value = ""; }
    else if (char !== "\r") value += char;
  }
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  const [header, ...data] = rows;
  if (!header) return [];
  return data.map((values) => Object.fromEntries(header.map((key, index) => [key, values[index] || ""])));
}

let lastRequestAt = 0;
async function waitForSlot() {
  const delay = Math.max(0, 1100 - (Date.now() - lastRequestAt));
  if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
}

async function requestJson(path) {
  const url = path.startsWith("http") ? path : API + path;
  for (let attempt = 0; attempt < 5; attempt++) {
    await waitForSlot();
    lastRequestAt = Date.now();
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(30000),
    });
    if (response.ok) return response.json();
    if (response.status === 503 || response.status === 429) {
      const pause = Math.min(30000, 3000 * (attempt + 1));
      console.warn(`MusicBrainz rate limited this request; retrying in ${pause} ms.`);
      await new Promise((resolve) => setTimeout(resolve, pause));
      continue;
    }
    const body = await response.text();
    throw new Error(`MusicBrainz ${response.status} for ${url}: ${body.slice(0, 300)}`);
  }
  throw new Error(`MusicBrainz stayed rate-limited: ${url}`);
}

function normalizeName(value) {
  return String(value || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function parseCount(value) {
  return Number(String(value || "").replace(/[\s,]/g, ""));
}

const input = resolve(option("--input", "data/qualifying-artists.csv"));
const output = resolve(option("--output", "data/catalog-index.json"));
const checkpointPath = resolve(option("--checkpoint", "data/catalog-checkpoint.json"));
const threshold = parseCount(option("--threshold", "500000"));
const maxArtists = parseCount(option("--max-artists", "0"));
const dryRun = args.includes("--dry-run");

const csv = parseCsv(await readFile(input, "utf8"));
const qualifying = csv.filter((artist) => {
  const count = parseCount(artist.yandex_monthly_listeners);
  return artist.artist_name && Number.isFinite(count) && count >= threshold &&
    artist.metric_period && artist.metric_source;
});

if (!qualifying.length) {
  throw new Error("No qualifying rows found. Add an authorized artist audience report with artist_name, yandex_monthly_listeners, metric_period and metric_source.");
}

await mkdir(dirname(output), { recursive: true });
let catalog = { schemaVersion: 1, updatedAt: new Date().toISOString(), artists: [] };
let checkpoint = { completedArtistKeys: [], failed: [] };

try { catalog = JSON.parse(await readFile(output, "utf8")); } catch {}
try { checkpoint = JSON.parse(await readFile(checkpointPath, "utf8")); } catch {}

const completed = new Set(checkpoint.completedArtistKeys || []);
const queue = qualifying.filter((artist) => !completed.has(normalizeName(artist.artist_name)));
const work = maxArtists > 0 ? queue.slice(0, maxArtists) : queue;

async function save() {
  catalog.updatedAt = new Date().toISOString();
  await writeFile(output, JSON.stringify(catalog, null, 2) + "\n");
  await writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2) + "\n");
}

for (const sourceArtist of work) {
  const name = sourceArtist.artist_name.trim();
  const key = normalizeName(name);
  console.log(`\nIndexing ${name} (Yandex monthly audience: ${sourceArtist.yandex_monthly_listeners}; period: ${sourceArtist.metric_period})`);

  try {
    const search = await requestJson(`/artist/?query=${encodeURIComponent(name)}&limit=5&fmt=json`);
    const candidates = search.artists || [];
    if (!candidates.length) throw new Error("No MusicBrainz artist match.");

    candidates.sort((a, b) => {
      const exactA = normalizeName(a.name) === key ? 1 : 0;
      const exactB = normalizeName(b.name) === key ? 1 : 0;
      return exactB - exactA || Number(b.score || 0) - Number(a.score || 0);
    });
    const match = candidates[0];
    const artistRecord = {
      source: {
        artistName: name,
        yandexMonthlyListeners: parseCount(sourceArtist.yandex_monthly_listeners),
        metricPeriod: sourceArtist.metric_period,
        metricSource: sourceArtist.metric_source,
        artistProfileUrl: sourceArtist.artist_profile_url || "",
        importedAt: new Date().toISOString(),
      },
      musicbrainz: {
        id: match.id,
        name: match.name,
        sortName: match["sort-name"] || "",
        country: match.country || "",
        disambiguation: match.disambiguation || "",
        matchScore: Number(match.score || 0),
      },
      releaseGroups: [],
      releases: [],
      status: "indexing",
    };

    let offset = 0;
    while (true) {
      const page = await requestJson(`/release-group/?artist=${match.id}&limit=100&offset=${offset}&fmt=json`);
      const groups = page["release-groups"] || [];
      artistRecord.releaseGroups.push(...groups.map((group) => ({
        id: group.id,
        title: group.title,
        firstReleaseDate: group["first-release-date"] || "",
        primaryType: group["primary-type"] || "",
        secondaryTypes: group["secondary-types"] || [],
        artistCredit: group["artist-credit"] || [],
      })));
      console.log(`  Release groups: ${artistRecord.releaseGroups.length} / ${page["release-group-count"] || "?"}`);
      if (groups.length < 100 || offset + groups.length >= Number(page["release-group-count"] || 0)) break;
      offset += groups.length;
    }

    for (const group of artistRecord.releaseGroups) {
      let releaseOffset = 0;
      while (true) {
        const page = await requestJson(`/release/?release-group=${group.id}&limit=100&offset=${releaseOffset}&fmt=json`);
        const releases = page.releases || [];
        for (const release of releases) {
          const detail = await requestJson(`/release/${release.id}?inc=recordings+artist-credits+isrcs&fmt=json`);
          const media = (detail.media || []).map((disc) => ({
            position: disc.position,
            format: disc.format || "",
            title: disc.title || "",
            tracks: (disc.tracks || []).map((track) => ({
              position: track.position,
              number: track.number,
              title: track.title,
              length: track.length || null,
              recordingId: track.recording?.id || "",
              isrcs: track.recording?.isrcs || [],
              artistCredit: track["artist-credit"] || track.recording?.["artist-credit"] || [],
            })),
          }));
          artistRecord.releases.push({
            id: detail.id,
            title: detail.title,
            date: detail.date || "",
            country: detail.country || "",
            status: detail.status || "",
            barcode: detail.barcode || "",
            releaseGroupId: group.id,
            media,
          });
        }
        await save();
        if (releases.length < 100 || releaseOffset + releases.length >= Number(page["release-count"] || 0)) break;
        releaseOffset += releases.length;
      }
    }

    artistRecord.status = "complete";
    const oldIndex = catalog.artists.findIndex((entry) => normalizeName(entry.source.artistName) === key);
    if (oldIndex >= 0) catalog.artists[oldIndex] = artistRecord;
    else catalog.artists.push(artistRecord);
    completed.add(key);
    checkpoint.completedArtistKeys = [...completed];
    checkpoint.failed = (checkpoint.failed || []).filter((entry) => entry.key !== key);
    console.log(`  Complete: ${artistRecord.releaseGroups.length} release groups, ${artistRecord.releases.length} releases.`);
    await save();
  } catch (error) {
    checkpoint.failed = [...(checkpoint.failed || []).filter((entry) => entry.key !== key), {
      key, artistName: name, error: error instanceof Error ? error.message : String(error),
      failedAt: new Date().toISOString(),
    }];
    console.error(`  Failed: ${checkpoint.failed.at(-1).error}`);
    await save();
    if (dryRun) break;
  }
}

console.log(`\nFinished this batch. Indexed artists: ${completed.size}. Remaining in source: ${Math.max(0, qualifying.length - completed.size)}.`);
console.log(`Catalog: ${output}`);
console.log(`Checkpoint: ${checkpointPath}`);
