# Graph Report - bileklik-sablon  (2026-12-28)

## Corpus Check
- 42 files · ~70,490 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 639 nodes · 1464 edges · 35 communities (32 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4d32cd19`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- canvasRenderer.ts
- useProjectStore.ts
- App.tsx
- ExportStudio.tsx
- with
- normalSolver.ts
- contracts.ts
- canvasRenderer.ts
- build
- bracelet.ts
- db.ts
- compilerOptions
- main.mjs
- compilerOptions
- steps
- dependencies
- devDependencies
- scripts
- package.json
- StudioCanvas.tsx
- palettes.ts
- @tailwindcss/vite
- İlmek Atölyesi
- desktop.d.ts
- electron
- author
- repository
- tsconfig.json
- baslat.sh
- presets.ts
- svgGenerator.ts
- yarnShader.ts
- ThemeMode
- RenderNormalDiagramOptions

## God Nodes (most connected - your core abstractions)
1. `useProjectStore` - 54 edges
2. `StudioCanvas` - 31 edges
3. `computeNormalPattern()` - 29 edges
4. `PatternPreviewTab()` - 27 edges
5. `renderAlphaGrid()` - 26 edges
6. `renderNormalDiagram()` - 24 edges
7. `getSwatchLetter()` - 24 edges
8. `renderAnimationFrame()` - 22 edges
9. `compilerOptions` - 20 edges
10. `computeAlphaPattern()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `StudioCanvas` --calls--> `cycleNormalKnot()`  [EXTRACTED]
  src/components/studio/StudioCanvas.tsx → src/core/normalEngine.ts
- `KnotOption` --references--> `NormalKnotType`  [EXTRACTED]
  src/core/normalSolver.ts → src/types/bracelet.ts
- `RightInspector()` --calls--> `analyzeNormalLoop()`  [EXTRACTED]
  src/components/studio/RightInspector.tsx → src/core/normalEngine.ts
- `RightInspector()` --calls--> `buildNormalLoopClosure()`  [EXTRACTED]
  src/components/studio/RightInspector.tsx → src/core/normalEngine.ts
- `RightInspector()` --calls--> `computeNormalPattern()`  [EXTRACTED]
  src/components/studio/RightInspector.tsx → src/core/normalEngine.ts

## Import Cycles
- None detected.

## Communities (35 total, 3 thin omitted)

### Community 0 - "canvasRenderer.ts"
Cohesion: 0.06
Nodes (76): clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, ROLE_META, triggerBlobDownload() (+68 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.11
Nodes (30): generateSymmetryKnots(), clonePaletteSwatches(), getPaletteById(), listProjects(), seedIfEmpty(), buildDefaultAlpha(), buildDefaultNormal(), buildThumbnailSafe() (+22 more)

### Community 2 - "App.tsx"
Cohesion: 0.08
Nodes (35): lucide-react, react, App(), isEditableTarget(), TAB_KEYS, WorkspaceOverlayDrawer(), WorkspaceOverlayDrawerProps, PrimaryWorkspaceId (+27 more)

### Community 3 - "ExportStudio.tsx"
Cohesion: 0.14
Nodes (17): ANIMATION_MODES, BACKGROUND_OPTIONS, ExportStudio(), handleExportGif(), handleExportPng(), handleExportSvg(), handleExportWebm(), formatFileSize() (+9 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalSolver.ts"
Cohesion: 0.10
Nodes (41): getNormalRowKnotCount(), getRepeatCycleCount(), autoSolveNormalFromPixels(), buildCandidateStrings(), pushUnique(), buildColumnFirstAppearanceSeed(), buildFirstAppearanceMirroredSeed(), buildFrequencyAllocation() (+33 more)

### Community 6 - "contracts.ts"
Cohesion: 0.07
Nodes (28): AlphaEngineContract, CalculateAlphaYarnFn, CalculateNormalYarnFn, CanvasRendererContract, ComputeAlphaPatternFn, ComputeNormalPatternFn, CycleNormalKnotFn, DrawRealisticAlphaKnotFn (+20 more)

### Community 7 - "canvasRenderer.ts"
Cohesion: 0.12
Nodes (19): AlphaWeftTabGeometry, buildStringPathPoints(), distToSegmentSq(), drawAlphaHorizontalArrow(), drawKnotArrow(), drawRoundedRect(), getAlphaThreadMaxSlots(), getAlphaWeftTabGeometry() (+11 more)

### Community 8 - "build"
Cohesion: 0.08
Nodes (25): build, appId, artifactName, directories, files, linux, nsis, productName (+17 more)

### Community 9 - "bracelet.ts"
Cohesion: 0.12
Nodes (27): buildNormalLoopClosure(), cycleNormalKnot(), invertMirrorKnot(), KNOT_CYCLE, KnotRuleResult, makeNeutralNormalRow(), resolveKnotRule(), ProjectStoreState (+19 more)

### Community 10 - "db.ts"
Cohesion: 0.19
Nodes (14): cloneProject(), BileklikStudioDatabase, createId(), db, deleteProject(), duplicateProject(), importProjectJson(), isRecord() (+6 more)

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

### Community 15 - "dependencies"
Cohesion: 0.14
Nodes (15): dependencies, @fontsource/ibm-plex-sans@^6.0.1, @fontsource/jetbrains-mono@^6.0.1, @fontsource/space-grotesk@^6.0.1, lucide-react@^0.511.0, modern-gif@^2.0.3, react@^19.1.0, react-dom@^19.1.0 (+7 more)

### Community 16 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, electron-builder@^26.18.0, tailwindcss@^4.1.7, @types/node@^22.15.21, @types/react@^19.1.5, @types/react-dom@^19.1.5, typescript@^5.8.3, electron-builder (+5 more)

### Community 17 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, build:dir, build:electron, build:linux, build:win, dev, dev:electron (+4 more)

### Community 18 - "package.json"
Cohesion: 0.15
Nodes (12): dexie@^4.0.11, zustand@^5.0.5, description, desktopName, homepage, main, name, private (+4 more)

### Community 19 - "StudioCanvas.tsx"
Cohesion: 0.14
Nodes (28): alphaHoverEquals(), CameraState, clamp(), drawStudioSeamBanner(), easeOutCubic(), evalPaintPulse(), evalPaintSpringScale(), findOriginAtEndCol() (+20 more)

### Community 20 - "palettes.ts"
Cohesion: 0.33
Nodes (5): CURATED_PALETTES, DEFAULT_PALETTE, DEFAULT_PALETTE_ID, ColorSwatch, PalettePreset

### Community 21 - "@tailwindcss/vite"
Cohesion: 0.29
Nodes (6): @tailwindcss/vite@^4.1.7, vite@^6.3.5, @vitejs/plugin-react@^4.5.0, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 22 - "İlmek Atölyesi"
Cohesion: 0.40
Nodes (4): Geliştirme ve Masaüstü Komutları, İlmek Atölyesi, Paketleme (Linux ve Windows), Özellikler

### Community 23 - "desktop.d.ts"
Cohesion: 0.40
Nodes (4): DesktopSaveFilePayload, DesktopSaveFileResult, IlmekDesktopApi, Window

### Community 24 - "electron"
Cohesion: 0.50
Nodes (3): { contextBridge, ipcRenderer }, electron@^45.8.2, electron

### Community 25 - "author"
Cohesion: 0.67
Nodes (3): author, email, name

### Community 26 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 30 - "presets.ts"
Cohesion: 0.27
Nodes (10): CHEVRON_KNOTS, createStarterPresets(), ETHNIC_GRID_ROWS, HEART_GRID_ROWS, makeChevronPalette(), makeEthnicPalette(), makeHeartPalette(), makeWavePalette() (+2 more)

### Community 31 - "svgGenerator.ts"
Cohesion: 0.20
Nodes (15): ExportVectorSvgFn, GeneratePatternSvgOptions, slugifyFilename(), exportVectorSvg(), parseSvgDimensions(), expandNormalPattern(), alphaHorizontalArrowSvgPath(), buildLegendSvg() (+7 more)

### Community 32 - "yarnShader.ts"
Cohesion: 0.36
Nodes (11): DrawRealisticAlphaKnotOptions, DrawRealisticNormalKnotOptions, clamp(), drawRealisticAlphaKnot(), drawRealisticNormalKnot(), drawRoundedRectPath(), drawWovenOvalBody(), Rgb (+3 more)

### Community 33 - "ThemeMode"
Cohesion: 0.33
Nodes (6): RenderRealisticBraceletAnimatedOptions, AlphaLayoutOptions, RenderAlphaGridOptions, RenderRealisticBraceletOptions, AlphaHoverState, ThemeMode

### Community 34 - "RenderNormalDiagramOptions"
Cohesion: 0.50
Nodes (4): RenderNormalDiagramAnimatedOptions, NormalLayoutOptions, RenderNormalDiagramOptions, NormalHoverState

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `canvasRenderer.ts`, `ExportStudio.tsx`, `dependencies`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `canvasRenderer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05800588078053996 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `canvasRenderer.ts`, `ExportStudio.tsx`, `dependencies`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11397849462365592 - nodes in this community are weakly interconnected._
- **Why does `build` connect `build` to `package.json`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08048103607770583 - nodes in this community are weakly interconnected._
- **Should `ExportStudio.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1380952380952381 - nodes in this community are weakly interconnected._