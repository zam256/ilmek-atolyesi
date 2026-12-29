# Graph Report - bileklik-sablon  (2026-12-29)

## Corpus Check
- 79 files · ~405,838 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 4104 nodes · 7986 edges · 201 communities (103 shown, 98 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 373 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `11c174f4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StudioCanvas.tsx
- useProjectStore.ts
- App.tsx
- three.core.js
- with
- normalBridge.ts
- bracelet.ts
- lucide-react
- build
- WeavingPanel.tsx
- computeNormalPattern
- compilerOptions
- main.mjs
- compilerOptions
- steps
- normalEngine.ts
- package.json
- scripts
- three.module.js
- main.js
- Vector3
- vite
- İlmek Atölyesi
- desktop.d.ts
- Vector2
- author
- Vector4
- tsconfig.json
- baslat.sh
- patternGenerator.ts
- LivePreviewPanel.tsx
- wristSizing.ts
- PMREMGenerator
- error
- electron
- .parseObject
- WebGLRenderer
- .setAttribute
- Material
- Float32BufferAttribute
- Ray
- Quaternion
- Box3
- Object3D
- AnimationAction
- earcutLinked
- Matrix4
- BufferAttribute
- Color
- photoPattern.ts
- KeyframeTrack
- Texture
- LightShadow
- Euler
- WebGLTextures
- AnimationClip
- WebXRManager
- Path
- Audio
- Loader
- BufferGeometry
- Interpolant
- PropertyBinding
- Matrix3
- editor-flow.cjs
- .getAttribute
- Box2
- .constructor
- Timer
- FileLoader
- WebGLProgram
- LOD
- InterleavedBuffer
- InterleavedBufferAttribute
- Plane
- Sphere
- arraysEqual
- knot-choreography.js
- BatchedMesh
- WebGLUniforms
- WebGLBindingStates
- initGLContext
- AnimationMixer
- Line
- Triangle
- PerspectiveCamera
- SkinnedMesh
- InstancedMesh
- WebXRController
- EventDispatcher
- canvasRenderer.ts
- bracelet3d.js
- WebGLShadowMap
- uploadTexture
- ObjectLoader
- clamp
- CubeTexture
- SphericalHarmonics3
- ExtrudeGeometry
- Camera
- RenderTarget
- VideoTexture
- Line3
- .toJSON
- PropertyMixer
- WebGLLights
- updateSimulation
- setupRenderTarget
- createElementNS
- Curve
- WebGLMaterials
- DataTexture
- ._updateDrawParameters
- Skeleton
- PositionalAudio
- WebGLUniformsGroups
- Layers
- .copy
- PolyhedronGeometry
- addShape
- LoadingManager
- MeshPhysicalMaterial
- .constructor
- WebGLPrograms
- .copy
- Shape
- Frustum
- QuadraticBezierCurve
- WebGLRenderList
- WebGLShaderCache
- OrbitController
- .toJSON
- DataArrayTexture
- ExternalTexture
- .dispose
- yarn-material.js
- Raycaster
- CompressedArrayTexture
- CurvePath
- WebGLBackground
- ShapeUtils
- WebGLOutput
- Composite
- TextureUtils
- LineCurve
- LineCurve3
- .parse
- WebGLClipping
- WebGLGeometries
- AnimationObjectGroup
- SplineCurve
- Spherical
- Cylindrical
- GLBufferAttribute
- ShaderMaterial
- Points
- flatten
- WebGLAttributes
- EllipseCurve
- Clock
- CubicBezier
- CubicBezierCurve
- warnOnce
- MaterialLoader
- QuadraticBezier
- WebGLProperties
- AnimationLoader
- cloneUniforms
- WebGLIndexedBufferRenderer
- DataUtils
- Matrix2
- AudioAnalyser
- ImageBitmapLoader
- animate
- probeAsync
- Uniform
- WebGLCapabilities
- checkGeometryIntersection
- CubicPoly
- euclideanModulo
- Int32BufferAttribute
- Uint32BufferAttribute
- Uint8BufferAttribute
- Uint8ClampedBufferAttribute
- .load
- LineDashedMaterial
- repository
- Int16BufferAttribute
- Int8BufferAttribute
- Uint16BufferAttribute

## God Nodes (most connected - your core abstractions)
1. `Vector3` - 112 edges
2. `Vector2` - 90 edges
3. `useProjectStore` - 87 edges
4. `Object3D` - 74 edges
5. `BufferGeometry` - 69 edges
6. `warn()` - 68 edges
7. `Vector4` - 65 edges
8. `BufferAttribute` - 56 edges
9. `WebGLTextures()` - 54 edges
10. `WebGLRenderer` - 52 edges

## Surprising Connections (you probably didn't know these)
- `PrintOptions` --references--> `BraceletProject`  [EXTRACTED]
  src/components/export/PatternPdf.tsx → src/types/bracelet.ts
- `ColorBuffer()` --calls--> `Vector4`  [EXTRACTED]
  public/dugum-rehberi/vendor/three.module.js → public/dugum-rehberi/vendor/three.core.js
- `allocateTextureUnit()` --calls--> `warn()`  [EXTRACTED]
  public/dugum-rehberi/vendor/three.module.js → public/dugum-rehberi/vendor/three.core.js
- `motif()` --calls--> `getSwatchLetter()`  [EXTRACTED]
  src/components/layout/StartPage.tsx → src/data/palettes.ts
- `StartPage()` --calls--> `useProjectStore`  [EXTRACTED]
  src/components/layout/StartPage.tsx → src/store/useProjectStore.ts

## Import Cycles
- None detected.

## Communities (201 total, 98 thin omitted)

### Community 0 - "StudioCanvas.tsx"
Cohesion: 0.10
Nodes (39): clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, VIEW_MODES, alphaHoverEquals() (+31 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.05
Nodes (79): generateAlphaSymmetryGrid(), captureCustomTemplateFromProject(), generateSymmetryKnots(), extractNormalTargetGrid(), solveNormalKnotsForStrings(), changeColors(), clearLegacyWeaveKeysForProject(), cloneWeavingState() (+71 more)

### Community 2 - "App.tsx"
Cohesion: 0.08
Nodes (35): lucide-react, react, App(), EditorHint(), isEditableTarget(), TAB_KEYS, WorkspaceOverlayDrawer(), WorkspaceOverlayDrawerProps (+27 more)

### Community 3 - "three.core.js"
Cohesion: 0.01
Nodes (241): RFC-3987, _aabbAxes, _addedEvent, _alignedPosition, _axis, _baseVector, _batchIntersects, _boneMatrix (+233 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalBridge.ts"
Cohesion: 0.07
Nodes (72): ALL_KNOTS, applyKnotRow(), applySwapMask(), buildNormalLoopClosure(), buildPatternAwareNeutralRow(), buildPatternAwareNormalBridge(), addSchedule(), buildPatternProfile() (+64 more)

### Community 6 - "bracelet.ts"
Cohesion: 0.04
Nodes (73): ALPHA_TOOLS, Divider(), KnotGlyph(), LeftToolbar(), LeftToolbarProps, NORMAL_KNOT_TOOLS, ToolButton(), ToolButtonProps (+65 more)

### Community 7 - "lucide-react"
Cohesion: 0.10
Nodes (25): dependencies, dexie@^4.0.11, @fontsource/ibm-plex-sans@^6.0.1, @fontsource/jetbrains-mono@^6.0.1, @fontsource/space-grotesk@^6.0.1, lucide-react@^0.511.0, react@^19.1.0, react-dom@^19.1.0 (+17 more)

### Community 8 - "build"
Cohesion: 0.08
Nodes (25): build, appId, artifactName, directories, files, linux, nsis, productName (+17 more)

### Community 9 - "WeavingPanel.tsx"
Cohesion: 0.14
Nodes (21): GuideDialog(), GuideDialogProps, KnotGuide(), readPreference(), arrows, knotNames, Props, readInitialDone() (+13 more)

### Community 10 - "computeNormalPattern"
Cohesion: 0.11
Nodes (30): ExportStudio(), save(), flags, formats, exportPatternPdf(), MiniPattern(), Page, PageNumber() (+22 more)

### Community 11 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, exactOptionalPropertyTypes, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 12 - "main.mjs"
Cohesion: 0.17
Nodes (14): APP_ROOT, createWindow(), DEFAULT_WINDOW, __dirname, DIST_DIR, getSaveFilters(), ICON_PATH, loadWindowState() (+6 more)

### Community 13 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+9 more)

### Community 14 - "steps"
Cohesion: 0.12
Nodes (16): runs-on, steps, jobs, check, name, on, pull_request, push (+8 more)

### Community 15 - "normalEngine.ts"
Cohesion: 0.07
Nodes (49): motif(), BUILTIN_ALPHA_TEMPLATES, BUILTIN_NORMAL_TEMPLATES, contrastText(), RightInspector(), TemplateMiniPreview(), colorChoice(), contrastText() (+41 more)

### Community 16 - "package.json"
Cohesion: 0.11
Nodes (18): devDependencies, electron-builder@^26.18.0, tailwindcss@^4.1.7, @tailwindcss/vite@^4.1.7, @types/node@^22.15.21, @types/react@^19.1.5, @types/react-dom@^19.1.5, typescript@^5.8.3 (+10 more)

### Community 17 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, build:dir, build:electron, build:linux, build:win, dev, dev:electron (+4 more)

### Community 18 - "three.module.js"
Cohesion: 0.01
Nodes (43): _cache, DefaultLoadingManager, getConsoleFunction(), MathUtils, MOUSE, RenderObjectRefreshType, ReversedDepthFuncs, setConsoleFunction() (+35 more)

### Community 19 - "main.js"
Cohesion: 0.03
Nodes (73): applyTheme(), arrowCone, arrowConeMat, arrowRibbonMat, barMesh, brassMat, btnGuides, btnLoop (+65 more)

### Community 20 - "Vector3"
Cohesion: 0.04
Nodes (4): buildPlane(), generateTorso(), applyRadius(), Vector3

### Community 22 - "İlmek Atölyesi"
Cohesion: 0.33
Nodes (5): Desen araçları, Geliştirme ve Masaüstü Komutları, İlmek Atölyesi, Paketleme (Linux ve Windows), Özellikler

### Community 23 - "desktop.d.ts"
Cohesion: 0.40
Nodes (4): DesktopSaveFilePayload, DesktopSaveFileResult, IlmekDesktopApi, Window

### Community 25 - "author"
Cohesion: 0.67
Nodes (3): author, email, name

### Community 30 - "patternGenerator.ts"
Cohesion: 0.09
Nodes (44): actions, batch(), GeneratorTab(), changeView(), choice(), generate(), lock(), open() (+36 more)

### Community 31 - "LivePreviewPanel.tsx"
Cohesion: 0.10
Nodes (17): ProjectBar(), LivePreviewMode, LivePreviewPanel(), REPEAT_OPTIONS, syncCanvasDpr(), StudioTab(), ThreadCount(), BraceletViewer() (+9 more)

### Community 32 - "wristSizing.ts"
Cohesion: 0.13
Nodes (25): ROLE_META, Form, modelFor(), Stitch, buildAlphaWeftThreads(), buildPaletteLookup(), calculateAlphaYarn(), computeAlphaPattern() (+17 more)

### Community 33 - "PMREMGenerator"
Cohesion: 0.07
Nodes (21): CubeCamera, floorPowerOfTwo(), BackgroundBlurGenerator, createCubeMaterial(), createCubeRenderTarget(), CubeMapGenerator, _getBlurMaterial(), _getBlurMaterial$1() (+13 more)

### Community 34 - "error"
Cohesion: 0.07
Nodes (26): enhanceLogMessage(), error(), WebGLInfo(), update(), WebGLState(), ColorBuffer(), compressedTexImage2D(), compressedTexImage3D() (+18 more)

### Community 35 - "electron"
Cohesion: 0.50
Nodes (3): { contextBridge, ipcRenderer }, electron@^45.8.2, electron

### Community 36 - ".parseObject"
Cohesion: 0.06
Nodes (14): AmbientLight, DirectionalLight, Fog, FogExp2, HemisphereLight, Light, LightProbe, LineLoop (+6 more)

### Community 38 - ".setAttribute"
Cohesion: 0.06
Nodes (14): arrayNeedsUint32(), BoxGeometry, CapsuleGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, isUniqueEdge(), LatheGeometry (+6 more)

### Community 39 - "Material"
Cohesion: 0.07
Nodes (10): Material, MeshDepthMaterial, MeshDistanceMaterial, MeshLambertMaterial, MeshMatcapMaterial, MeshNormalMaterial, MeshToonMaterial, PointsMaterial (+2 more)

### Community 40 - "Float32BufferAttribute"
Cohesion: 0.08
Nodes (10): AxesHelper, Box3Helper, BoxHelper, getBoneList(), GridHelper, LineBasicMaterial, LineSegments, PolarGridHelper (+2 more)

### Community 46 - "earcutLinked"
Cohesion: 0.11
Nodes (33): area(), compareXYSlope(), createNode(), cureLocalIntersections(), earcut(), earcutLinked(), eliminateHole(), eliminateHoles() (+25 more)

### Community 49 - "Color"
Cohesion: 0.06
Nodes (8): Color, handleAlpha(), createColorManagement(), damp(), hue2rgb(), lerp(), LinearToSRGB(), SRGBToLinear()

### Community 50 - "photoPattern.ts"
Cohesion: 0.11
Nodes (28): clamp(), dmcColors, initialFrame, PhotoTab(), openFile(), Preview(), Range(), RangeProps (+20 more)

### Community 51 - "KeyframeTrack"
Cohesion: 0.10
Nodes (9): BooleanKeyframeTrack, ColorKeyframeTrack, hasTangents(), KeyframeTrack, QuaternionKeyframeTrack, scaleTangentTimes(), shiftTangentTimes(), StringKeyframeTrack (+1 more)

### Community 52 - "Texture"
Cohesion: 0.09
Nodes (5): CanvasTexture, FramebufferTexture, Source, Texture, TextureSource

### Community 53 - "LightShadow"
Cohesion: 0.11
Nodes (3): LightShadow, PointLightShadow, SpotLightShadow

### Community 54 - "Euler"
Cohesion: 0.10
Nodes (3): Euler, MeshPhongMaterial, Scene

### Community 55 - "WebGLTextures"
Cohesion: 0.15
Nodes (20): WebGLTextures(), allocateTextureUnit(), deallocateRenderTarget(), deallocateTexture(), deleteTexture(), destroyRenderTarget(), destroyTexture(), dispose() (+12 more)

### Community 56 - "AnimationClip"
Cohesion: 0.08
Nodes (12): AnimationClip, AnimationUtils, convertArray(), flattenJSON(), getKeyframeOrder(), getTrackTypeForValueTypeName(), isTypedArray(), makeClipAdditive() (+4 more)

### Community 57 - "WebXRManager"
Cohesion: 0.09
Nodes (6): ArrayCamera, WebGLAnimation(), WebXRManager, onInputSourcesChange(), onSessionEnd(), onSessionEvent()

### Community 60 - "Loader"
Cohesion: 0.10
Nodes (5): AudioLoader, CompressedTextureLoader, ImageLoader, Loader, TextureLoader

### Community 62 - "Interpolant"
Cohesion: 0.10
Nodes (8): BezierInterpolant, cubicBezierSlope(), CubicInterpolant, DiscreteInterpolant, Interpolant, LinearInterpolant, QuaternionLinearInterpolant, solveBezierParameter()

### Community 65 - "editor-flow.cjs"
Cohesion: 0.10
Nodes (18): { app }, assert, click(), { join }, { mkdtempSync }, { once }, { setTimeout: wait }, { tmpdir } (+10 more)

### Community 66 - ".getAttribute"
Cohesion: 0.13
Nodes (6): CameraHelper, addLine(), addPoint(), copyAttributeData(), EdgesGeometry, setPoint()

### Community 69 - ".constructor"
Cohesion: 0.15
Nodes (18): createCanvasElement(), countLightProbeGrids(), deallocateMaterial(), getProgram(), getProgramVariant(), getUniformList(), markUniformsLightsNeedsUpdate(), materialNeedsLights() (+10 more)

### Community 70 - "Timer"
Cohesion: 0.10
Nodes (3): AudioContext, AudioListener, Timer

### Community 71 - "FileLoader"
Cohesion: 0.13
Nodes (6): handleError(), BufferGeometryLoader, FileLoader, readData(), HttpError, LoaderUtils

### Community 72 - "WebGLProgram"
Cohesion: 0.09
Nodes (19): filterEmptyLine(), generateDefines(), generateEnvMapBlendingDefine(), generateEnvMapModeDefine(), generatePrecision(), generateShadowMapTypeDefine(), generateVertexExtensions(), getEncodingComponents() (+11 more)

### Community 74 - "InterleavedBuffer"
Cohesion: 0.13
Nodes (3): getArrayKey(), InstancedInterleavedBuffer, InterleavedBuffer

### Community 75 - "InterleavedBufferAttribute"
Cohesion: 0.13
Nodes (4): denormalize(), getNormalizationScale(), InterleavedBufferAttribute, normalize()

### Community 78 - "arraysEqual"
Cohesion: 0.17
Nodes (22): allocTexUnits(), arraysEqual(), copyArray(), initShadowTexture(), setValueM2(), setValueM3(), setValueM4(), setValueT1() (+14 more)

### Community 79 - "knot-choreography.js"
Cohesion: 0.13
Nodes (17): CORE_RADIUS, extend(), forward, KNOT_META, KnotChoreographer, makeFrames(), hitch(), open (+9 more)

### Community 80 - "BatchedMesh"
Cohesion: 0.10
Nodes (5): ascIdSort(), BatchedMesh, copyArrayContents(), minHeapPop(), minHeapPush()

### Community 81 - "WebGLUniforms"
Cohesion: 0.10
Nodes (12): addUniform(), fetchAttributeLocations(), getPureArraySetter(), getShaderErrors(), getSingularSetter(), handleSource(), parseUniform(), PureArrayUniform (+4 more)

### Community 82 - "WebGLBindingStates"
Cohesion: 0.19
Nodes (21): WebGLBindingStates(), bindVertexArrayObject(), createBindingState(), createVertexArrayObject(), deleteVertexArrayObject(), disableUnusedAttributes(), dispose(), enableAttribute() (+13 more)

### Community 83 - "initGLContext"
Cohesion: 0.15
Nodes (7): WebGLBufferRenderer(), WebGLExtensions(), WebGLObjects(), onInstancedMeshDispose(), update(), initGLContext(), WebGLUtils()

### Community 85 - "Line"
Cohesion: 0.08
Nodes (9): ArrowHelper, checkIntersection(), ConeGeometry, DirectionalLightHelper, HemisphereLightHelper, Line, MeshBasicMaterial, PlaneHelper (+1 more)

### Community 91 - "EventDispatcher"
Cohesion: 0.12
Nodes (3): Controls, EventDispatcher, UniformsGroup

### Community 92 - "canvasRenderer.ts"
Cohesion: 0.11
Nodes (35): decimal(), printSheets(), chip(), finishList(), list(), AlphaWeftTabGeometry, buildPaletteLabelMap(), drawAlphaHorizontalArrow() (+27 more)

### Community 93 - "bracelet3d.js"
Cohesion: 0.20
Nodes (13): background(), bracelet(), createViewer(), draw(), magnify(), reset(), resize(), spin() (+5 more)

### Community 94 - "WebGLShadowMap"
Cohesion: 0.16
Nodes (9): CubeDepthTexture, DepthTexture, WebGLRenderTarget, WebGLCubeRenderTarget, WebGLShadowMap(), getDepthMaterial(), onMaterialDispose(), renderObject() (+1 more)

### Community 95 - "uploadTexture"
Cohesion: 0.24
Nodes (16): getByteLength(), getTextureTypeByteLength(), setQuaternionFromProperEuler(), warn(), generateMipmap(), getDimensions(), getInternalDepthFormat(), getMipLevels() (+8 more)

### Community 100 - "ExtrudeGeometry"
Cohesion: 0.09
Nodes (10): ExtrudeGeometry, InstancedBufferGeometry, ShapeGeometry, toJSON(), toJSON$1(), TubeGeometry, generateBufferData(), generateIndices() (+2 more)

### Community 101 - "Camera"
Cohesion: 0.12
Nodes (3): Camera, DirectionalLightShadow, OrthographicCamera

### Community 102 - "RenderTarget"
Cohesion: 0.18
Nodes (4): Data3DTexture, RenderTarget, RenderTarget3D, WebGL3DRenderTarget

### Community 103 - "VideoTexture"
Cohesion: 0.15
Nodes (3): HTMLTexture, VideoFrameTexture, VideoTexture

### Community 107 - "WebGLLights"
Cohesion: 0.13
Nodes (8): shadowCastingAndTexturingLightsFirst(), ShadowUniformsCache(), UniformsCache(), WebGLLights(), setup(), WebGLRenderState(), WebGLRenderStates(), get()

### Community 108 - "updateSimulation"
Cohesion: 0.16
Nodes (10): getActiveStep(), getKnotSteps(), getState(), renderStepPips(), setKnotType(), setProgress(), updateDynamicUI(), updateKnotInfoUI() (+2 more)

### Community 109 - "setupRenderTarget"
Cohesion: 0.36
Nodes (11): getInternalFormat(), getRenderTargetSamples(), rebindTextures(), setTextureCube(), setupDepthRenderbuffer(), setupDepthTexture(), setupFrameBufferTexture(), setupRenderBufferStorage() (+3 more)

### Community 110 - "createElementNS"
Cohesion: 0.40
Nodes (4): createElementNS(), ImageUtils, serializeImage(), createCanvas()

### Community 112 - "WebGLMaterials"
Cohesion: 0.33
Nodes (14): WebGLMaterials(), refreshMaterialUniforms(), refreshTransformUniform(), refreshUniformsCommon(), refreshUniformsDash(), refreshUniformsDistance(), refreshUniformsLine(), refreshUniformsMatcap() (+6 more)

### Community 113 - "DataTexture"
Cohesion: 0.22
Nodes (5): DataTexture, DataTextureLoader, deserializeImage(), loadImage(), getDFGLUT()

### Community 117 - "WebGLUniformsGroups"
Cohesion: 0.28
Nodes (11): WebGLUniformsGroups(), createBuffer(), getUniformSize(), hasUniformChanged(), hasValueChanged(), onUniformsGroupsDispose(), prepareUniformsGroup(), update() (+3 more)

### Community 120 - "PolyhedronGeometry"
Cohesion: 0.13
Nodes (5): DodecahedronGeometry, IcosahedronGeometry, OctahedronGeometry, PolyhedronGeometry, TetrahedronGeometry

### Community 121 - "addShape"
Cohesion: 0.27
Nodes (10): addShape(), addUV(), addVertex(), buildLidFaces(), buildSideFaces(), f3(), f4(), getBevelVec() (+2 more)

### Community 124 - ".constructor"
Cohesion: 0.28
Nodes (10): azimuth(), correctSeam(), correctUV(), correctUVs(), generateUVs(), getVertexByIndex(), inclination(), pushVertex() (+2 more)

### Community 125 - "WebGLPrograms"
Cohesion: 0.21
Nodes (8): isPackedRGFormat(), WebGLPrograms(), acquireProgram(), getChannel(), getParameters(), getProgramCacheKey(), getProgramCacheKeyBooleans(), getProgramCacheKeyParameters()

### Community 127 - "Shape"
Cohesion: 0.28
Nodes (3): Shape, getInteriorPoint(), pointInPolygon()

### Community 130 - "WebGLRenderList"
Cohesion: 0.24
Nodes (7): WebGLRenderList(), getNextRenderItem(), materialVariant(), push(), unshift(), WebGLRenderLists(), get()

### Community 134 - "DataArrayTexture"
Cohesion: 0.20
Nodes (4): DataArrayTexture, WebGLArrayRenderTarget, WebGLMorphtargets(), update()

### Community 135 - "ExternalTexture"
Cohesion: 0.20
Nodes (3): ExternalTexture, WebXRDepthSensing, onAnimationFrame()

### Community 136 - ".dispose"
Cohesion: 0.22
Nodes (6): log(), onContextCreationError(), onContextLost(), onContextRestore(), onXRSessionEnd(), onXRSessionStart()

### Community 137 - "yarn-material.js"
Cohesion: 0.28
Nodes (8): applyColors(), getCurrentColors(), createStudioEnvironment(), createWoodMaterial(), createYarnMaterial(), createYarnTextures(), seededRand(), setYarnColor()

### Community 138 - "Raycaster"
Cohesion: 0.32
Nodes (3): ascSort(), intersect(), Raycaster

### Community 139 - "CompressedArrayTexture"
Cohesion: 0.22
Nodes (3): CompressedArrayTexture, CompressedCubeTexture, CompressedTexture

### Community 141 - "WebGLBackground"
Cohesion: 0.36
Nodes (8): getUnlitUniformColorSpace(), WebGLBackground(), addToRenderList(), getBackground(), getBlurred(), render(), setClear(), refreshFogUniforms()

### Community 142 - "ShapeUtils"
Cohesion: 0.29
Nodes (4): addContour(), Earcut, removeDupEndPts(), ShapeUtils

### Community 145 - "TextureUtils"
Cohesion: 0.25
Nodes (4): contain(), cover(), fill(), TextureUtils

### Community 148 - ".parse"
Cohesion: 0.32
Nodes (5): convertBufferAttribute(), getArrayBuffer(), getInterleavedBuffer(), getTypedArray(), deserializeImage()

### Community 150 - "WebGLGeometries"
Cohesion: 0.39
Nodes (7): WebGLGeometries(), destroyGeometry(), dispose(), get(), getWireframeAttribute(), onGeometryDispose(), updateWireframeAttribute()

### Community 159 - "flatten"
Cohesion: 0.29
Nodes (7): flatten(), setValueM2Array(), setValueM3Array(), setValueM4Array(), setValueV2fArray(), setValueV3fArray(), setValueV4fArray()

### Community 160 - "WebGLAttributes"
Cohesion: 0.43
Nodes (5): WebGLAttributes(), ascStartSort(), createBuffer(), update(), updateBuffer()

### Community 163 - "CubicBezier"
Cohesion: 0.33
Nodes (5): CubicBezier(), CubicBezierP0(), CubicBezierP1(), CubicBezierP2(), CubicBezierP3()

### Community 167 - "QuadraticBezier"
Cohesion: 0.40
Nodes (4): QuadraticBezier(), QuadraticBezierP0(), QuadraticBezierP1(), QuadraticBezierP2()

### Community 172 - "cloneUniforms"
Cohesion: 0.40
Nodes (4): cloneUniforms(), cloneUniformsGroups(), isThreeObject(), mergeUniforms()

### Community 174 - "DataUtils"
Cohesion: 0.40
Nodes (3): DataUtils, fromHalfFloat(), toHalfFloat()

### Community 180 - "animate"
Cohesion: 0.67
Nodes (3): animate(), setPlaying(), syncPlayButton()

### Community 192 - ".load"
Cohesion: 0.83
Nodes (3): onImageError(), onImageLoad(), removeEventListeners()

### Community 195 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **1 isolated node(s):** `RFC-3987`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1675 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **98 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Vector3` connect `Vector3` to `three.core.js`, `three.module.js`, `Vector2`, `.parseObject`, `.setAttribute`, `Euler`, `BufferGeometry`, `.getAttribute`, `.constructor`, `WebXRController`, `clamp`, `SphericalHarmonics3`, `ExtrudeGeometry`, `WebGLLights`, `Curve`, `addShape`, `.constructor`, `.copy`, `Points`, `.normalize`, `.angleTo`, `.fromJSON`, `.fromArray`, `.applyQuaternion`, `checkGeometryIntersection`, `.applyMatrix4`, `.projectOnVector`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **What connects `RFC-3987` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StudioCanvas.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0951219512195122 - nodes in this community are weakly interconnected._
- **Why does `Matrix4` connect `Matrix4` to `three.core.js`, `three.module.js`, `LightShadow`, `Euler`, `.copy`, `.constructor`, `PerspectiveCamera`, `SkinnedMesh`, `Camera`, `.toJSON`, `WebGLLights`, `Curve`, `Skeleton`, `.fromJSON`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.04731355252606255 - nodes in this community are weakly interconnected._
- **Why does `WebGLTextures()` connect `WebGLTextures` to `three.module.js`, `Vector2`, `error`, `initGLContext`, `uploadTexture`, `setupRenderTarget`, `createElementNS`, `warnOnce`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07673469387755102 - nodes in this community are weakly interconnected._