# Graph Report - bileklik-sablon  (2026-12-28)

## Corpus Check
- 42 files · ~69,828 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 640 nodes · 1467 edges · 31 communities (28 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `20a965fc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- canvasRenderer.ts
- useProjectStore.ts
- App.tsx
- animationExporter.ts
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
- LeftToolbar.tsx
- getSwatchLetter
- @tailwindcss/vite
- İlmek Atölyesi
- desktop.d.ts
- electron
- author
- repository
- tsconfig.json
- baslat.sh
- presets.ts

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
10. `exportHighResPng()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `StudioCanvas` --calls--> `cycleNormalKnot()`  [EXTRACTED]
  src/components/studio/StudioCanvas.tsx → src/core/normalEngine.ts
- `WorkspaceOverlayDrawer()` --calls--> `ExportStudio()`  [EXTRACTED]
  src/App.tsx → src/components/export/ExportStudio.tsx
- `ExportStudio()` --calls--> `getProjectRepeatCount()`  [EXTRACTED]
  src/components/export/ExportStudio.tsx → src/store/useProjectStore.ts
- `ExportStudio()` --calls--> `useProjectStore`  [EXTRACTED]
  src/components/export/ExportStudio.tsx → src/store/useProjectStore.ts
- `handleExportPng()` --calls--> `exportHighResPng()`  [EXTRACTED]
  src/components/export/ExportStudio.tsx → src/core/exporter/pngExporter.ts

## Import Cycles
- None detected.

## Communities (31 total, 3 thin omitted)

### Community 0 - "canvasRenderer.ts"
Cohesion: 0.07
Nodes (72): react, clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, ROLE_META (+64 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.13
Nodes (28): extractNormalTargetGrid(), listProjects(), seedIfEmpty(), buildDefaultAlpha(), buildDefaultNormal(), buildSymmetryKnots(), buildThumbnailSafe(), createProjectId() (+20 more)

### Community 2 - "App.tsx"
Cohesion: 0.12
Nodes (21): lucide-react, App(), isEditableTarget(), TAB_KEYS, WorkspaceOverlayDrawer(), WorkspaceOverlayDrawerProps, PrimaryWorkspaceId, TopBar() (+13 more)

### Community 3 - "animationExporter.ts"
Cohesion: 0.09
Nodes (37): ANIMATION_MODES, BACKGROUND_OPTIONS, ExportStudio(), handleExportGif(), handleExportPng(), handleExportSvg(), handleExportWebm(), formatFileSize() (+29 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalSolver.ts"
Cohesion: 0.10
Nodes (42): generateSymmetryKnots(), getNormalRowKnotCount(), getRepeatCycleCount(), autoSolveNormalFromPixels(), buildCandidateStrings(), pushUnique(), buildColumnFirstAppearanceSeed(), buildFirstAppearanceMirroredSeed() (+34 more)

### Community 6 - "contracts.ts"
Cohesion: 0.06
Nodes (38): RenderNormalDiagramAnimatedOptions, AlphaEngineContract, AlphaLayoutOptions, CalculateAlphaYarnFn, CalculateNormalYarnFn, CanvasRendererContract, ComputeAlphaPatternFn, ComputeNormalPatternFn (+30 more)

### Community 7 - "canvasRenderer.ts"
Cohesion: 0.07
Nodes (53): AlphaWeftTabGeometry, buildPaletteLabelMap(), buildStringPathPoints(), distToSegmentSq(), drawAlphaHorizontalArrow(), drawKnotArrow(), drawRepeatBoundaryLine(), drawRoundedPillPath() (+45 more)

### Community 8 - "build"
Cohesion: 0.08
Nodes (25): build, appId, artifactName, directories, files, linux, nsis, productName (+17 more)

### Community 9 - "bracelet.ts"
Cohesion: 0.12
Nodes (24): buildNormalLoopClosure(), cycleNormalKnot(), invertMirrorKnot(), KNOT_CYCLE, KnotRuleResult, makeNeutralNormalRow(), resolveKnotRule(), AlphaComputation (+16 more)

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

### Community 19 - "LeftToolbar.tsx"
Cohesion: 0.16
Nodes (15): ALPHA_TOOLS, Divider(), KnotGlyph(), LeftToolbar(), LeftToolbarProps, NORMAL_KNOT_TOOLS, ToolButton(), ToolButtonProps (+7 more)

### Community 20 - "getSwatchLetter"
Cohesion: 0.16
Nodes (13): getSwatchInfo(), contrastText(), TopStringBar(), TopStringBarProps, clonePaletteSwatches(), CURATED_PALETTES, DEFAULT_PALETTE, DEFAULT_PALETTE_ID (+5 more)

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

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `canvasRenderer.ts` to `App.tsx`, `animationExporter.ts`, `dependencies`, `package.json`, `LeftToolbar.tsx`, `getSwatchLetter`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `canvasRenderer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06772151898734177 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `canvasRenderer.ts`, `animationExporter.ts`, `dependencies`, `package.json`, `LeftToolbar.tsx`, `getSwatchLetter`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12561576354679804 - nodes in this community are weakly interconnected._
- **Why does `build` connect `build` to `package.json`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12433862433862433 - nodes in this community are weakly interconnected._
- **Should `animationExporter.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08879492600422834 - nodes in this community are weakly interconnected._