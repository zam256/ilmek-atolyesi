# Graph Report - bileklik-sablon  (2026-12-28)

## Corpus Check
- 44 files · ~78,121 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 698 nodes · 1636 edges · 27 communities (24 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6beefb1c`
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
- normalBridge.ts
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
1. `useProjectStore` - 61 edges
2. `computeNormalPattern()` - 31 edges
3. `StudioCanvas` - 31 edges
4. `getSwatchLetter()` - 28 edges
5. `PatternPreviewTab()` - 27 edges
6. `renderAlphaGrid()` - 26 edges
7. `renderNormalDiagram()` - 24 edges
8. `renderAnimationFrame()` - 22 edges
9. `compilerOptions` - 20 edges
10. `NormalKnotType` - 18 edges

## Surprising Connections (you probably didn't know these)
- `PatternProfile` --references--> `NormalKnotType`  [EXTRACTED]
  src/core/normalBridge.ts → src/types/bracelet.ts
- `RawCandidate` --references--> `NormalKnotType`  [EXTRACTED]
  src/core/normalBridge.ts → src/types/bracelet.ts
- `EvaluatedCandidate` --references--> `NormalKnotType`  [EXTRACTED]
  src/core/normalBridge.ts → src/types/bracelet.ts
- `makeNeutralNormalRow()` --calls--> `buildPatternAwareNeutralRow()`  [EXTRACTED]
  src/core/normalEngine.ts → src/core/normalBridge.ts
- `buildNormalLoopClosure()` --calls--> `buildPatternAwareNormalBridge()`  [EXTRACTED]
  src/core/normalEngine.ts → src/core/normalBridge.ts

## Import Cycles
- None detected.

## Communities (27 total, 3 thin omitted)

### Community 0 - "canvasRenderer.ts"
Cohesion: 0.10
Nodes (44): clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, ROLE_META, triggerBlobDownload() (+36 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.06
Nodes (67): generateAlphaSymmetryGrid(), captureCustomTemplateFromProject(), generateSymmetryKnots(), extractNormalTargetGrid(), solveNormalKnotsForStrings(), clonePaletteSwatches(), getPaletteById(), CHEVRON_KNOTS (+59 more)

### Community 2 - "App.tsx"
Cohesion: 0.06
Nodes (47): dependencies, @fontsource/ibm-plex-sans@^6.0.1, @fontsource/jetbrains-mono@^6.0.1, @fontsource/space-grotesk@^6.0.1, lucide-react@^0.511.0, react@^19.1.0, react-dom@^19.1.0, zustand@^5.0.5 (+39 more)

### Community 3 - "animationExporter.ts"
Cohesion: 0.08
Nodes (40): ANIMATION_MODES, BACKGROUND_OPTIONS, ExportStudio(), handleExportGif(), handleExportPng(), handleExportSvg(), handleExportWebm(), formatFileSize() (+32 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalSolver.ts"
Cohesion: 0.11
Nodes (38): getNormalRowKnotCount(), getRepeatCycleCount(), autoSolveNormalFromPixels(), buildCandidateStrings(), pushUnique(), buildColumnFirstAppearanceSeed(), buildFirstAppearanceMirroredSeed(), buildFrequencyAllocation() (+30 more)

### Community 6 - "contracts.ts"
Cohesion: 0.05
Nodes (45): RenderNormalDiagramAnimatedOptions, RenderRealisticBraceletAnimatedOptions, AlphaEngineContract, AlphaLayoutOptions, CalculateAlphaYarnFn, CalculateNormalYarnFn, CanvasRendererContract, ComputeAlphaPatternFn (+37 more)

### Community 7 - "normalBridge.ts"
Cohesion: 0.13
Nodes (33): DrawRealisticNormalKnotOptions, ALL_KNOTS, applyKnotRow(), applySwapMask(), buildPatternAwareNeutralRow(), buildPatternAwareNormalBridge(), addSchedule(), buildPatternProfile() (+25 more)

### Community 8 - "build"
Cohesion: 0.08
Nodes (25): build, appId, artifactName, directories, files, linux, nsis, productName (+17 more)

### Community 9 - "bracelet.ts"
Cohesion: 0.08
Nodes (45): BUILTIN_ALPHA_TEMPLATES, BUILTIN_NORMAL_TEMPLATES, contrastText(), RightInspector(), TemplateMiniPreview(), applyCustomTemplateToProject(), clampInt(), computeNormalTemplatePreviewRows() (+37 more)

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
Cohesion: 0.13
Nodes (14): dexie@^4.0.11, modern-gif@^2.0.3, zundo@^2.3.0, description, desktopName, homepage, main, name (+6 more)

### Community 19 - "StudioCanvas.tsx"
Cohesion: 0.06
Nodes (73): alphaHoverEquals(), CameraState, clamp(), drawStudioSeamBanner(), easeOutCubic(), evalPaintPulse(), evalPaintSpringScale(), findOriginAtEndCol() (+65 more)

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

- **Why does `react` connect `App.tsx` to `canvasRenderer.ts`, `animationExporter.ts`, `bracelet.ts`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **Should `canvasRenderer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1036077705827937 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `canvasRenderer.ts`, `animationExporter.ts`, `bracelet.ts`, `package.json`, `StudioCanvas.tsx`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05712050078247261 - nodes in this community are weakly interconnected._
- **Why does `build` connect `build` to `package.json`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05875706214689266 - nodes in this community are weakly interconnected._
- **Should `animationExporter.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08244680851063829 - nodes in this community are weakly interconnected._