import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { db } from "../db";
import { writingPrompts } from "../db/schema";

const PromptInputSchema = z.object({
  id: z.string().min(1).max(64),
  taskType: z.enum(["task1", "task2"]),
  category: z.string().min(1).max(64),
  title: z.string().min(1).max(255),
  prompt: z.string().min(10),
  chartData: z.record(z.string(), z.unknown()).nullable().optional(),
  sourceLabel: z.string().max(128).optional(),
  difficulty: z.enum(["foundation", "standard", "advanced"]).optional(),
});

const PromptArraySchema = z.array(PromptInputSchema);

function isSupportedFile(fileName: string): boolean {
  const base = path.basename(fileName);
  if (base === ".imported-hashes.json") return false;
  const lower = fileName.toLowerCase();
  return lower.endsWith(".json") || lower.endsWith(".pdf");
}

function collectPromptFiles(targetPath: string): string[] {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    return isSupportedFile(targetPath) ? [targetPath] : [];
  }
  if (stat.isDirectory()) {
    const entries = fs.readdirSync(targetPath, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const full = path.join(targetPath, entry.name);
      if (entry.isDirectory()) {
        files.push(...collectPromptFiles(full));
      } else if (entry.isFile() && isSupportedFile(entry.name)) {
        files.push(full);
      }
    }
    return files;
  }
  return [];
}

async function extractPromptsFromPdf(
  filePath: string,
): Promise<z.infer<typeof PromptArraySchema>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required to extract prompts from .pdf files.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const base64Data = fs.readFileSync(filePath).toString("base64");
  const fileName = path.basename(filePath);

  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: [
      {
        inlineData: {
          mimeType: "application/pdf",
          data: base64Data,
        },
      },
      {
        text: `Extract all IELTS Writing Task 1 and Task 2 prompts from this PDF (${fileName}).
Return a JSON array of objects matching this schema:
- id: string (unique slug, max 64 chars, e.g. "pdf-task1-bar-2026-01")
- taskType: "task1" | "task2"
- category: string (e.g. "line-graph", "bar-chart", "pie-chart", "table", "map", "process", "opinion", "discussion", "problem-solution", "two-part")
- title: string (concise title, max 255 chars)
- prompt: string (full prompt text, min 10 chars)
- chartData: object | null (for Task 1 charts/tables/diagrams, extract structured data/labels if present, otherwise null)
- sourceLabel: string (optional, default "${fileName}")
- difficulty: "foundation" | "standard" | "advanced" (optional, default "standard")

Return ONLY valid JSON array.`,
      },
    ],
    config: {
      responseMimeType: "application/json",
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error(`Empty response from Gemini while extracting ${fileName}`);
  }

  const parsedJson = JSON.parse(text) as unknown;
  const items = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
  return PromptArraySchema.parse(items);
}

type HashManifest = Record<string, { hash: string; importedAt: string }>;

function getManifestPath(resolvedTarget: string): string {
  const dir = fs.statSync(resolvedTarget).isDirectory()
    ? resolvedTarget
    : path.dirname(resolvedTarget);
  return path.join(dir, ".imported-hashes.json");
}

function loadManifest(manifestPath: string): HashManifest {
  if (!fs.existsSync(manifestPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(manifestPath, "utf8")) as HashManifest;
  } catch {
    return {};
  }
}

function saveManifest(manifestPath: string, manifest: HashManifest): void {
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}

function computeFileHash(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return createHash("sha256").update(buf).digest("hex");
}

async function importSingleFile(
  file: string,
  rootDir: string,
  manifest: HashManifest,
  manifestPath: string,
  options: { dryRun: boolean; force: boolean; outDir?: string },
): Promise<number> {
  const relKey = path.relative(rootDir, file) || path.basename(file);
  const fileHash = computeFileHash(file);

  if (!options.force && manifest[relKey]?.hash === fileHash) {
    console.log(`[skip] ${relKey} (unchanged)`);
    return 0;
  }

  let validated: z.infer<typeof PromptArraySchema>;
  if (file.toLowerCase().endsWith(".pdf")) {
    console.log(`Extracting prompts from PDF: ${file}`);
    validated = await extractPromptsFromPdf(file);
  } else {
    const raw = fs.readFileSync(file, "utf8");
    const parsedJson = JSON.parse(raw) as unknown;
    const items = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
    validated = PromptArraySchema.parse(items);
  }

  if (options.dryRun) {
    console.log(`[dry-run] ${file}: ${validated.length} prompt(s)`);
    console.log(JSON.stringify(validated, null, 2));
    return validated.length;
  }

  if (options.outDir) {
    const outFile = path.join(options.outDir, relKey.replace(/\.(pdf|json)$/i, ".json"));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(validated, null, 2) + "\n", "utf8");
    manifest[relKey] = { hash: fileHash, importedAt: new Date().toISOString() };
    saveManifest(manifestPath, manifest);
    console.log(`[exported] ${relKey} -> ${outFile}: ${validated.length} prompt(s)`);
    return validated.length;
  }

  if (!db) {
    throw new Error("Database is not configured.");
  }

  for (const item of validated) {
    await db
      .insert(writingPrompts)
      .values({
        id: item.id,
        taskType: item.taskType,
        category: item.category,
        title: item.title,
        prompt: item.prompt,
        chartData: item.chartData ?? null,
        sourceLabel: item.sourceLabel ?? path.basename(file),
        difficulty: item.difficulty ?? "standard",
        isActive: true,
        updatedAt: new Date(),
      })
      .onDuplicateKeyUpdate({
        set: {
          taskType: item.taskType,
          category: item.category,
          title: item.title,
          prompt: item.prompt,
          chartData: item.chartData ?? null,
          sourceLabel: item.sourceLabel ?? path.basename(file),
          difficulty: item.difficulty ?? "standard",
          isActive: true,
          updatedAt: new Date(),
        },
      });
  }

  manifest[relKey] = { hash: fileHash, importedAt: new Date().toISOString() };
  saveManifest(manifestPath, manifest);
  console.log(`[imported] ${relKey}: ${validated.length} prompt(s)`);
  return validated.length;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const watch = args.includes("--watch");
  const force = args.includes("--force");

  let outDir: string | undefined;
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg) continue;
    if (arg === "--out") {
      outDir = args[++i];
      if (!outDir) {
        console.error("--out requires a directory path.");
        process.exit(1);
      }
    } else if (arg.startsWith("--out=")) {
      outDir = arg.slice("--out=".length);
    } else if (!arg.startsWith("--")) {
      positional.push(arg);
    }
  }
  const targetPath = positional[0];
  const resolvedOutDir = outDir ? path.resolve(outDir) : undefined;

  if (!targetPath) {
    console.error(
      "Usage: bun run src/scripts/importPrompts.ts <file-or-dir-path> [--dry-run] [--watch] [--force] [--out <dir>]",
    );
    process.exit(1);
  }

  if (!dryRun && !resolvedOutDir && !db) {
    console.error("Database is not configured. Set DATABASE_URL first.");
    process.exit(1);
  }

  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    console.error(`Path not found: ${resolved}`);
    process.exit(1);
  }

  const rootDir = fs.statSync(resolved).isDirectory() ? resolved : path.dirname(resolved);
  const manifestPath = getManifestPath(resolved);
  const manifest = loadManifest(manifestPath);

  const files = collectPromptFiles(resolved);
  if (files.length === 0 && !watch) {
    console.error(`No .json or .pdf files found at ${resolved}`);
    process.exit(1);
  }

  let importedCount = 0;
  for (const file of files) {
    try {
      importedCount += await importSingleFile(file, rootDir, manifest, manifestPath, {
        dryRun,
        force,
        outDir: resolvedOutDir,
      });
    } catch (err) {
      if (!watch) throw err;
      console.error(`[watch] Error importing ${file}:`, err);
    }
  }

  console.log(`Imported/updated ${importedCount} writing prompt(s) from ${files.length} file(s).`);

  if (!watch) return;

  if (!fs.statSync(resolved).isDirectory()) {
    console.error("--watch requires a directory path.");
    process.exit(1);
  }

  console.log(`[watch] Watching ${resolved} for new or updated .pdf/.json files...`);
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const watcher = fs.watch(resolved, { recursive: true }, (_eventType, filename) => {
    if (!filename) return;
    const fullPath = path.join(resolved, filename);
    if (!isSupportedFile(fullPath)) return;

    const existing = timers.get(fullPath);
    if (existing) clearTimeout(existing);

    timers.set(
      fullPath,
      setTimeout(() => {
        timers.delete(fullPath);
        if (!fs.existsSync(fullPath)) return;
        void importSingleFile(fullPath, rootDir, manifest, manifestPath, {
          dryRun,
          force: false,
          outDir: resolvedOutDir,
        }).catch((err) => {
          console.error(`[watch] Error importing ${fullPath}:`, err);
        });
      }, 1500),
    );
  });

  const shutdown = () => {
    console.log("[watch] Shutting down...");
    for (const t of timers.values()) clearTimeout(t);
    watcher.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Import failed:", err);
  process.exit(1);
});
