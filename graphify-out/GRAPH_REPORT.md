# Graph Report - bileklik-sablon  (2026-12-28)

## Corpus Check
- 45 files · ~82,742 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 719 nodes · 1735 edges · 33 communities (30 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8ff58d60`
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
- db.ts
- compilerOptions
- main.mjs
- compilerOptions
- steps
- RightInspector.tsx
- devDependencies
- scripts
- package.json
- StudioCanvas.tsx
- wristSizing.ts
- @tailwindcss/vite
- İlmek Atölyesi
- desktop.d.ts
- presets.ts
- author
- repository
- tsconfig.json
- baslat.sh
- getSwatchLetter
- normalEngine.ts
- BraceletProject

## God Nodes (most connected - your core abstractions)
1. `useProjectStore` - 65 edges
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
- `App()` --calls--> `PatternPreviewTab()`  [EXTRACTED]
  src/App.tsx → src/components/preview/PatternPreviewTab.tsx
- `PatternPreviewTab()` --calls--> `exportVectorSvg()`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/core/exporter/svgExporter.ts
- `PatternPreviewTab()` --calls--> `analyzeNormalLoop()`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/core/normalEngine.ts
- `PatternPreviewTab()` --calls--> `expandNormalPattern()`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/core/normalEngine.ts
- `PatternPreviewTab()` --calls--> `calculateFullLengthBraceletPlan()`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/core/wristSizing.ts

## Import Cycles
- None detected.

## Communities (33 total, 3 thin omitted)

### Community 0 - "StudioCanvas.tsx"
Cohesion: 0.08
Nodes (50): alphaHoverEquals(), CameraState, clamp(), drawStudioSeamBanner(), easeOutCubic(), evalPaintPulse(), evalPaintSpringScale(), findOriginAtEndCol() (+42 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.11
Nodes (32): generateAlphaSymmetryGrid(), generateSymmetryKnots(), extractNormalTargetGrid(), getPaletteById(), listProjects(), seedIfEmpty(), buildDefaultAlpha(), buildDefaultNormal() (+24 more)

### Community 2 - "App.tsx"
Cohesion: 0.08
Nodes (33): react, App(), isEditableTarget(), TAB_KEYS, WorkspaceOverlayDrawer(), WorkspaceOverlayDrawerProps, PrimaryWorkspaceId, TopBar() (+25 more)

### Community 3 - "animationExporter.ts"
Cohesion: 0.08
Nodes (43): ANIMATION_MODES, BACKGROUND_OPTIONS, ExportStudio(), handleExportGif(), handleExportPng(), handleExportSvg(), handleExportWebm(), formatFileSize() (+35 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalBridge.ts"
Cohesion: 0.06
Nodes (82): DrawRealisticNormalKnotOptions, ALL_KNOTS, applyKnotRow(), applySwapMask(), buildNormalLoopClosure(), buildPatternAwareNeutralRow(), buildPatternAwareNormalBridge(), addSchedule() (+74 more)

### Community 6 - "contracts.ts"
Cohesion: 0.07
Nodes (37): RenderNormalDiagramAnimatedOptions, RenderRealisticBraceletAnimatedOptions, AlphaEngineContract, AlphaLayoutOptions, CalculateAlphaYarnFn, CalculateNormalYarnFn, CanvasRendererContract, ComputeAlphaPatternFn (+29 more)

### Community 7 - "lucide-react"
Cohesion: 0.11
Nodes (18): dependencies, @fontsource/ibm-plex-sans@^6.0.1, @fontsource/jetbrains-mono@^6.0.1, @fontsource/space-grotesk@^6.0.1, lucide-react@^0.511.0, modern-gif@^2.0.3, react@^19.1.0, react-dom@^19.1.0 (+10 more)

### Community 8 - "build"
Cohesion: 0.08
Nodes (25): build, appId, artifactName, directories, files, linux, nsis, productName (+17 more)

### Community 9 - "bracelet.ts"
Cohesion: 0.14
Nodes (20): ProjectStoreState, AlphaComputation, AlphaHitResult, AlphaKnotCell, AlphaPatternData, AlphaSymmetryMode, AlphaWeftThread, AlphaWeftWaypoint (+12 more)

### Community 10 - "db.ts"
Cohesion: 0.15
Nodes (17): BileklikStudioDatabase, createId(), createTemplateId(), db, deleteCustomTemplate(), deleteProject(), duplicateProject(), exportProjectJson() (+9 more)

### Community 11 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, exactOptionalPropertyTypes, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 12 - "main.mjs"
Cohesion: 0.11
Nodes (17): APP_ROOT, createWindow(), DEFAULT_WINDOW, __dirname, DIST_DIR, getSaveFilters(), ICON_PATH, loadWindowState() (+9 more)

### Community 13 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+9 more)

### Community 14 - "steps"
Cohesion: 0.12
Nodes (16): runs-on, steps, jobs, check, name, on, pull_request, push (+8 more)

### Community 15 - "RightInspector.tsx"
Cohesion: 0.19
Nodes (12): BUILTIN_ALPHA_TEMPLATES, BUILTIN_NORMAL_TEMPLATES, contrastText(), RightInspector(), TemplateMiniPreview(), computeNormalTemplatePreviewRows(), buildPaletteMeta(), calculateFullLengthBraceletPlan() (+4 more)

### Community 16 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, electron-builder@^26.18.0, tailwindcss@^4.1.7, @types/node@^22.15.21, @types/react@^19.1.5, @types/react-dom@^19.1.5, typescript@^5.8.3, electron-builder (+5 more)

### Community 17 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, build:dir, build:electron, build:linux, build:win, dev, dev:electron (+4 more)

### Community 18 - "package.json"
Cohesion: 0.18
Nodes (10): dexie@^4.0.11, description, desktopName, homepage, main, name, private, type (+2 more)

### Community 19 - "StudioCanvas.tsx"
Cohesion: 0.07
Nodes (66): clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, ROLE_META, triggerBlobDownload() (+58 more)

### Community 20 - "wristSizing.ts"
Cohesion: 0.14
Nodes (13): DEFAULT_BRACELET_SIZING, TENSION_PRESETS, TensionMetrics, TIE_ALLOWANCE_PRESETS, WRIST_SIZE_PRESETS, CURATED_PALETTES, DEFAULT_PALETTE, DEFAULT_PALETTE_ID (+5 more)

### Community 21 - "@tailwindcss/vite"
Cohesion: 0.29
Nodes (6): @tailwindcss/vite@^4.1.7, vite@^6.3.5, @vitejs/plugin-react@^4.5.0, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 22 - "İlmek Atölyesi"
Cohesion: 0.40
Nodes (4): Geliştirme ve Masaüstü Komutları, İlmek Atölyesi, Paketleme (Linux ve Windows), Özellikler

### Community 23 - "desktop.d.ts"
Cohesion: 0.40
Nodes (4): DesktopSaveFilePayload, DesktopSaveFileResult, IlmekDesktopApi, Window

### Community 24 - "presets.ts"
Cohesion: 0.21
Nodes (13): CHEVRON_KNOTS, cloneProject(), createStarterPresets(), ETHNIC_GRID_ROWS, HEART_GRID_ROWS, makeChevronPalette(), makeEthnicPalette(), makeHeartPalette() (+5 more)

### Community 25 - "author"
Cohesion: 0.67
Nodes (3): author, email, name

### Community 26 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 30 - "getSwatchLetter"
Cohesion: 0.33
Nodes (9): applyCustomTemplateToProject(), captureCustomTemplateFromProject(), clampInt(), createPaletteSwatchId(), relabelPalette(), resolveSlotColorIds(), clonePaletteSwatches(), getSwatchLetter() (+1 more)

### Community 31 - "normalEngine.ts"
Cohesion: 0.20
Nodes (9): KNOT_CYCLE, KnotRuleResult, resolveKnotRule(), NormalComputation, NormalEdgeSegment, NormalKnotResult, NormalLoopAnalysis, NormalSegment (+1 more)

### Community 32 - "BraceletProject"
Cohesion: 0.67
Nodes (3): RenderAnimationFrameOptions, BraceletProject, ExportAnimationOptions

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `StudioCanvas.tsx`, `animationExporter.ts`, `lucide-react`, `RightInspector.tsx`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `StudioCanvas.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07811447811447811 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `StudioCanvas.tsx`, `App.tsx`, `animationExporter.ts`, `RightInspector.tsx`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10795454545454546 - nodes in this community are weakly interconnected._
- **Why does `build` connect `build` to `package.json`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07632850241545894 - nodes in this community are weakly interconnected._
- **Should `animationExporter.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07529411764705882 - nodes in this community are weakly interconnected._