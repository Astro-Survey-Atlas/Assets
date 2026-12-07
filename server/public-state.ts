import { readFile } from "node:fs/promises";
import path from "node:path";
import type { LoadedCatalog } from "./catalog.js";
import { publicManifest } from "./catalog.js";
import { readApprovedRelease, type ApprovedRelease } from "./approved-release.js";
import { decodeNativeMoc, projectMoc, mocProjectionMaxOrder, type NativeMoc } from "./native-moc.js";
import { withCoverageRevisions, type CoverageCellLayer } from "./coverage.js";
import type { ProductRecord } from "./products.js";
import type { PublicSurveyIndex } from "./surveys.js";
import type { PublicSurveyModality } from "./types.js";
import { isDeniedSurvey } from "./publication-policy.js";

async function loadSurveyColors(root: string): Promise<Map<string, string>> {
  try {
    const source = JSON.parse(await readFile(path.join(root, "src", "surveys", "survey-catalog.json"), "utf8")) as {
      surveys?: Array<{ id?: unknown; color?: unknown }>;
    };
    return new Map((source.surveys ?? []).flatMap((survey) => {
      if (typeof survey.id !== "string" || !/^#[0-9a-f]{6}$/i.test(String(survey.color ?? ""))) return [];
      return [[survey.id, String(survey.color).toLowerCase()] as const];
    }));
  } catch {
    return new Map();
  }
}

type SurveyCatalogMeta = { name?: string; mission?: string; description?: string; releaseLabels: Map<string, string> };

/** Editorial names for surveys whose product content carries no publicSurvey block. */
async function loadSurveyMeta(root: string): Promise<Map<string, SurveyCatalogMeta>> {
  try {
    const source = JSON.parse(await readFile(path.join(root, "src", "surveys", "survey-catalog.json"), "utf8")) as {
      surveys?: Array<{ id?: unknown; name?: unknown; mission?: unknown; description?: unknown; releases?: Array<{ id?: unknown; label?: unknown }> }>;
    };
    const text = (value: unknown) => typeof value === "string" && value.trim() ? value : undefined;
    return new Map((source.surveys ?? []).flatMap((survey) => {
      if (typeof survey.id !== "string") return [];
      const releaseLabels = new Map<string, string>();
      for (const release of survey.releases ?? []) if (typeof release.id === "string" && text(release.label)) releaseLabels.set(release.id, release.label as string);
      return [[survey.id, { name: text(survey.name), mission: text(survey.mission), description: text(survey.description), releaseLabels }] as const];
    }));
  } catch {
    return new Map();
  }
}

/** Approved content may carry the raw id as a "name"; that is a placeholder, not an editorial value. */
const realText = (value: string | undefined, id: string): string | undefined => value?.trim() && value.trim().toLowerCase() !== id.toLowerCase() ? value : undefined;

function productIdentity(surveyId: string, releaseId: string, product: string): string {
  return `${surveyId}\u0000${releaseId}\u0000${product}`;
}

async function loadSourceUnitKinds(root: string): Promise<Map<string, { kind: string; mode?: string; recipePath?: string; status?: string; indexStatus?: "exact" | "estimated"; notes?: string }>> {
  const result = new Map<string, { kind: string; mode?: string; recipePath?: string; status?: string; indexStatus?: "exact" | "estimated"; notes?: string }>();
  try {
    const source = JSON.parse(await readFile(path.join(root, "src", "layers", "layer-registry.json"), "utf8")) as {
      layers?: Array<{ layerId?: unknown; sourceUnitKind?: unknown; mode?: unknown; recipePath?: unknown; status?: unknown }>;
    };
    for (const layer of source.layers ?? []) {
      if (typeof layer.layerId !== "string" || typeof layer.sourceUnitKind !== "string") continue;
      const recipePath = typeof layer.recipePath === "string" ? layer.recipePath : undefined;
      let mode = typeof layer.mode === "string" ? layer.mode : undefined;
      if (!mode && recipePath) {
        try {
          const recipe = JSON.parse(await readFile(path.join(root, recipePath), "utf8")) as { mode?: unknown };
          if (typeof recipe.mode === "string") mode = recipe.mode;
        } catch { /* A missing recipe keeps the declared unit kind without claiming an index. */ }
      }
      result.set(layer.layerId, {
        kind: layer.sourceUnitKind,
        ...(mode ? { mode } : {}),
        ...(recipePath ? { recipePath } : {}),
        ...(typeof layer.status === "string" ? { status: layer.status } : {}),
      });
    }
  } catch { /* Optional source-unit declarations must not hide public products. */ }
  try {
    const lock = JSON.parse(await readFile(path.join(root, "src", "layers", "recipes", "source-unit-indexes.lock.json"), "utf8")) as {
      layerBindings?: Array<{ surveyId?: unknown; releaseId?: unknown; product?: unknown; unitKind?: unknown; status?: unknown; notes?: unknown }>;
    };
    for (const binding of lock.layerBindings ?? []) {
      if (typeof binding.surveyId !== "string" || typeof binding.releaseId !== "string" || typeof binding.product !== "string"
        || typeof binding.unitKind !== "string" || (binding.status !== "exact" && binding.status !== "estimated")) continue;
      result.set(productIdentity(binding.surveyId, binding.releaseId, binding.product), {
        kind: binding.unitKind,
        indexStatus: binding.status,
        ...(typeof binding.notes === "string" ? { notes: binding.notes } : {}),
      });
    }
  } catch { /* Missing optional locks retain the existing release-only behavior. */ }
  return result;
}

/** A single immutable projection for every public reader. Missing approval is
 * an empty public release, never a fallback to the working catalog. */
export async function loadPublicState(catalog: LoadedCatalog, sourceMetadataRoot = catalog.root, previous?: {
  geometry: ReadonlyMap<string, NativeMoc>;
  mocProjections: ReadonlyMap<string, ReadonlyMap<number, number[]>>;
}) {
  const surveyColors = await loadSurveyColors(catalog.root);
  const surveyMeta = await loadSurveyMeta(sourceMetadataRoot);
  const sourceUnitKinds = await loadSourceUnitKinds(sourceMetadataRoot);
  const snapshot: ApprovedRelease = await readApprovedRelease(catalog.root);
  const products = snapshot.products.filter(p => !isDeniedSurvey(p.content.surveyId));
  const records = new Map<string, ProductRecord>(products.map(p => [p.productId, {
    productId:p.productId, draft:p.content, published:p.content, revision:p.revision,
    publishedRevision:p.revision, contentSha256:p.contentSha256, updatedAt:snapshot.generatedAt,
    publishedAt:snapshot.generatedAt, review:{revision:p.revision,contentSha256:p.contentSha256,reviewedAt:p.reviewedAt,acceptedGaps:[],policy:snapshot.policy,geometry:p.geometry},
  }]));
  const allowed = new Set(snapshot.assetIds);
  const publicCatalog: LoadedCatalog = {...catalog, files:new Map([...catalog.files].filter(([id])=>allowed.has(id))),manifest:{...catalog.manifest,files:catalog.manifest.files.filter(f=>allowed.has(f.id))}};
  const geometry = new Map<string, NativeMoc>(), layers = new Map<string,CoverageCellLayer>();
  const mocProjections = new Map<string, Map<number, number[]>>();
  for (const product of products) {
    if (!product.geometry) continue;
    const g = product.geometry, c=product.content;
    const entry=publicCatalog.files.get(`approved-${g.layerId}-moc`);
    if(!entry || entry.record.sha256!==g.mocSha256) throw new Error(`Approved MOC missing: ${g.layerId}`);
    const cachedMoc = previous?.geometry.get(g.layerId);
    const moc = cachedMoc?.sha256 === g.mocSha256 ? cachedMoc : decodeNativeMoc(await readFile(entry.absolutePath));
    if(moc.sha256!==g.mocSha256 || moc.revision!==g.coverageRevision)throw new Error(`Approved MOC mismatch: ${g.layerId}`);
    if(layers.has(g.layerId))throw new Error(`Duplicate approved layer: ${g.layerId}`);
    geometry.set(g.layerId,moc);
    const overviewOrder=Math.min(4,mocProjectionMaxOrder(moc));
    // O4/O8 for existing viewer blocks; finest geometry stays in native MOC and
    // bounded queries instead of materializing whole-sky fine rasters in JS.
    const orders=[...new Set([overviewOrder,Math.min(8,mocProjectionMaxOrder(moc))])];
    const cachedCells = cachedMoc === moc ? previous?.mocProjections.get(g.layerId) : undefined;
    const cells=new Map(orders.map(order=>[order,cachedCells?.get(order) ?? projectMoc(moc,order).cells]));
    mocProjections.set(g.layerId, cells);
    const count=cells.get(orders.at(-1)!)!.length;
    const sourceEvidence=c.coverageEvidence;
    const pathFileIndex=c.mode==="path-healpix"&&sourceEvidence?.precision==="exact";
    const identityUnit = sourceUnitKinds.get(productIdentity(c.surveyId, c.releaseId, c.name));
    const registeredUnit = identityUnit?.indexStatus
      ? identityUnit
      : sourceUnitKinds.get(g.layerId) ?? identityUnit;
    const nativeUnitKind = registeredUnit?.kind ?? (c.surveyId === "hst" ? "observation" : undefined);
    const hasNativeUnitIndex = registeredUnit?.mode === "tile-table"
      && registeredUnit.status === "acquired"
      && Boolean(registeredUnit.recipePath);
    const nativeIndexStatus = registeredUnit?.indexStatus ?? (hasNativeUnitIndex ? "estimated" : undefined);
    const boundSourceUnitIndex = registeredUnit?.indexStatus && registeredUnit.kind
      ? { status: registeredUnit.indexStatus, unitKind: registeredUnit.kind, indexUrl: "/api/v1/coverage/reverse-lookup", notes: registeredUnit.notes ?? `本地 ${registeredUnit.kind} 映射已登记；逐项精度与文件存在性由反查结果说明。` }
      : undefined;
    const declaredSourceUnitIndex = boundSourceUnitIndex ?? (hasNativeUnitIndex && nativeUnitKind
      ? { status: nativeIndexStatus ?? "estimated", unitKind: nativeUnitKind, indexUrl: "/api/v1/coverage/reverse-lookup", notes: registeredUnit?.notes ?? `本地 ${nativeUnitKind} 映射已登记；逐项精度与文件存在性由反查结果说明。` }
      : undefined);
    const archiveUnitIndex = c.surveyId === "hst"
      ? { status: "estimated" as const, unitKind: "observation", indexUrl: "/api/v1/coverage/reverse-lookup", notes: "MAST 的公开 HST image observation 元数据使用 Assets 锁定快照和本地 SQLite s_region 索引；反查在本地将所选区域与保存的 footprint 求交并返回 observation 身份和 MAST 链接，不在请求时查询 MAST 或展开科学产品。快照中不支持的几何会继续使结果标记为不完整；显式 HST 产品查询仍可向 MAST 获取产品元数据。" }
      : c.surveyId === "euclid" && c.releaseId === "euclid-ero"
        ? { status: "estimated" as const, unitKind: "target", indexUrl: "/api/v1/coverage/reverse-lookup", notes: "ERO named target packages use locked official FITS-header image-frame WCS when available, or the older associated ESA Sky outreach footprints. Reverse-lookup evidence identifies the source and selected band. Frame bounds are estimated coverage; valid-pixel masks and Tile inventory remain unverified." }
        : undefined;
    const sourceUnitIndex=pathFileIndex
      ? {status:"exact" as const,unitKind:`NESTED order-${c.scanDefaults?.pathHealpixOrder??moc.maxOrder} HEALPix file partition`,indexUrl:"/api/v1/coverage/reverse-lookup",notes:"可按精确的路径 HEALPix 分区反查已扫描文件 URI；这是部分文件清单，不是 DESI Tile，也不代表完整 DR1/BGS。"}
      : archiveUnitIndex ?? declaredSourceUnitIndex ?? c.sourceUnitIndex ?? (nativeUnitKind
        ? {status:nativeIndexStatus ?? "entrypoint-only",unitKind:nativeUnitKind,notes:registeredUnit?.notes ?? (hasNativeUnitIndex
          ? `本地原生 ${nativeUnitKind} 映射已登记；返回精度由单次反查结果说明，文件存在性仍需来源或 Warehouse 证据。`
          : c.surveyId === "hst"
            ? "HST 单位是 MAST observation；运行时使用 Assets 本地锁定的公开 s_region observation 索引，不可用时会报告反查缺失，不回退到实时 MAST 查询。"
            : `原生空间单位为 ${nativeUnitKind}，但当前没有与此 layer 对应的可用本地分块映射。`)}
        : {status:"entrypoint-only" as const,notes:"No native source-unit mapping is registered for this product."});
    const recipe=sourceEvidence?{
      recipeVersion:c.recipeVersion??1,
      mode:c.mode??"native-moc",
      coordinateFrame:"ICRS" as const,
      ordering:"NESTED" as const,
      maxOrder:moc.maxOrder,
      queryOrder:Math.min(8,mocProjectionMaxOrder(moc)),
      previewOrder:overviewOrder,
      ...(c.geometrySourceUrl?{sourceUrl:c.geometrySourceUrl}:{}),
      ...(sourceEvidence.sourceSnapshotSha256?{sourceSnapshotSha256:sourceEvidence.sourceSnapshotSha256}:{}),
      precision:sourceEvidence.precision,
      steps:[],
    }:undefined;
    layers.set(g.layerId,{layerId:g.layerId,productId:c.productId,surveyId:c.surveyId,releaseId:c.releaseId,product:c.name,modality:c.modality,coverageRole:c.coverageRole,color:surveyColors.get(c.surveyId)??c.publicSurvey?.color??"#376b9b",availableOrders:orders,overviewOrder,maxOrder:moc.maxOrder,cellCount:count,areaDeg2:count*41252.96124941927/(12*4**orders.at(-1)!),tileScheme:"ipix-range-4096",cells,
      ...(recipe?{recipe}:{}),
      ...(sourceEvidence ? { sourceEvidence } : {}),
      sourceUnitIndex,revision:g.coverageRevision});
  }
  const coverage=withCoverageRevisions({schemaVersion:2,coordinateFrame:"ICRS",ordering:"NESTED",tileScheme:"ipix-range-4096",records:layers,layers:[]});
  // Block revision and package coverage revision must be the same fixed identity.
  for(const layer of coverage.layers)layer.revision=geometry.get(layer.layerId)!.revision;
  for(const layer of coverage.records.values())layer.revision=geometry.get(layer.layerId)!.revision;
  const footprints=[...layers.values()].map(l=>({surveyId:l.surveyId,releaseId:l.releaseId,product:l.product,productId:l.productId,layerId:l.layerId,nside:2**l.overviewOrder,pixels:l.cells.get(l.overviewOrder)!}));
  const assets=publicManifest(publicCatalog).files;
  const surveys:PublicSurveyIndex['surveys']=[];
  for(const surveyId of [...new Set(products.map(p=>p.content.surveyId))]) {
    const selected=products.filter(p=>p.content.surveyId===surveyId),first=selected[0]!.content,meta=first.publicSurvey;
    const declaredModalities = (meta?.modalities ?? []).filter((modality): modality is PublicSurveyModality => typeof modality === "string" && modality.trim().length > 0);
    const productModalities = selected.flatMap((product) => {
      const modality = product.content.modality ?? product.content.publicSurvey?.modalities?.[0];
      return typeof modality === "string" && modality.trim().length > 0 ? [modality as PublicSurveyModality] : [];
    });
    const surveyModalities = [...new Set([...declaredModalities, ...productModalities])];
    const releases=[...new Set(selected.map(p=>p.content.releaseId))].map(releaseId=>{
      const group=selected.filter(p=>p.content.releaseId===releaseId),r=group[0]!.content.publicRelease;
      return {id:releaseId,label:realText(r?.label,releaseId)??surveyMeta.get(surveyId)?.releaseLabels.get(releaseId)??releaseId,kind:r?.kind??"release",modalities:[...new Set(group.map(p=>(p.content.modality??"catalog") as PublicSurveyModality))],releasedYear:r?.releasedYear,products:group.map(p=>{
        const c=p.content,l=p.geometry?layers.get(p.geometry.layerId):undefined;
        return {productId:p.productId,name:c.publicDisplayName??c.name,modality:(c.modality??"catalog") as PublicSurveyModality,status:l?"acquired" as const:"awaiting_geometry" as const,description:c.publicDescription??c.name,sourceUrl:l?`/api/v1/coverage/layers/${l.layerId}/moc.fits`:"",dataOrigin:c.dataOrigin,sourceTier:c.sourceTier,
          ...(l?{coverage:{layerId:l.layerId,availableOrders:l.availableOrders,overviewOrder:l.overviewOrder,maxOrder:l.maxOrder}}:{})};
      })};
    });
    surveys.push({id:surveyId,name:realText(meta?.name,surveyId)??surveyMeta.get(surveyId)?.name??surveyId,mission:realText(meta?.mission,surveyId)??surveyMeta.get(surveyId)?.mission??surveyId,description:(meta?.description?.trim() ? meta.description : undefined)??surveyMeta.get(surveyId)?.description??"",color:surveyColors.get(surveyId)??meta?.color??"#376b9b",modalities:surveyModalities,releases,imageUrl:`/surveys/${surveyId}.png`,statistics:{publicProducts:selected.length,acquired:selected.filter(p=>p.geometry).length,overviewOnly:0,awaitingGeometry:selected.filter(p=>p.geometry).length,notApplicable:0,footprintCells:footprints.filter(f=>f.surveyId===surveyId).reduce((s,f)=>s+f.pixels.length,0)},assets:assets.filter(a=>a.surveyId===surveyId)});
  }
  const index:PublicSurveyIndex={schemaVersion:1,generatedAt:snapshot.generatedAt,surveys,sharedAssets:assets.filter(a=>!a.surveyId)};
  return {snapshot,records,geometry,mocProjections,coverage,footprints,index,catalog:publicCatalog};
}
export type PublicState=Awaited<ReturnType<typeof loadPublicState>>;
