# Assets 当前交接

更新：2026-12-07。只记录当前状态、待办和验证边界；文档入口见 [docs/README.md](docs/README.md)，
跨仓库职责见 [docs/boundaries.md](docs/boundaries.md)。部署时间线、旧实施计划和历史发布从 Git 与
[docs/releases/](docs/releases/) 查，不要把历史的“当前”当作今天的操作指令。

## 定位

公开巡天的覆盖以**官方 MOC 为准**；Assets 只补充“每个 HEALPix 对应什么数据、链接在哪里”。
数据源（Warehouse 扫描历史）是可选补充证据：文件 RA/DEC → HEALPix → 区域 → 前置路径。没有数据源也必须完整可用。

## 当前状态

- 代码版本 **0.0.28**，72602 已部署（Helm rev 33，两个 Deployment 镜像均为 `code-v0.0.28`）。版本同步文件以文末“发版与验证约定”为准。
- sky-globe 固定 **v0.1.4**（codeload tag）；修改共享组件先在 `~/Repo/sky-globe` 发 tag，再升级 Assets 与 Workspace。
- 仅维护 72602 prod：<https://astro.assets.72602.space/>。线上版本以 `helm list` 与 Deployment 镜像 tag 为准；`/healthz` 的 `version` 来自 `server/server.ts` 的硬编码；0.0.26–0.0.28 发版漏改，线上仍显示 0.0.25，源码已改为 0.0.28，随下一次发版才会生效。发版必须同步这第五处。
- zjlab dev 自 2026-11-08 起不再维护。GCP 部署尚未开始，见下方待办。
- 当前项目处于开发阶段，没有真实用户；可直接提交，仍需显式 staging，见 [CLAUDE.md](CLAUDE.md)。

## 当前清单（2026-12-07，唯一有效；状态：已合入 / 隔离验证 / 线上验证）

已完成：0.0.25 公开端与管理台验收（线上验证，`scripts/ui-0025-acceptance-browser.py`）；真实重合区下载计划基线（隔离验证，仅匿名预览，`scripts/download-plan-baseline.ts`）；NEW 徽标显示在 `/surveys/`（线上验证）；巡天名称/描述回退到 `src/surveys/survey-catalog.json`（线上验证，0.0.28）。SPHEREx DR1 未合并的 7 个文件已备份到 `~/.local/share/astro-assets-recovery/spherex-dr1-worktree-20261129/`（含 SHA256SUMS），原工作树 `.claude/worktrees/agent-af5522c6ca4e5ff93` 仍保留，不删。

未做（各自独立决定、独立授权）：
1. **SPHEREx DR1 文件索引**：把备份的 7 个文件移植到当前主线，隔离建候选；读文件头前核对 206 与 Content-Range 并限制字节数；12,288 个 O5 单元只是代码预期，不是已验收库存；重跑下载计划基线。生产导入/激活另行授权。
2. **Roman**：公开缩略图缺 `site/public/surveys/roman.png`（404 时会隐藏缩略图）；面积口径解释（HLWAS Wide 锁定 MOC 3354.3979 deg² 对目录 3434.5994；GBTDS 3.6186/5.3505；GPS 808.1791/915.4595），标明“计划/模拟，非实测”。
3. **Euclid DR1 Foundation** Wide/Deep 文件索引（先找权威 Tile 清单，无则保持 entrypoint-only）；AKARI FIS、Legacy Surveys DR1–DR10、DESI DR1 redrock 逐项评估。
4. **A1 恢复演练**（空环境按 `scripts/content-archive.ts`、`restoreNativeFile` 还原并比对）；**A2 sourceTier**：142 个产品中 42 个缺标签（Legacy 20、HSC 7、Pan-STARRS 7），不能分级的显示“未核实”，不下线产品。
5. 公开体验浏览器基线（桌面拖动、冷缓存字体与首屏、反查时延、大区域分页、429 冷却）；管理台重复写入口与服务端 SaaS 写边界（SaaS 模式目前只是前端置灰，无服务端 409）。
6. 来源监控调度与告警（见下方旧待办 1）、IPHAS QC、ZTF DR7 冻结清单。
7. 暂缓：最小下载集、订阅/支付、后端证据导入与状态机合并、zjlab 迁移、GCP 部署。
8. 需单独授权才能做：生产公告写入测试（建 1 条带唯一标识的、只删该 ID）；真实 Key 的完整分页反查；任何生产索引导入或激活。

下方“待办（按优先级）”写于 11-16，仅作背景，以本清单为准。

## 待办（按优先级，2026-11-16 旧记录）

**2026-11-17 起的路线图见 [docs/roadmap-20261117.md](docs/roadmap-20261117.md)**：A 组数据可信与可用（数据保护实证、产品可信度分级、性能验收、访问者功能、管理台）→ B 组 API 文档与订阅支付 → C 组补充巡天与 Aladin/HiPS 索引；后端重构（证据导入合并、状态机合一、版本轴合一、SaaS 只读模式、zjlab 生产迁移）已完整记录并后置。以下为此前待办。

1. **MOC 自动探查与监控（核心已建，未接调度/管理页）**：
   - 已完成：`server/moc-source-monitor.ts`（纯函数，9 项测试）与 `npm run moc:monitor [-- --state=PATH]`。
     对 registry 每个源取 record+MOC，解码后比对注册基线（`sourceSnapshotSha256`/`sourceRecordSha256`/`maxOrder`）；
     变化只标 `drifted` 并保留已审核基线与候选字节，**不自动构建或发布**；取数失败只记 `failed` 与连续失败次数，
     不当作漂移；连续失败 ≥3 次进入 `alerting`（命令行退出码 2）。
   - **未做**：按周期运行并持久化状态（建议复用 `publication-scheduler.ts` 心跳，状态存内容盘）；管理页“待审核更新”
     与告警横幅；`drifted` → `MocBuildRequest` 的一键生成；用 CDS MocServer 检索新巡天（可复用 `moc-discovery.ts`）。
   - **外部阻塞（2026-11-16 实测）**：CDS MocServer 的 `get=smoc|moc`（任意 fmt/order，GET 与 POST）一律返回 HTTP 413，
     `get=record` 正常；`alasky.unistra.fr`（7 个源）DNS 解析失败；HiPS 原生 `Moc.fits` 路径 404。所以 83 个源里仅 3 个
     IRSA 源（SPHEREx、Euclid×2）能取到，其余 80 个全部显示 `failed`，无法检测漂移。
     已排查并放弃：本地代理 127.0.0.1:7890 对出口 IP 无影响，仍 413；mocpy 官方 `MOC.from_ivorn` 同样返回 502，
     说明是 CDS 服务端当前故障/变更，不是我们的参数或网络。等 CDS 恢复后重跑 `npm run moc:monitor` 即可，无需改代码；
     若长期不恢复，再决定 registry 的 `mocUrl` 是否迁移；registry 的 `get=smoc` 仍与
     2MASS6X 记录的 `moc_type=stmoc` 并存，需逐源核对。
2. **管理台重构（进行中）**：已完成：产品生命周期、行徽标、天球可见性、审核资格警告全部收敛到
   `site/admin/product-state.ts`（`productLifecycleState`/`productBadge`/`skyVisibility`/`eligibilityFlag`，11 项单测）；
   MOC 构建的四个渲染器收敛到 `site/admin/build-display.ts` 的 `mocBuildView`（6 项单测），并修复 outputs 卡片
   busy 判断误用扫描阶段导致 FETCHING/BUILDING 不显示进度的问题；`phaseLabel` 等展示助手随之移出 `main.ts`；
   native-units 每次轮询只渲染当前可见步骤的容器，其余步骤激活时补渲染（`renderVisible`）。
   已做一次浏览器验证（2026-11-16，fixture 后端）：审核页徽标、总览“待审核 · 天球：未公开”正常。
   **待做**：重复入口（发布/建扫描任务/登记构建各 3 个）按“每件事一个入口”收敛（属产品决策，先定留哪个）；
   `main.ts`（约 2800 行）继续按职责拆分。
3. **内核简化**：合并三条证据摄入路径（官方源 / native-units / 证据；`evidence-moc-import` 与
   `path-healpix-moc-import` 重复）、三套发布状态机（`publication-task-store`、`public-release-publication`、
   native-unit 暂存激活）和三条版本轴（bundle id / native index generation / code tag）。
   补“无 Warehouse（`warehouse.elasticsearchUrl=""`）也能完整发布”的测试。
4. **GCP 部署（阻塞）**：本机无 gcloud、terraform 与 GCP 凭据。推荐 GKE Autopilot；需要项目 ID/计费、域名、
   GCS S3 互操作 HMAC 密钥（兼容性未验证）、`regionAccess` 的 `workspace-api-key`、镜像来源（公开 ghcr.io 即可）。
   部署规则（见记忆）目前只允许 Assets 到 72602，需用户确认放开。
5. **sky-globe 转动卡顿**：`#coverageViewRadiusRad` 每次相机变化调 `getBoundingClientRect`，应用 `ResizeObserver` 缓存；
   在 sky-globe 仓库改，发 tag 后升级 Assets 与 Workspace。
6. **中文字体**：已按 unicode-range 分片（见 CLAUDE.md），冷缓存实测仍待验证。
7. **生产交互验收**：真实 Key、大区域完整分页、限流冷却、滚动与阶数切换动画，生产浏览器端到端仍未验收。
8. **数据补全**：IPHAS QC、ZTF 冻结 DR7 清单等旧缺口见
   [残余来源复查](docs/research/phase2-residual-native-surveys-followup-20261007.md)。
9. 暂缓：历史存储治理（[Dev 存储快照](docs/storage-plan-dev-20261007.md) 仅供参考）、统一 SQLite、自助计费。

## 上游已完成（2026-11-16）

MOC-Core-SDK 已能读取 mocpy/CDS 的 RANGE 排序与 MOCVERS 1.x/缺省的标准 MOC，并带 `PIXTYPE=HEALPIX` 输出；
healpy 生成的 1344 条 HEALPix 参考向量（`fixtures/conformance/healpix-v2.json`）已被 SDK 与 Warehouse 测试消费，
两个实现对 order 0–12 均一致（边界平局点接受相邻单元）。Assets 使用的 SDK wheel 仍是 1.2.0，升级前核对
`docs/moc-core-contract.md`。

**上游尚未处理**（记录在案，不阻塞 Assets 主线）：
- Warehouse `fits-header-position` 不看 CTYPE/RADESYS，银道坐标会当赤道坐标；
- Warehouse 不支持 `.fz` 压缩 FITS；一行坏数据（NaN、RA=360.0）使整个星表文件失败；
- Warehouse `fits-wcs` 按约一个单元宽度网格采样，边缘/角上的单元可能漏；锥形查询环采样可能漏内部单元，
  大半径锥形会超 ES `terms` 上限；`catalog-healpix` 不检查 NESTED；反查要求阶数完全相等；
- MOC-Core 多边形方向（大于半球或含极点）、凹多边形、锥形/多边形边界保守程度未验证；
  precision 词表与 fixture 不一致（`entrypoint-only`/`truncated`）；
- Workspace 仍用 MOC-Core 1.0.0 与 sky-globe 0.1.1（带源码补丁），需对齐；本地扫描需消费同一份参考向量。

## 发版与验证约定

- 代码版本同步五个文件：`package.json`、`package-lock.json`（含根包字段）、`Chart.yaml` 的 version/appVersion、
  `values.yaml` 默认 tag、`server/server.ts` health 版本。
- 部署流程见 [CLAUDE.md](CLAUDE.md)。使用实际 prod release 已有 values；生产升级由用户在终端执行。
- 修改被 release-manifest 收录的文档会改变 hash：在已 hydrate 的工作区运行 `npm run catalog:build` 并验证；本地重建不等于发布。
  **本机数据状态（2026-11-16 已理顺）**：SPHEREx DR1 与 Euclid DR1-Foundation（Wide/Deep）三个图层此前在
  `layer-registry.json` 停在 `awaiting_publication`（校验器只接受 path-HEALPix 配方）、Euclid 不在构建计划、
  footprints/来源状态/包目录都没补齐，导致 `artifacts:validate`、`catalog:build` 失败，服务起不来。现已：
  1. 从 IRSA 重取三份官方 MOC（字节与锁文件 SHA-256 完全一致），用仓库的 `moc_build_worker` 与 1.2.0 SDK 重新生成图层目录；
     结果与用户手工放入的 Codex 3.1.0 包字节一致，原 Codex 包已隔离到 `/tmp/asa-codex-3.1.0/`（会随重启丢失，不入库）；
  2. 图层改 `acquired`，Euclid 补进 `public-build-plan.json`，`survey-footprints.json` 补三个产品，来源状态补齐；
  3. `rebuild_resource_packages.py` 允许“精确全天 MOC 且登记阶数与解码阶数一致”绕过 O4 下限（与 `isFullSkyMoc` 同规则，
     AKARI 因登记 O5 而解码 O0 仍按原规则推迟）；生成 `public-euclid-footprints@3.2.0` 与 `public-spherex-footprints@3.2.0`，
     3.1.0 作为历史版本保留（已从 2026-09-27 collection 还原原始字节）；
  4. 重建 manifest（503 文件，bundle `public-survey-footprints-2026-11-16`）；`artifacts:validate` 通过（163 产品 / 83 图层）；
     测试计数同步（160→163、80→83 等）。全套 Node 572 项 570 通过 0 失败 2 跳过；Python 74 项通过。
  **仍未验证**：这些包是本机生成的，**尚未发布、未激活**；线上 prod 仍是旧 bundle。官方 MOC 重取只对 IRSA 来源（3 个）成立，
  其余 80 个 CDS 来源的 raw 输入本机不存在（CDS MocServer 故障），所以不能全量 `core:rebuild-public`，也不要这样做。
  字体切片测试需要 `fontTools`：`CJK_FONT_PYTHON` 指向装有 fonttools 的解释器（本次用 `~/.cache/moc-venv/v/bin/python`）。
- 本机无 git-lfs：`vendor/moc-core/*.tar.gz` 与 `artifacts/…/moc-core/*.tar.gz` 显示为已修改是假差异，不要提交；
  推送必要时 `--no-verify`。

## 不可突破的边界

先读 [AGENTS.md](AGENTS.md)、[pipeline](docs/pipeline.md)、[boundaries](docs/boundaries.md)、[coverage workflow](docs/coverage-workflow.md)、
[原生单元管理](docs/native-unit-management.md)、[存储](docs/public-artifact-storage.md)、
[发布运行架构](docs/publication-runtime-split.md)。

- 下载计划是 JSON/CSV 来源清单，Assets 不代下载科学数据。无链接仍保留来源身份。
- 只连接配置的 Warehouse ES；输入清单、扫描正文和任务快照属于 evidence，不进浏览器初始请求。
- CSST 私有内容仅属 Workspace，禁止恢复到 Assets。
- 保留 ICRS/NESTED、真实 order 与 exact/estimated/entrypoint-only/truncated；分页耗尽不等于库存完整。
- 原生索引使用受管候选，审核后归档全部依赖，再 CAS 激活并通过 runtime/site HTTP；不原地覆盖活动索引。
- v3 HUD 基线 `.tmp-screens/mockup/atlas-v3-{dark,light}.png` 保留。
