import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type ReplayRecording = {
  id: string;
  meetingId: string;
  occurrenceId: string;
  sessionDate: string;
  durationSeconds: number;
  blobUrl: string;
  pathname: string;
  bytes: number;
  status: "ready";
  createdAt: string;
};

export type ReplayManifest = {
  currentId: string;
  recordings: ReplayRecording[];
};

export const EMPTY_MANIFEST: ReplayManifest = { currentId: "", recordings: [] };

const MANIFEST_PATH = "replays/manifest.json";
const memory: { manifest: ReplayManifest; files: Map<string, Buffer> } = {
  manifest: { currentId: "", recordings: [] },
  files: new Map(),
};

function blobConfigured() {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

function previewFallback() {
  return process.env.VERCEL_ENV === "preview" || process.env.REPLAY_STORE === "memory" || process.env.NODE_ENV === "test";
}

function tmpDir() {
  return process.env.REPLAY_STORE_DIR || "/tmp/wva-replays";
}

async function readTmpManifest(): Promise<ReplayManifest | null> {
  try {
    const raw = await readFile(join(tmpDir(), "manifest.json"), "utf8");
    return JSON.parse(raw) as ReplayManifest;
  } catch {
    return null;
  }
}

async function writeTmpManifest(manifest: ReplayManifest) {
  await mkdir(tmpDir(), { recursive: true });
  await writeFile(join(tmpDir(), "manifest.json"), JSON.stringify(manifest));
}

function newerManifest(left: ReplayManifest | null, right: ReplayManifest | null) {
  if (!left) return right;
  if (!right) return left;
  const leftAt = left.recordings.at(-1)?.createdAt || "";
  const rightAt = right.recordings.at(-1)?.createdAt || "";
  if (right.recordings.length !== left.recordings.length) return right.recordings.length > left.recordings.length ? right : left;
  return rightAt > leftAt ? right : left;
}

async function readCacheManifest(): Promise<ReplayManifest | null> {
  try {
    const { getCache } = await import("@vercel/functions");
    const cache = getCache({ namespace: "wva-replay" });
    const first = await cache.get("manifest");
    await new Promise((resolve) => setTimeout(resolve, 400));
    const second = await cache.get("manifest");
    const left = first && typeof first === "object" ? (first as ReplayManifest) : null;
    const right = second && typeof second === "object" ? (second as ReplayManifest) : null;
    return newerManifest(left, right);
  } catch {
    /* Preview cache is optional. */
  }
  return null;
}

async function writeCacheManifest(manifest: ReplayManifest) {
  try {
    const { getCache } = await import("@vercel/functions");
    await getCache({ namespace: "wva-replay" }).set("manifest", manifest, { ttl: 60 * 60 * 24 * 14, name: "replay-manifest" });
  } catch {
    /* Preview cache is optional. */
  }
}

export async function readManifest(): Promise<ReplayManifest> {
  if (blobConfigured()) {
    const { get } = await import("@vercel/blob");
    const result = await get(MANIFEST_PATH, { access: "public", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return { ...EMPTY_MANIFEST, recordings: [] };
    const text = await new Response(result.stream).text();
    const parsed = JSON.parse(text) as ReplayManifest;
    return {
      currentId: parsed.currentId || "",
      recordings: Array.isArray(parsed.recordings) ? parsed.recordings : [],
    };
  }
  if (!previewFallback()) return { ...EMPTY_MANIFEST, recordings: [] };
  if (process.env.REPLAY_STORE === "memory" || process.env.NODE_ENV === "test") return memory.manifest;
  return (await readCacheManifest()) || (await readTmpManifest()) || memory.manifest;
}

export async function writeManifest(manifest: ReplayManifest) {
  if (blobConfigured()) {
    const { put } = await import("@vercel/blob");
    await put(MANIFEST_PATH, JSON.stringify(manifest), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
    return;
  }
  if (!previewFallback()) throw new Error("Replay storage is not configured");
  memory.manifest = manifest;
  if (process.env.REPLAY_STORE === "memory" || process.env.NODE_ENV === "test") return;
  await writeTmpManifest(manifest);
  await writeCacheManifest(manifest);
}

export async function storeRecording(pathname: string, body: ReadableStream | Buffer, contentType = "video/mp4") {
  if (blobConfigured()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(pathname, body, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      multipart: true,
    });
    return { url: blob.url, pathname: blob.pathname };
  }
  if (!previewFallback()) throw new Error("Replay storage is not configured");
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(await new Response(body).arrayBuffer());
  memory.files.set(pathname, buffer);
  await mkdir(tmpDir(), { recursive: true });
  await writeFile(join(tmpDir(), pathname.replaceAll("/", "_")), buffer);
  return { url: `/api/replay/media/${encodeURIComponent(pathname)}`, pathname };
}

export async function readStoredRecording(pathname: string) {
  const cached = memory.files.get(pathname);
  if (cached) return cached;
  try {
    return await readFile(join(tmpDir(), pathname.replaceAll("/", "_")));
  } catch {
    return null;
  }
}

export async function verifyStoredRecording(url: string, expectedBytes = 0) {
  const absolute = url.startsWith("http") ? url : `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}${url}`;
  const response = await fetch(absolute, { method: "HEAD", signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const retry = await fetch(absolute, { method: "GET", headers: { Range: "bytes=0-1" }, signal: AbortSignal.timeout(15000) });
    if (!retry.ok && retry.status !== 206) throw new Error(`Replay verify failed with ${retry.status}`);
  }
  const length = Number(response.headers.get("content-length") || "0");
  if (expectedBytes > 0 && length > 0 && length !== expectedBytes) throw new Error("Replay verify size mismatch");
  if (length === 0 && expectedBytes === 0 && !response.ok) throw new Error("Replay verify found an empty file");
  return true;
}

export function currentRecording(manifest: ReplayManifest) {
  return manifest.recordings.find((row) => row.id === manifest.currentId && row.status === "ready") || null;
}

export function resetMemoryStore() {
  memory.manifest = { currentId: "", recordings: [] };
  memory.files.clear();
}
