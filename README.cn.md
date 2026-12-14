<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/public/icon_without_name_lon_web_dark.svg">
    <img src="site/public/icon_without_name_lon_web.svg" alt="Astro Survey Atlas 标志" width="160">
  </picture>
</p>

# Astro Survey Atlas · Assets

**你关心的这片天区，哪些巡天覆盖了？数据又在哪里？**

<!-- 徽章数字来自 docs/badges/*.json，数据变化后运行 npm run badges:build 重新生成。 -->
[![Sky Atlas: live](https://img.shields.io/badge/SKY%20ATLAS-LIVE-0b7285?style=for-the-badge&labelColor=090d10&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI%2BCiAgPHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjMDkwZDEwIi8%2BCiAgPGNpcmNsZSBjeD0iMzIiIGN5PSIzMiIgcj0iMjQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzU1ZWNkMCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtZGFzaGFycmF5PSI0MiAxOCIvPgogIDxjaXJjbGUgY3g9IjMyIiBjeT0iMzIiIHI9IjE0IiBmaWxsPSJub25lIiBzdHJva2U9IiNmMmNmNjIiIHN0cm9rZS13aWR0aD0iMiIvPgogIDxjaXJjbGUgY3g9IjMyIiBjeT0iMzIiIHI9IjYiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmODQ2ZiIgc3Ryb2tlLXdpZHRoPSIyIi8%2BCjwvc3ZnPgo%3D)](https://astro.assets.72602.space/atlas/)
[![HEALPix: NESTED · ICRS](https://img.shields.io/badge/HEALPix-NESTED%20%C2%B7%20ICRS-5b21b6?style=for-the-badge&labelColor=090d10)](docs/moc-core-contract.md)
[![Coverage: MOC](https://img.shields.io/badge/COVERAGE-MOC-0e7490?style=for-the-badge&labelColor=090d10)](docs/coverage-workflow.md)
[![Surveys](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FAstro-Survey-Atlas%2FAssets%2Fmain%2Fdocs%2Fbadges%2Fsurveys.json&style=for-the-badge)](https://astro.assets.72602.space/surveys/)
[![Layers](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FAstro-Survey-Atlas%2FAssets%2Fmain%2Fdocs%2Fbadges%2Flayers.json&style=for-the-badge)](docs/coverage-workflow.md)
[![Export: manifest, not data](https://img.shields.io/badge/EXPORT-MANIFEST%2C%20NOT%20DATA-d97706?style=for-the-badge&labelColor=090d10)](docs/data-scope.md)
[![API: region:query](https://img.shields.io/badge/API-REGION%3AQUERY-334155?style=for-the-badge&labelColor=090d10)](https://astro.assets.72602.space/api-docs/)
[![License: Apache-2.0](https://img.shields.io/badge/LICENSE-APACHE--2.0-16a34a?style=for-the-badge&labelColor=090d10)](LICENSE)

Assets 是一个以**交互式 HEALPix 天球**为核心的开源图册。你可以逐个天区单元
比较公开巡天的覆盖范围，查看它们在哪里重合，再追溯到原始档案。

[**打开在线天球图册**](https://astro.assets.72602.space/atlas/) ·
[巡天目录](https://astro.assets.72602.space/surveys/) ·
[参与贡献](#参与贡献) · [English](README.md)

[![天球图册在四阶 HEALPix 天球上以不同颜色显示三项巡天的覆盖范围](docs/images/sky-atlas.jpg)](https://astro.assets.72602.space/atlas/)

## 试用示例：DESI 光谱与 Euclid 影像

1. 打开[天球图册](https://astro.assets.72602.space/atlas/)的图层面板，在 **DESI** 下
   启用 **DR1 spectra and redshifts**，在 **Euclid** 下启用 **ERO NISP.H**。
2. 先点一下天球，再按 <kbd>G</kbd> 显示重合范围。点选高亮区域查看详情。
3. 预览这片天区的数据来源；如果有档案入口，可以打开它查看可获取的数据。

浏览覆盖范围和预览来源不需要 API Key。完整来源反查（包括翻页和导出完整的
JSON/CSV 清单）需要带 `region:query` 权限的 Key。

## 从覆盖范围找到数据来源

- **覆盖范围告诉你去哪里找。** Assets 用多阶覆盖图（MOC）展示已发布的覆盖范围，
  并在同一 HEALPix 网格分辨率下比较不同巡天。
- **来源证据告诉你能找到什么。** 来源映射支持时，结果会给出巡天分块、图像砖块或
  观测记录等单元。查询会区分精确匹配、估计结果和仅有档案入口的情况，并标注
  截断结果。覆盖范围不等于完整文件清单。
- **下载计划告诉你下一步去哪。** JSON/CSV 导出的是来源清单，不是科学数据。
  请按原始档案的访问政策获取数据。

## 参与贡献

不用先在本地跑起来也能帮忙。可以[浏览现有问题](https://github.com/Astro-Survey-Atlas/Assets/issues)，
也可以[新建 Issue](https://github.com/Astro-Survey-Atlas/Assets/issues/new)，从这些小事开始：

- **反馈难懂的查询结果。** 附上巡天、数据版本、天区（坐标或 HEALPix 阶数和单元编号）
  以及你预期看到的结果。
- **推荐巡天或指出来源有误。** 提供官方公开覆盖图、档案或发布说明的链接，
  说明它能补充或更正什么。
- **让第一次使用更顺手。** 改进一个界面提示或翻译，或者补充一个可复现的巡天重合示例。

提交 PR 前，请先读[贡献指南](CONTRIBUTING.md)。如果 Assets 帮你找到了数据，
欢迎点个 Star 支持项目。

## 开发与集成

- **代码：** 使用 Node.js 22 或更高版本。运行 `npm ci` 和 `npm run test:node:code`
  可执行 CI 中的部分 Node.js 检查。完整测试见[贡献指南](CONTRIBUTING.md)，
  本地运行所需的发布数据见[存储指南](docs/public-artifact-storage.md)。
- **API：** 看[在线接口文档](https://astro.assets.72602.space/api-docs/)或
  [天区反查快速开始](docs/api-quickstart.md)。
- **数据：** 查看[数据包发布版本](https://astro.assets.72602.space/releases/)及
  [数据覆盖范围与限制](docs/data-scope.md)。
- **架构：** Assets 发布经审阅的公开覆盖和来源证据；
  [Warehouse](https://github.com/Astro-Survey-Atlas/Warehouse) 扫描来源；
  [Workspace](https://github.com/Astro-Survey-Atlas/Workspace) 保存用户数据。
  工作流程与接口契约见[文档索引](docs/README.md)。

## 许可证

[Apache-2.0](LICENSE) · [声明](NOTICE) ·
[Astro Survey Atlas](https://github.com/Astro-Survey-Atlas) 项目之一。
