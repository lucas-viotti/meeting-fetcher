import type { VaultChunk } from "../types.js";

/**
 * Chunk a meeting transcript by markdown sections.
 * Falls back to fixed-size chunking if <2 ## headers detected (raw/unenhanced).
 */
export function chunkMeeting(
  filePath: string,
  content: string
): VaultChunk[] {
  const chunks: VaultChunk[] = [];
  const frontmatter = parseFrontmatter(content);
  const date = frontmatter.date
    ? new Date(frontmatter.date).getTime()
    : undefined;
  const meetingName = frontmatter.title || fileNameToTitle(filePath);
  const people = frontmatter.attendees || [];
  const project = frontmatter.project
    ? [frontmatter.project]
    : inferProjectFromPath(filePath);

  // Strip frontmatter for body processing
  const body = content.replace(/^---[\s\S]*?---\n?/, "");

  // Count section headers
  const sections = body.split(/^## /m).filter((s) => s.trim());

  if (sections.length < 2) {
    // Fallback: fixed-size chunking for raw/unenhanced transcripts
    return chunkFixedSize(filePath, body, {
      entityType: "meeting",
      date,
      meetingName,
      people,
      project,
    });
  }

  // Section-based chunking
  let chunkIndex = 0;
  for (const section of sections) {
    const firstLine = section.split("\n")[0].trim();
    const sectionType = classifySectionType(firstLine);
    const sectionText = `## ${section}`.trim();

    // If section is too long (>1500 chars), sub-chunk it
    if (sectionText.length > 1500) {
      const subChunks = splitText(sectionText, 600, 100);
      for (const sub of subChunks) {
        chunks.push({
          id: `${filePath}:${chunkIndex}`,
          sourceFile: filePath,
          entityType: "meeting",
          date,
          chunkIndex: chunkIndex++,
          text: sub,
          meetingName,
          sectionType,
          person: people,
          project,
        });
      }
    } else {
      chunks.push({
        id: `${filePath}:${chunkIndex}`,
        sourceFile: filePath,
        entityType: "meeting",
        date,
        chunkIndex: chunkIndex++,
        text: sectionText,
        meetingName,
        sectionType,
        person: people,
        project,
      });
    }
  }

  return chunks;
}

function classifySectionType(header: string): string {
  const lower = header.toLowerCase();
  if (lower.includes("summary") || lower.includes("overview")) return "summary";
  if (
    lower.includes("action") ||
    lower.includes("next steps") ||
    lower.includes("follow")
  )
    return "action_items";
  return "detail";
}

function parseFrontmatter(content: string): Record<string, any> {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const result: Record<string, any> = {};
  for (const line of match[1].split("\n")) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    let value: any = line.slice(colonIdx + 1).trim();
    // Handle YAML arrays (simple inline format)
    if (value.startsWith("[") && value.endsWith("]")) {
      value = value
        .slice(1, -1)
        .split(",")
        .map((s: string) => s.trim().replace(/^["']|["']$/g, ""));
    }
    result[key] = value;
  }
  return result;
}

function fileNameToTitle(filePath: string): string {
  const base = filePath.split("/").pop() || "";
  return base.replace(/\.md$/, "").replace(/_/g, " ");
}

function inferProjectFromPath(filePath: string): string[] {
  // Extract folder name as project hint
  // e.g., meetings/api-migration/2026_03_28_sync.md → ['api-migration']
  const parts = filePath.split("/");
  const meetingsIdx = parts.indexOf("meetings");
  if (meetingsIdx >= 0 && meetingsIdx + 1 < parts.length - 1) {
    return [parts[meetingsIdx + 1]];
  }
  return [];
}

function splitText(
  text: string,
  chunkSize: number,
  overlap: number
): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    start = end - overlap;
  }
  return chunks;
}

function chunkFixedSize(
  filePath: string,
  text: string,
  meta: {
    entityType: "meeting";
    date?: number;
    meetingName: string;
    people: string[];
    project: string[];
  }
): VaultChunk[] {
  const parts = splitText(text, 600, 100);
  return parts.map((part, i) => ({
    id: `${filePath}:${i}`,
    sourceFile: filePath,
    entityType: meta.entityType,
    date: meta.date,
    chunkIndex: i,
    text: part,
    meetingName: meta.meetingName,
    person: meta.people,
    project: meta.project,
  }));
}
