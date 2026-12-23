import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync, spawnSync } from "node:child_process";

const action = process.argv[2] || "status";
const arg1 = process.argv[3];
const arg2 = process.argv[4];

const OUT_DIR = path.resolve("out");
const CHUNK_DIR = path.resolve("out/chunks");
const LOG_DIR = path.resolve("out/logs");

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(CHUNK_DIR, { recursive: true });
fs.mkdirSync(LOG_DIR, { recursive: true });

function hasCmd(cmd) {
  const res = spawnSync(process.platform === "win32" ? "where" : "which", [cmd], {
    encoding: "utf8",
  });
  return res.status === 0;
}

function detectGlMode() {
  if (process.env.NOIRFRAME_GL) return process.env.NOIRFRAME_GL;
  if (hasCmd("nvidia-smi")) {
    const r = spawnSync("nvidia-smi", ["--query-gpu=name", "--format=csv,noheader"], {
      encoding: "utf8",
    });
    if (r.status === 0 && r.stdout.trim()) {
      return "angle-egl";
    }
  }
  return process.platform === "win32" ? "angle" : "swiftshader";
}

function probeMp4(filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).size < 15000) return null;
  if (!hasCmd("ffprobe")) return { ok: true, skipped: true };
  const res = spawnSync(
    "ffprobe",
    [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=codec_name,pix_fmt,width,height,r_frame_rate:format=duration",
      "-of", "json",
      filePath,
    ],
    { encoding: "utf8" },
  );
  if (res.status !== 0) return null;
  try {
    const data = JSON.parse(res.stdout);
    const stream = data.streams?.[0];
    const duration = Number(data.format?.duration ?? 0);
    if (!stream || duration <= 0) return null;
    return {
      ok: true,
      codec: stream.codec_name,
      pixFmt: stream.pix_fmt,
      width: Number(stream.width),
      height: Number(stream.height),
      fps: stream.r_frame_rate,
      duration,
    };
  } catch {
    return null;
  }
}

function verifyMp4Strict(filePath, expected = {}) {
  const sizeMb = fs.existsSync(filePath)
    ? (fs.statSync(filePath).size / (1024 * 1024)).toFixed(2)
    : "0";
  const info = probeMp4(filePath);
  if (!info) {
    console.error(`[verify] FAIL: missing or corrupt MP4 -> ${filePath}`);
    process.exitCode = 1;
    return false;
  }
  if (info.skipped) {
    console.warn(`[verify] WARN: ffprobe missing; file exists (${sizeMb} MB)`);
    return true;
  }
  console.log(
    `[verify] ${path.basename(filePath)} | ${sizeMb} MB | ${info.width}x${info.height} | ${info.fps} fps | ${info.codec} (${info.pixFmt}) | ${info.duration.toFixed(2)}s`,
  );
  const errors = [];
  if (expected.width && info.width !== expected.width) {
    errors.push(`width ${info.width} !== ${expected.width}`);
  }
  if (expected.height && info.height !== expected.height) {
    errors.push(`height ${info.height} !== ${expected.height}`);
  }
  if (expected.minDuration && info.duration < expected.minDuration) {
    errors.push(`duration ${info.duration.toFixed(2)}s < ${expected.minDuration}s`);
  }
  if (info.pixFmt && !["yuv420p", "yuvj420p"].includes(info.pixFmt)) {
    errors.push(`pixel format ${info.pixFmt} not Android-safe 4:2:0`);
  }
  if (errors.length) {
    console.error(`[verify] FAIL: ${errors.join("; ")}`);
    process.exitCode = 1;
    return false;
  }
  console.log("[verify] PASS");
  return true;
}

function uniqueOutput(baseName) {
  const candidate = path.join(OUT_DIR, `${baseName}.mp4`);
  if (!fs.existsSync(candidate)) return candidate;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return path.join(OUT_DIR, `${baseName}_${stamp}.mp4`);
}

function renderChunk(compId, outPath, frameRange, gl) {
  const args = [
    "npx remotion render src/index.ts",
    compId,
    `"${outPath}"`,
    frameRange ? `--frames=${frameRange}` : "",
    "--codec=h264",
    "--pixel-format=yuv420p",
    "--crf=18",
    "--concurrency=1",
    `--gl=${gl}`,
  ]
    .filter(Boolean)
    .join(" ");
  execSync(args, { stdio: "inherit" });
}

function runChunked(compId, chunkSize, totalFrames, expected) {
  const gl = detectGlMode();
  console.log(
    `[noirframe] Rendering ${compId} (${totalFrames} frames, chunk=${chunkSize}, gl=${gl}, yuv420p, concurrency=1)`,
  );

  const chunks = [];
  for (let start = 0; start < totalFrames; start += chunkSize) {
    const end = Math.min(totalFrames - 1, start + chunkSize - 1);
    const chunkPath = path.join(CHUNK_DIR, `${compId}_${start}_${end}.mp4`);
    chunks.push(chunkPath);

    if (probeMp4(chunkPath)) {
      console.log(`[resume] Verified & skipping valid chunk ${path.basename(chunkPath)}`);
      continue;
    } else if (fs.existsSync(chunkPath)) {
      console.warn(`[resume] Corrupt chunk detected; re-rendering ${path.basename(chunkPath)}`);
      fs.rmSync(chunkPath, { force: true });
    }

    console.log(`[chunk] ${start}-${end} -> ${path.basename(chunkPath)}`);
    renderChunk(compId, chunkPath, `${start}-${end}`, gl);
  }

  const concatTxt = path.join(CHUNK_DIR, `${compId}_concat.txt`);
  fs.writeFileSync(
    concatTxt,
    chunks.map((c) => `file '${c.replace(/\\/g, "/")}'`).join("\n"),
  );

  const finalPath = uniqueOutput(`${compId.toLowerCase()}_cloud`);
  execSync(
    `ffmpeg -y -f concat -safe 0 -i "${concatTxt}" -c:v copy -c:a aac -b:a 192k -movflags +faststart "${finalPath}"`,
    { stdio: "inherit" },
  );
  verifyMp4Strict(finalPath, expected);
  console.log(`[done] Ready to download: ${finalPath}`);
}

switch (action) {
  case "install": {
    console.log("[noirframe] Installing dependencies...");
    const cmd = fs.existsSync("package-lock.json")
      ? "npm ci --no-audit --no-fund"
      : "npm install --no-audit --no-fund";
    execSync(cmd, { stdio: "inherit" });
    console.log("[noirframe] Install complete.");
    break;
  }

  case "check": {
    console.log("=== NOIRFRAME ENVIRONMENT CHECK ===");
    console.log("OS:", os.platform(), os.arch(), "CPUs:", os.cpus().length);
    console.log("RAM:", (os.totalmem() / 1e9).toFixed(1), "GB total,", (os.freemem() / 1e9).toFixed(1), "GB free");
    console.log("Node:", process.version);
    console.log("npm:", hasCmd("npm") ? "OK" : "MISSING");
    console.log("ffmpeg:", hasCmd("ffmpeg") ? "OK" : "MISSING");
    console.log("ffprobe:", hasCmd("ffprobe") ? "OK" : "MISSING");
    console.log("chromium:", hasCmd("chromium") || hasCmd("google-chrome") ? "OK" : "will use Remotion headless shell");
    console.log("GPU (nvidia-smi):", hasCmd("nvidia-smi") ? "DETECTED" : "NONE (using CPU fallback)");
    console.log("Selected GL mode:", detectGlMode());
    console.log("===================================");
    break;
  }

  case "test-3s": {
    const gl = detectGlMode();
    const out = uniqueOutput("the_last_room_test_3s");
    console.log(`[test-3s] Rendering 3-second test (frames 0-89, 480x854, yuv420p, ${gl})`);
    renderChunk("TheLastRoomPreview", out, "0-89", gl);
    verifyMp4Strict(out, { width: 480, height: 854, minDuration: 2.8 });
    break;
  }

  case "preview": {
    const gl = detectGlMode();
    const out = uniqueOutput("the_last_room_preview_480p");
    console.log(`[preview] Rendering 480x854 preview (${gl}, yuv420p) -> ${path.basename(out)}`);
    renderChunk("TheLastRoomPreview", out, null, gl);
    verifyMp4Strict(out, { width: 480, height: 854, minDuration: 9.5 });
    break;
  }

  case "render-720p": {
    runChunked("TheLastRoom720p", Number(arg1 || 75), Number(arg2 || 300), {
      width: 720,
      height: 1280,
      minDuration: Number(arg2 || 300) / 30 - 0.5,
    });
    break;
  }

  case "render":
  case "resume": {
    runChunked("TheLastRoom", Number(arg1 || 75), Number(arg2 || 300), {
      width: 1080,
      height: 1920,
      minDuration: Number(arg2 || 300) / 30 - 0.5,
    });
    break;
  }

  case "status":
  default: {
    const mp4s = fs.readdirSync(OUT_DIR).filter((f) => f.endsWith(".mp4"));
    const chunks = fs.readdirSync(CHUNK_DIR).filter((f) => f.endsWith(".mp4"));
    console.log("=== NOIRFRAME STUDIO STATUS ===");
    console.log("Completed MP4s:", mp4s.length ? mp4s.join(", ") : "none yet");
    console.log("Cached chunks:", chunks.length);
    console.log("Commands: install | check | test-3s | preview | render-720p | render | resume | status");
    console.log("===============================");
    break;
  }
}
