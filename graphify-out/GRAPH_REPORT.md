# Graph Report - bileklik-sablon  (2026-12-28)

## Corpus Check
- 46 files · ~83,053 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 721 nodes · 1750 edges · 36 communities (33 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1003e705`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StudioCanvas.tsx
- useProjectStore.ts
- App.tsx
- animationExporter.ts
- with
- normalBridge.ts
- contracts.ts
- lucide-react
- build
- bracelet.ts
- pngExporter.ts
- compilerOptions
- main.mjs
- compilerOptions
- steps
- RightInspector.tsx
- devDependencies
- scripts
- package.json
- canvasRenderer.ts
- wristSizing.ts
- @tailwindcss/vite
- İlmek Atölyesi
- desktop.d.ts
- LeftToolbar.tsx
- author
- repository
- tsconfig.json
- baslat.sh
- PatternPreviewTab.tsx
- normalEngine.ts
- svgGenerator.ts
- yarnShader.ts
- palettes.ts
- electron

## God Nodes (most connected - your core abstractions)
1. `useProjectStore` - 67 edges
2. `computeNormalPattern()` - 35 edges
3. `StudioCanvas` - 31 edges
4. `getSwatchLetter()` - 30 edges
5. `getNormalRowKnotCount()` - 30 edges
6. `PatternPreviewTab()` - 27 edges
7. `renderAlphaGrid()` - 26 edges
8. `renderNormalDiagram()` - 24 edges
9. `renderAnimationFrame()` - 22 edges
10. `computeAlphaPattern()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `WorkspaceOverlayDrawer()` --calls--> `ExportStudio()`  [EXTRACTED]
  src/App.tsx → src/components/export/ExportStudio.tsx
- `App()` --calls--> `PatternPreviewTab()`  [EXTRACTED]
  src/App.tsx → src/components/preview/PatternPreviewTab.tsx
- `App()` --calls--> `StudioTab()`  [EXTRACTED]
  src/App.tsx → src/components/studio/StudioTab.tsx
- `App()` --indirect_call--> `generateThumbnailDataUrl()`  [INFERRED]
  src/App.tsx → src/core/canvasRenderer.ts
- `App()` --calls--> `useProjectStore`  [EXTRACTED]
  src/App.tsx → src/store/useProjectStore.ts

## Import Cycles
- None detected.

## Communities (36 total, 3 thin omitted)

### Community 0 - "StudioCanvas.tsx"
Cohesion: 0.14
Nodes (25): alphaHoverEquals(), CameraState, clamp(), drawStudioSeamBanner(), easeOutCubic(), evalPaintPulse(), evalPaintSpringScale(), findOriginAtEndCol() (+17 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.06
Nodes (68): generateAlphaSymmetryGrid(), captureCustomTemplateFromProject(), generateSymmetryKnots(), extractNormalTargetGrid(), normalizeBraceletSizing(), clonePaletteSwatches(), getPaletteById(), CHEVRON_KNOTS (+60 more)

### Community 2 - "App.tsx"
Cohesion: 0.13
Nodes (19): lucide-react@^0.511.0, lucide-react, App(), isEditableTarget(), TAB_KEYS, WorkspaceOverlayDrawer(), TopBar(), TopBarProps (+11 more)

### Community 3 - "animationExporter.ts"
Cohesion: 0.09
Nodes (37): ANIMATION_MODES, BACKGROUND_OPTIONS, ExportStudio(), handleExportGif(), handleExportPng(), handleExportSvg(), handleExportWebm(), formatFileSize() (+29 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalBridge.ts"
Cohesion: 0.06
Nodes (82): DrawRealisticNormalKnotOptions, ALL_KNOTS, applyKnotRow(), applySwapMask(), buildNormalLoopClosure(), buildPatternAwareNeutralRow(), buildPatternAwareNormalBridge(), addSchedule() (+74 more)

### Community 6 - "contracts.ts"
Cohesion: 0.05
Nodes (45): WorkspaceOverlayDrawerProps, PrimaryWorkspaceId, RenderNormalDiagramAnimatedOptions, RenderRealisticBraceletAnimatedOptions, AlphaEngineContract, AlphaLayoutOptions, CalculateAlphaYarnFn, CalculateNormalYarnFn (+37 more)

### Community 7 - "lucide-react"
Cohesion: 0.15
Nodes (15): dependencies, dexie@^4.0.11, @fontsource/ibm-plex-sans@^6.0.1, @fontsource/jetbrains-mono@^6.0.1, @fontsource/space-grotesk@^6.0.1, react@^19.1.0, react-dom@^19.1.0, zustand@^5.0.5 (+7 more)

### Community 8 - "build"
Cohesion: 0.08
Nodes (25): build, appId, artifactName, directories, files, linux, nsis, productName (+17 more)

### Community 9 - "bracelet.ts"
Cohesion: 0.12
Nodes (23): ProjectStoreState, AlphaComputation, AlphaDiagramHitResult, AlphaHitResult, AlphaKnotCell, AlphaLayoutMetrics, AlphaPatternData, AlphaSymmetryMode (+15 more)

### Community 10 - "pngExporter.ts"
Cohesion: 0.21
Nodes (18): buildAlphaWeftThreads(), buildPaletteLookup(), calculateAlphaYarn(), computeAlphaPattern(), getAlphaLayoutMetrics(), getNormalLayoutMetrics(), ExportHighResPngFn, ExportResult (+10 more)

### Community 11 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, exactOptionalPropertyTypes, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 12 - "main.mjs"
Cohesion: 0.15
Nodes (14): APP_ROOT, createWindow(), DEFAULT_WINDOW, __dirname, DIST_DIR, getSaveFilters(), ICON_PATH, loadWindowState() (+6 more)

### Community 13 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+9 more)

### Community 14 - "steps"
Cohesion: 0.12
Nodes (16): runs-on, steps, jobs, check, name, on, pull_request, push (+8 more)

### Community 15 - "RightInspector.tsx"
Cohesion: 0.23
Nodes (12): BUILTIN_ALPHA_TEMPLATES, BUILTIN_NORMAL_TEMPLATES, contrastText(), RightInspector(), TemplateMiniPreview(), applyCustomTemplateToProject(), clampInt(), computeNormalTemplatePreviewRows() (+4 more)

### Community 16 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, electron-builder@^26.18.0, tailwindcss@^4.1.7, @types/node@^22.15.21, @types/react@^19.1.5, @types/react-dom@^19.1.5, typescript@^5.8.3, electron-builder (+5 more)

### Community 17 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, build:dir, build:electron, build:linux, build:win, dev, dev:electron (+4 more)

### Community 18 - "package.json"
Cohesion: 0.15
Nodes (12): modern-gif@^2.0.3, zundo@^2.3.0, description, desktopName, homepage, main, name, private (+4 more)

### Community 19 - "canvasRenderer.ts"
Cohesion: 0.13
Nodes (24): AlphaWeftTabGeometry, buildPaletteLabelMap(), buildStringPathPoints(), distToSegmentSq(), drawAlphaHorizontalArrow(), drawKnotArrow(), drawRepeatBoundaryLine(), drawRoundedPillPath() (+16 more)

### Community 20 - "wristSizing.ts"
Cohesion: 0.20
Nodes (14): ROLE_META, buildPaletteMeta(), calculateFullLengthBraceletPlan(), DEFAULT_BRACELET_SIZING, expandProjectToRowCount(), roundCutCm(), TENSION_PRESETS, TensionMetrics (+6 more)

### Community 21 - "@tailwindcss/vite"
Cohesion: 0.29
Nodes (6): @tailwindcss/vite@^4.1.7, vite@^6.3.5, @vitejs/plugin-react@^4.5.0, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 22 - "İlmek Atölyesi"
Cohesion: 0.40
Nodes (4): Geliştirme ve Masaüstü Komutları, İlmek Atölyesi, Paketleme (Linux ve Windows), Özellikler

### Community 23 - "desktop.d.ts"
Cohesion: 0.40
Nodes (4): DesktopSaveFilePayload, DesktopSaveFileResult, IlmekDesktopApi, Window

### Community 24 - "LeftToolbar.tsx"
Cohesion: 0.18
Nodes (13): ALPHA_TOOLS, Divider(), KnotGlyph(), LeftToolbar(), LeftToolbarProps, NORMAL_KNOT_TOOLS, ToolButton(), ToolButtonProps (+5 more)

### Community 25 - "author"
Cohesion: 0.67
Nodes (3): author, email, name

### Community 26 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 30 - "PatternPreviewTab.tsx"
Cohesion: 0.23
Nodes (14): clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, triggerBlobDownload(), VIEW_MODES (+6 more)

### Community 31 - "normalEngine.ts"
Cohesion: 0.17
Nodes (18): LivePreviewMode, LivePreviewPanel(), REPEAT_OPTIONS, syncCanvasDpr(), analyzeNormalLoop(), buildPaletteLookup(), calculateNormalYarn(), calculateNormalYarnFromComputation() (+10 more)

### Community 32 - "svgGenerator.ts"
Cohesion: 0.26
Nodes (12): expandAlphaComputation(), expandNormalPattern(), alphaHorizontalArrowSvgPath(), buildLegendSvg(), buildSmoothSvgPath(), escapeXml(), expandNormalForSvg(), generatePatternSvg() (+4 more)

### Community 33 - "yarnShader.ts"
Cohesion: 0.36
Nodes (12): renderRealisticBracelet(), DrawRealisticAlphaKnotOptions, clamp(), drawRealisticAlphaKnot(), drawRealisticNormalKnot(), drawRoundedRectPath(), drawWovenOvalBody(), hexToRgb() (+4 more)

### Community 34 - "palettes.ts"
Cohesion: 0.33
Nodes (5): CURATED_PALETTES, DEFAULT_PALETTE, DEFAULT_PALETTE_ID, ColorSwatch, PalettePreset

### Community 35 - "electron"
Cohesion: 0.50
Nodes (3): { contextBridge, ipcRenderer }, electron@^45.8.2, electron

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `lucide-react` to `StudioCanvas.tsx`, `App.tsx`, `animationExporter.ts`, `RightInspector.tsx`, `package.json`, `wristSizing.ts`, `LeftToolbar.tsx`, `PatternPreviewTab.tsx`, `normalEngine.ts`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `StudioCanvas.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14461538461538462 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `StudioCanvas.tsx`, `animationExporter.ts`, `RightInspector.tsx`, `package.json`, `wristSizing.ts`, `LeftToolbar.tsx`, `PatternPreviewTab.tsx`, `normalEngine.ts`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05669710806697108 - nodes in this community are weakly interconnected._
- **Why does `build` connect `build` to `package.json`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13230769230769232 - nodes in this community are weakly interconnected._
- **Should `animationExporter.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08879492600422834 - nodes in this community are weakly interconnected._