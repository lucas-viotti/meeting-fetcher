import * as fs from "node:fs";
import * as path from "node:path";
import { PendingManifestSchema } from "./types.js";
import type { PendingManifest, PendingMeetingExtraction } from "./types.js";

export function readManifest(manifestPath: string): PendingManifest {
  if (!fs.existsSync(manifestPath)) {
    return { lastUpdated: new Date().toISOString(), extractions: [] };
  }
  const raw = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  return PendingManifestSchema.parse(raw);
}

export function writeManifest(
  manifestPath: string,
  manifest: PendingManifest
): void {
  const dir = path.dirname(manifestPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = manifestPath + ".tmp";
  fs.writeFileSync(tmpPath, JSON.stringify(manifest, null, 2));
  fs.renameSync(tmpPath, manifestPath);
}

export function appendExtraction(
  manifestPath: string,
  extraction: PendingMeetingExtraction
): void {
  const manifest = readManifest(manifestPath);
  const key = `${extraction.date}:${extraction.slug}`;
  const idx = manifest.extractions.findIndex(
    (e) => `${e.date}:${e.slug}` === key
  );
  if (idx >= 0) {
    manifest.extractions[idx] = extraction;
  } else {
    manifest.extractions.push(extraction);
  }
  manifest.lastUpdated = new Date().toISOString();
  writeManifest(manifestPath, manifest);
}

export function clearManifest(manifestPath: string): void {
  if (fs.existsSync(manifestPath)) {
    fs.unlinkSync(manifestPath);
  }
}
