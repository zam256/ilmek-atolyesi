# Graph Report - bileklik-sablon  (2026-12-28)

## Corpus Check
- 44 files · ~79,829 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 703 nodes · 1669 edges · 27 communities (24 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4b2e94a8`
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
- compilerOptions
- main.mjs
- compilerOptions
- steps
- devDependencies
- scripts
- package.json
- StudioCanvas.tsx
- @tailwindcss/vite
- İlmek Atölyesi
- desktop.d.ts
- electron
- author
- repository
- tsconfig.json
- baslat.sh

## God Nodes (most connected - your core abstractions)
1. `useProjectStore` - 62 edges
2. `computeNormalPattern()` - 33 edges
3. `StudioCanvas` - 31 edges
4. `getNormalRowKnotCount()` - 28 edges
5. `getSwatchLetter()` - 28 edges
6. `PatternPreviewTab()` - 27 edges
7. `renderAlphaGrid()` - 26 edges
8. `renderNormalDiagram()` - 24 edges
9. `renderAnimationFrame()` - 22 edges
10. `compilerOptions` - 20 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `PatternPreviewTab()`  [EXTRACTED]
  src/App.tsx → src/components/preview/PatternPreviewTab.tsx
- `PatternPreviewTab()` --calls--> `exportVectorSvg()`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/core/exporter/svgExporter.ts
- `PatternPreviewTab()` --calls--> `analyzeNormalLoop()`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/core/normalEngine.ts
- `PatternPreviewTab()` --calls--> `computeNormalPattern()`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/core/normalEngine.ts
- `PatternPreviewTab()` --calls--> `useProjectStore`  [EXTRACTED]
  src/components/preview/PatternPreviewTab.tsx → src/store/useProjectStore.ts

## Import Cycles
- None detected.

## Communities (27 total, 3 thin omitted)

### Community 0 - "StudioCanvas.tsx"
Cohesion: 0.14
Nodes (26): alphaHoverEquals(), CameraState, clamp(), drawStudioSeamBanner(), easeOutCubic(), evalPaintPulse(), evalPaintSpringScale(), findOriginAtEndCol() (+18 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.06
Nodes (66): generateAlphaSymmetryGrid(), captureCustomTemplateFromProject(), generateSymmetryKnots(), extractNormalTargetGrid(), clonePaletteSwatches(), getPaletteById(), CHEVRON_KNOTS, cloneProject() (+58 more)

### Community 2 - "App.tsx"
Cohesion: 0.12
Nodes (20): react, App(), isEditableTarget(), TAB_KEYS, WorkspaceOverlayDrawer(), WorkspaceOverlayDrawerProps, PrimaryWorkspaceId, TopBar() (+12 more)

### Community 3 - "animationExporter.ts"
Cohesion: 0.08
Nodes (40): ANIMATION_MODES, BACKGROUND_OPTIONS, ExportStudio(), handleExportGif(), handleExportPng(), handleExportSvg(), handleExportWebm(), formatFileSize() (+32 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalBridge.ts"
Cohesion: 0.06
Nodes (82): DrawRealisticNormalKnotOptions, ALL_KNOTS, applyKnotRow(), applySwapMask(), buildNormalLoopClosure(), buildPatternAwareNeutralRow(), buildPatternAwareNormalBridge(), addSchedule() (+74 more)

### Community 6 - "contracts.ts"
Cohesion: 0.05
Nodes (44): RenderNormalDiagramAnimatedOptions, RenderRealisticBraceletAnimatedOptions, AlphaEngineContract, AlphaLayoutOptions, CalculateAlphaYarnFn, CalculateNormalYarnFn, CanvasRendererContract, ComputeAlphaPatternFn (+36 more)

### Community 7 - "lucide-react"
Cohesion: 0.12
Nodes (16): dependencies, @fontsource/ibm-plex-sans@^6.0.1, @fontsource/jetbrains-mono@^6.0.1, @fontsource/space-grotesk@^6.0.1, lucide-react@^0.511.0, modern-gif@^2.0.3, react@^19.1.0, react-dom@^19.1.0 (+8 more)

### Community 8 - "build"
Cohesion: 0.08
Nodes (25): build, appId, artifactName, directories, files, linux, nsis, productName (+17 more)

### Community 9 - "bracelet.ts"
Cohesion: 0.05
Nodes (66): zustand@^5.0.5, zustand, TopBarProps, WORKSPACE_TABS, ALPHA_TOOLS, Divider(), KnotGlyph(), LeftToolbar() (+58 more)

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
Cohesion: 0.06
Nodes (82): clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, ROLE_META, triggerBlobDownload() (+74 more)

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

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `StudioCanvas.tsx`, `animationExporter.ts`, `lucide-react`, `bracelet.ts`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `StudioCanvas.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13675213675213677 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `StudioCanvas.tsx`, `App.tsx`, `animationExporter.ts`, `bracelet.ts`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0579476861167002 - nodes in this community are weakly interconnected._
- **Why does `build` connect `build` to `package.json`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11612903225806452 - nodes in this community are weakly interconnected._
- **Should `animationExporter.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08244680851063829 - nodes in this community are weakly interconnected._