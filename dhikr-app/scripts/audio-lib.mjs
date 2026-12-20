// Shared audio helpers (ffmpeg): used by fetch-adhkar.mjs and prepare-audio.mjs.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";

export function requireFfmpeg() {
  try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); }
  catch { console.error("ffmpeg is not installed. Install it: https://ffmpeg.org/download.html"); process.exit(1); }
}

// Trim silence at both ends, level loudness, mono 64 kbps MP3 (~0.5 MB per minute).
export const FILTER = [
  "aresample=44100",   // first: loudnorm can hang on 24 kHz input after silenceremove (ffmpeg bug)
  "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15",
  "areverse",
  "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.3",
  "areverse",
  "loudnorm=I=-16:TP=-1.5:LRA=11"
].join(",");

export function duration(file) {
  return +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim();
}

/** Speech segments [start, end] in seconds (silence = below -35 dB for 0.35 s or more). */
export function speechSegments(file) {
  const log = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "silencedetect=noise=-35dB:d=0.35", "-f", "null", "-"],
    { encoding: "utf8" }).stderr;
  const total = duration(file);
  const silences = [];
  let start = null;
  for (const m of log.matchAll(/silence_(start|end): ([\d.]+)/g)) {
    if (m[1] === "start") start = +m[2];
    else { silences.push([start ?? 0, +m[2]]); start = null; }
  }
  if (start !== null) silences.push([start, total]);
  const segs = []; let t = 0;
  for (const [s, e] of silences) { if (s - t > 0.05) segs.push([t, s]); t = e; }
  if (total - t > 0.05) segs.push([t, total]);
  // Merge blips (< 0.25 s, e.g. breath or click) into the previous segment.
  return segs.reduce((out, seg) => {
    if (out.length && seg[1] - seg[0] < 0.25) out[out.length - 1][1] = seg[1]; else out.push([...seg]);
    return out;
  }, []);
}

/**
 * Where the spoken instruction at the end starts (e.g. "ثلاث مرات" after the dhikr), or null.
 * Rule: the last speech segment is short (≤ 3 s), comes after a clear pause (≥ 0.5 s),
 * and the dhikr before it is longer than the instruction.
 */
export function instructionCut(file) {
  const segs = speechSegments(file);
  if (segs.length < 2) return null;
  const last = segs[segs.length - 1], prev = segs[segs.length - 2];
  const tail = last[1] - last[0], gap = last[0] - prev[1];
  if (tail <= 3 && gap >= 0.5 && prev[1] - segs[0][0] > tail) return +(prev[1] + 0.1).toFixed(2);
  return null;
}

export function encode(src, dst, cutAt = null) {
  execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", src,
    ...(cutAt ? ["-t", String(cutAt)] : []),
    "-vn", "-af", FILTER, "-ac", "1", "-ar", "44100", "-b:a", "64k", "-map_metadata", "-1", dst], { timeout: 120000 });
}

/** Writes public/audio/list.json from every <id>.mp3 whose id is known. Returns the list. */
export function writeList(audioDir, knownIds) {
  const files = [], unknown = [];
  for (const name of fs.readdirSync(audioDir).sort()) {
    if (!name.endsWith(".mp3")) continue;
    const id = name.slice(0, -4);
    if (!knownIds.has(id)) { unknown.push(name); continue; }
    const buf = fs.readFileSync(path.join(audioDir, name));
    files.push({ id, v: crypto.createHash("sha1").update(buf).digest("hex").slice(0, 8),
      sec: Math.round(duration(path.join(audioDir, name)) * 10) / 10, kb: Math.round(buf.length / 1024) });
  }
  fs.writeFileSync(path.join(audioDir, "list.json"), JSON.stringify({ files }, null, 1) + "\n");
  return { files, unknown };
}
