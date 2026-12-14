<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/public/icon_without_name_lon_web_dark.svg">
    <img src="site/public/icon_without_name_lon_web.svg" alt="Astro Survey Atlas logo" width="160">
  </picture>
</p>

# Astro Survey Atlas · Assets

**Which surveys cover your patch of sky, and where can you find their data?**

<!-- Badge counts come from docs/badges/*.json; regenerate with `npm run badges:build`. -->
[![Sky Atlas: live](https://img.shields.io/badge/SKY%20ATLAS-LIVE-0b7285?style=for-the-badge&labelColor=090d10&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI%2BCiAgPHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjMDkwZDEwIi8%2BCiAgPGNpcmNsZSBjeD0iMzIiIGN5PSIzMiIgcj0iMjQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzU1ZWNkMCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtZGFzaGFycmF5PSI0MiAxOCIvPgogIDxjaXJjbGUgY3g9IjMyIiBjeT0iMzIiIHI9IjE0IiBmaWxsPSJub25lIiBzdHJva2U9IiNmMmNmNjIiIHN0cm9rZS13aWR0aD0iMiIvPgogIDxjaXJjbGUgY3g9IjMyIiBjeT0iMzIiIHI9IjYiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmODQ2ZiIgc3Ryb2tlLXdpZHRoPSIyIi8%2BCjwvc3ZnPgo%3D)](https://astro.assets.72602.space/atlas/)
[![HEALPix: NESTED · ICRS](https://img.shields.io/badge/HEALPix-NESTED%20%C2%B7%20ICRS-5b21b6?style=for-the-badge&labelColor=090d10)](docs/moc-core-contract.md)
[![Coverage: MOC](https://img.shields.io/badge/COVERAGE-MOC-0e7490?style=for-the-badge&labelColor=090d10)](docs/coverage-workflow.md)
[![Surveys](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FAstro-Survey-Atlas%2FAssets%2Fmain%2Fdocs%2Fbadges%2Fsurveys.json&style=for-the-badge)](https://astro.assets.72602.space/surveys/)
[![Layers](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FAstro-Survey-Atlas%2FAssets%2Fmain%2Fdocs%2Fbadges%2Flayers.json&style=for-the-badge)](docs/coverage-workflow.md)
[![Export: manifest, not data](https://img.shields.io/badge/EXPORT-MANIFEST%2C%20NOT%20DATA-d97706?style=for-the-badge&labelColor=090d10)](docs/data-scope.md)
[![API: region:query](https://img.shields.io/badge/API-REGION%3AQUERY-334155?style=for-the-badge&labelColor=090d10)](https://astro.assets.72602.space/api-docs/)
[![License: Apache-2.0](https://img.shields.io/badge/LICENSE-APACHE--2.0-16a34a?style=for-the-badge&labelColor=090d10)](LICENSE)

Assets is an open-source atlas built around an interactive **HEALPix sky globe**.
Compare public survey footprints cell by cell, see where they overlap, and
trace a selected region back to its source archives.

[**Explore the live Sky Atlas**](https://astro.assets.72602.space/atlas/) ·
[Survey directory](https://astro.assets.72602.space/surveys/) ·
[Contribute](#contribute) · [中文](README.cn.md)

[![Sky Atlas showing three survey footprints in different colors on an order 4 HEALPix globe](docs/images/sky-atlas.jpg)](https://astro.assets.72602.space/atlas/)

## Try an example: DESI spectra + Euclid images

1. In the [Sky Atlas](https://astro.assets.72602.space/atlas/), open the layers
   panel. Under **DESI**, enable **DR1 spectra and redshifts**; under
   **Euclid**, enable **ERO NISP.H**.
2. Click the globe, then press <kbd>G</kbd> to show the
   overlap. Select a highlighted region to inspect it.
3. Preview the sources for that region. Follow an archive link when one is
   available.

No API key is needed to explore coverage or preview sources. Full source
lookup, including pagination and full JSON/CSV exports, requires a
`region:query` key.

## From a footprint to a source

- **Coverage tells you where to look.** Assets uses Multi-Order Coverage maps
  (MOCs) to show published footprints and compare them at a shared HEALPix
  resolution, the grid used to divide the sky into cells.
- **Source evidence tells you what you can find.** Where the source mapping
  supports it, results identify units such as survey tiles, image bricks, or
  observations. Assets distinguishes exact matches from estimates and
  archive-only leads, and flags truncated results. A footprint is not a
  complete file inventory.
- **A download plan tells you where to go next.** The JSON/CSV export is a
  source manifest, not scientific data. Retrieve data from the original source
  under its access policy.

## Contribute

You don’t need to run the stack to help. Check [open issues](https://github.com/Astro-Survey-Atlas/Assets/issues)
or [open an issue](https://github.com/Astro-Survey-Atlas/Assets/issues/new) with
one of these starting points:

- **Report a confusing result.** Include the survey, release, sky region
  (coordinates or HEALPix order and cell), and what you expected to see.
- **Suggest a survey or a correction.** Link to an official public footprint,
  archive, or release note, and explain what it adds or corrects.
- **Improve the first run.** Clarify a label, polish a translation, or add a
  reproducible example for a survey pair.

Read the [contributing guide](CONTRIBUTING.md) before opening a pull request.
If Assets helped you find data, a GitHub star is a simple way to show support.

## Develop and integrate

- **Code:** Use Node.js 22 or newer. Run `npm ci` and `npm run test:node:code`
  for the focused Node.js checks used in CI. See the [contributing guide](CONTRIBUTING.md)
  for the full test setup and [storage guide](docs/public-artifact-storage.md)
  for runtime release data.
- **API:** Start with the [interactive reference](https://astro.assets.72602.space/api-docs/)
  or the [region lookup quickstart](docs/api-quickstart.md).
- **Data:** Browse [versioned data releases](https://astro.assets.72602.space/releases/)
  and check [coverage scope and limitations](docs/data-scope.md).
- **Architecture:** Assets serves reviewed public coverage and source evidence;
  [Warehouse](https://github.com/Astro-Survey-Atlas/Warehouse) runs source scans;
  [Workspace](https://github.com/Astro-Survey-Atlas/Workspace) keeps user data.
  See the [documentation index](docs/README.md) for workflows and contracts.

## License

[Apache-2.0](LICENSE) · [Notices](NOTICE) · Part of
[Astro Survey Atlas](https://github.com/Astro-Survey-Atlas).
