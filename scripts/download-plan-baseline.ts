/**
 * Reproducible download-plan baseline from one saved anonymous reverse-lookup response.
 *
 * Usage: tsx scripts/download-plan-baseline.ts <lookup-response.json> <out-dir> [zh|en]
 *
 * The input is a `/api/v1/coverage/reverse-lookup` response (preview or full). It is rendered through the
 * same `buildDownloadSummary` / `downloadSummaryCsv` / `downloadSummaryJson` the atlas export uses. The
 * script never touches the network. A preview response is a PARTIAL result: it is labelled as such in the
 * manifest and an absence of file rows in a preview is never evidence that a file index does not exist.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { DownloadComponent, DownloadPlan } from "../site/src/overlap-download.js";
import { buildDownloadSummary, downloadSummaryCsv, downloadSummaryJson } from "../site/src/overlap-download-summary.js";

const [inputPath, outDir, localeArg] = process.argv.slice(2);
if (!inputPath || !outDir) { console.error("usage: download-plan-baseline.ts <lookup-response.json> <out-dir> [zh|en]"); process.exit(2); }
const locale = localeArg === "zh" ? "zh" : "en";
const sha256 = (value: string | Buffer): string => createHash("sha256").update(value).digest("hex");

const raw = await readFile(inputPath);
const response = JSON.parse(raw.toString("utf8")) as { downloadPlan: DownloadPlan; preview?: { shown: number; omitted: number; hasMore: boolean }; truncated?: boolean; precision?: string; querySnapshot?: Record<string, unknown>; nativeUnitIndexRevision?: string; requested?: { layerIds?: string[]; order?: number; cells?: number[] } };
const plan = response.downloadPlan;
const component = { requested: response.requested } as unknown as DownloadComponent;
const layers = new Map<string, { surveyId: string; releaseId: string }>();
for (const unit of plan.spatialUnits ?? []) layers.set(unit.layerId, { surveyId: unit.surveyId, releaseId: unit.releaseId });
for (const entry of plan.entrypoints ?? []) if (entry.layerId && entry.surveyId && entry.releaseId && !layers.has(entry.layerId)) layers.set(entry.layerId, { surveyId: entry.surveyId, releaseId: entry.releaseId });
for (const evidence of plan.coverageEvidence ?? []) if (!layers.has(evidence.layerId)) layers.set(evidence.layerId, { surveyId: evidence.surveyId, releaseId: evidence.releaseId });
const resolveLayer = (layerId: string | undefined) => ({ layerId: layerId ?? "", surveyId: layers.get(layerId ?? "")?.surveyId ?? "", releaseId: layers.get(layerId ?? "")?.releaseId ?? "" }) as unknown as ReturnType<Parameters<typeof buildDownloadSummary>[1]>;

const summary = buildDownloadSummary([{ component, plan }], resolveLayer, { locale });
const csv = downloadSummaryCsv(summary, locale);
const json = downloadSummaryJson(summary, locale);

// Invariants the export promises. Any failure exits non-zero.
const problems: string[] = [];
const rows = csv.split("\r\n").filter((line) => line && !line.startsWith("#"));
const header = rows[0] ?? "";
if (header.split(",").length !== 3) problems.push(`CSV header is not three columns: ${header}`);
if (rows.slice(1).some((row) => row.split(",").length < 3)) problems.push("a CSV row has fewer than three columns");
const links = summary.items.map((item) => item.link);
if (new Set(links).size !== links.length) problems.push("duplicate link among items");
const units = plan.spatialUnits ?? [];
const withUri = units.filter((unit) => (unit.accessUris?.length ?? 0) > 0 || unit.accessUri);
if (summary.items.length === 0 && withUri.length > 0) problems.push("units with access URIs produced no rows");
if (summary.items.length > withUri.reduce((count, unit) => count + (unit.accessUris?.length || 1), 0)) problems.push("more rows than access entries");

const manifest = {
  schemaVersion: 1,
  input: { file: path.basename(inputPath), sha256: sha256(raw), bytes: raw.length },
  completeness: response.preview ? "PARTIAL: anonymous preview" : response.truncated ? "PARTIAL: truncated" : "full",
  preview: response.preview ?? null,
  truncated: Boolean(response.truncated),
  precision: response.precision,
  querySnapshot: response.querySnapshot ?? null,
  nativeUnitIndexRevision: response.nativeUnitIndexRevision ?? null,
  requested: response.requested ?? null,
  spatialUnits: units.length,
  unitsByRelease: Object.fromEntries([...units.reduce((map, unit) => map.set(`${unit.surveyId}/${unit.releaseId}`, (map.get(`${unit.surveyId}/${unit.releaseId}`) ?? 0) + 1), new Map<string, number>())]),
  summary: { items: summary.items.length, entrypointOnly: summary.entrypointOnly.length },
  outputs: { csvSha256: sha256(csv), jsonSha256: sha256(JSON.stringify(json)) },
  problems,
};
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, `download-plan.${locale}.csv`), csv);
await writeFile(path.join(outDir, `download-plan.${locale}.json`), `${JSON.stringify(json, null, 2)}\n`);
await writeFile(path.join(outDir, "baseline-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ completeness: manifest.completeness, spatialUnits: manifest.spatialUnits, unitsByRelease: manifest.unitsByRelease, summary: manifest.summary, problems }, null, 2));
if (problems.length) process.exit(1);
