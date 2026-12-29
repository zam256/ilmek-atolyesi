# Graph Report - bileklik-sablon  (2026-12-29)

## Corpus Check
- 79 files · ~406,327 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .desktop 1)

## Summary
- 4105 nodes · 7990 edges · 192 communities (108 shown, 84 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 373 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0218c7e6`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StudioCanvas.tsx
- useProjectStore.ts
- App.tsx
- three.core.js
- with
- normalBridge.ts
- canvasRenderer.ts
- lucide-react
- build
- WeavingPanel.tsx
- computeNormalPattern
- compilerOptions
- main.mjs
- compilerOptions
- steps
- bracelet.ts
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
- svgGenerator.ts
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
- Mesh
- Triangle
- PerspectiveCamera
- SkinnedMesh
- InstancedMesh
- WebXRController
- EventDispatcher
- .constructor
- bracelet3d.js
- WebGLShadowMap
- uploadTexture
- ObjectLoader
- clamp
- ImageLoader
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
- .constructor
- warn
- Curve
- WebGLMaterials
- DataTexture
- ._updateDrawParameters
- Skeleton
- PositionalAudio
- WebGLUniformsGroups
- linux
- .fromJSON
- PolyhedronGeometry
- addShape
- LoadingManager
- MeshPhysicalMaterial
- .constructor
- WebGLPrograms
- .copy
- Shape
- Frustum
- FrustumArray
- WebGLRenderList
- WebGLShaderCache
- OrbitController
- .toJSON
- DataArrayTexture
- ExternalTexture
- .dispose
- yarn-material.js
- CompressedArrayTexture
- CurvePath
- WebGLBackground
- ShapeUtils
- WebGLOutput
- Composite
- TextureUtils
- LineCurve
- LineCurve3
- .constructor
- WebGLClipping
- WebGLGeometries
- AnimationObjectGroup
- SplineCurve
- .setHSL
- Cylindrical
- GLBufferAttribute
- ShaderMaterial
- Points
- flatten
- WebGLAttributes
- getNormalizationScale
- Clock
- CubicBezier
- CubicBezierCurve
- warnOnce
- MaterialLoader
- QuadraticBezier
- WebGLProperties
- AnimationLoader
- BoxHelper
- cloneUniforms
- SRGBToLinear
- DataUtils
- Matrix2
- AudioAnalyser
- WebGLObjects
- animate
- probeAsync
- Uniform
- .compileAsync
- checkGeometryIntersection
- CubicPoly
- euclideanModulo
- Int32BufferAttribute
- Uint32BufferAttribute
- Uint8BufferAttribute
- Uint8ClampedBufferAttribute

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
- `ColorBuffer()` --calls--> `Vector4`  [EXTRACTED]
  public/dugum-rehberi/vendor/three.module.js → public/dugum-rehberi/vendor/three.core.js
- `PrintOptions` --references--> `BraceletProject`  [EXTRACTED]
  src/components/export/PatternPdf.tsx → src/types/bracelet.ts
- `motif()` --calls--> `getSwatchLetter()`  [EXTRACTED]
  src/components/layout/StartPage.tsx → src/data/palettes.ts
- `PatternProfile` --references--> `NormalKnotType`  [EXTRACTED]
  src/core/normalBridge.ts → src/types/bracelet.ts
- `RawCandidate` --references--> `NormalKnotType`  [EXTRACTED]
  src/core/normalBridge.ts → src/types/bracelet.ts

## Import Cycles
- None detected.

## Communities (192 total, 84 thin omitted)

### Community 0 - "StudioCanvas.tsx"
Cohesion: 0.09
Nodes (44): clamp(), formatKnotTypeLabel(), getAlphaSidePadding(), getIdleHoverCaption(), PatternPreviewTab(), REPEAT_OPTIONS, VIEW_MODES, alphaHoverEquals() (+36 more)

### Community 1 - "useProjectStore.ts"
Cohesion: 0.04
Nodes (82): names, Tool(), generateAlphaSymmetryGrid(), captureCustomTemplateFromProject(), buildNormalLoopClosure(), analyzeNormalLoop(), generateSymmetryKnots(), extractNormalTargetGrid() (+74 more)

### Community 2 - "App.tsx"
Cohesion: 0.06
Nodes (51): react-dom@^19.1.0, lucide-react, react, react-dom, zustand, App(), EditorHint(), isEditableTarget() (+43 more)

### Community 3 - "three.core.js"
Cohesion: 0.01
Nodes (241): RFC-3987, _aabbAxes, _addedEvent, _alignedPosition, _axis, _baseVector, _batchIntersects, _boneMatrix (+233 more)

### Community 4 - "with"
Cohesion: 0.06
Nodes (37): runs-on, steps, strategy, CSC_IDENTITY_AUTO_DISCOVERY, artifact, cmd, os, jobs (+29 more)

### Community 5 - "normalBridge.ts"
Cohesion: 0.06
Nodes (78): ALL_KNOTS, applyKnotRow(), applySwapMask(), buildPatternAwareNeutralRow(), buildPatternAwareNormalBridge(), addSchedule(), buildPatternProfile(), computeFifoDest() (+70 more)

### Community 6 - "canvasRenderer.ts"
Cohesion: 0.05
Nodes (71): AlphaWeftTabGeometry, buildPaletteLabelMap(), drawAlphaHorizontalArrow(), drawKnotArrow(), drawRepeatBoundaryLine(), drawRoundedPillPath(), drawRoundedRect(), drawRoundedTopTab() (+63 more)

### Community 7 - "lucide-react"
Cohesion: 0.14
Nodes (14): dependencies, dexie@^4.0.11, @fontsource/ibm-plex-sans@^6.0.1, @fontsource/jetbrains-mono@^6.0.1, @fontsource/space-grotesk@^6.0.1, lucide-react@^0.511.0, react@^19.1.0, zundo@^2.3.0 (+6 more)

### Community 8 - "build"
Cohesion: 0.15
Nodes (13): build, appId, artifactName, directories, files, nsis, productName, win (+5 more)

### Community 9 - "WeavingPanel.tsx"
Cohesion: 0.13
Nodes (22): GuideDialog(), GuideDialogProps, KnotGuide(), readPreference(), arrows, knotNames, Props, readInitialDone() (+14 more)

### Community 10 - "computeNormalPattern"
Cohesion: 0.09
Nodes (37): ExportStudio(), save(), flags, formats, decimal(), exportPatternPdf(), MiniPattern(), Page (+29 more)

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

### Community 15 - "bracelet.ts"
Cohesion: 0.06
Nodes (60): ROLE_META, BUILTIN_ALPHA_TEMPLATES, BUILTIN_NORMAL_TEMPLATES, contrastText(), RightInspector(), TemplateMiniPreview(), colorChoice(), applyCustomTemplateToProject() (+52 more)

### Community 16 - "package.json"
Cohesion: 0.08
Nodes (29): description, desktopName, devDependencies, electron-builder@^26.18.0, tailwindcss@^4.1.7, @tailwindcss/vite@^4.1.7, @types/node@^22.15.21, @types/react@^19.1.5 (+21 more)

### Community 17 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, build:dir, build:electron, build:linux, build:win, dev, dev:electron (+4 more)

### Community 18 - "three.module.js"
Cohesion: 0.01
Nodes (43): _cache, ColorManagement, Compatibility, DefaultLoadingManager, getConsoleFunction(), MOUSE, RenderObjectRefreshType, ReversedDepthFuncs (+35 more)

### Community 19 - "main.js"
Cohesion: 0.03
Nodes (73): applyTheme(), arrowCone, arrowConeMat, arrowRibbonMat, barMesh, brassMat, btnGuides, btnLoop (+65 more)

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
Nodes (43): actions, batch(), GeneratorTab(), changeView(), choice(), generate(), lock(), open() (+35 more)

### Community 31 - "LivePreviewPanel.tsx"
Cohesion: 0.12
Nodes (19): LivePreviewMode, LivePreviewPanel(), REPEAT_OPTIONS, syncCanvasDpr(), BraceletViewer(), defaults, Form, loadViewer() (+11 more)

### Community 32 - "svgGenerator.ts"
Cohesion: 0.18
Nodes (17): buildAlphaWeftThreads(), buildPaletteLookup(), calculateAlphaYarn(), computeAlphaPattern(), expandAlphaComputation(), GeneratePatternSvgOptions, alphaHorizontalArrowSvgPath(), buildLegendSvg() (+9 more)

### Community 33 - "PMREMGenerator"
Cohesion: 0.09
Nodes (20): floorPowerOfTwo(), BackgroundBlurGenerator, createCubeMaterial(), createCubeRenderTarget(), CubeMapGenerator, _getBlurMaterial(), _getBlurMaterial$1(), _getCubemapMaterial() (+12 more)

### Community 34 - "error"
Cohesion: 0.07
Nodes (26): enhanceLogMessage(), error(), WebGLInfo(), update(), WebGLState(), ColorBuffer(), compressedTexImage2D(), compressedTexImage3D() (+18 more)

### Community 35 - "electron"
Cohesion: 0.50
Nodes (3): { contextBridge, ipcRenderer }, electron@^45.8.2, electron

### Community 36 - ".parseObject"
Cohesion: 0.06
Nodes (13): AmbientLight, DirectionalLight, Fog, FogExp2, HemisphereLight, Light, LightProbe, LineLoop (+5 more)

### Community 38 - ".setAttribute"
Cohesion: 0.07
Nodes (10): arrayNeedsUint32(), CapsuleGeometry, CircleGeometry, isUniqueEdge(), LatheGeometry, PlaneGeometry, RingGeometry, TorusGeometry (+2 more)

### Community 39 - "Material"
Cohesion: 0.07
Nodes (10): Material, MeshDepthMaterial, MeshDistanceMaterial, MeshLambertMaterial, MeshMatcapMaterial, MeshNormalMaterial, MeshToonMaterial, PointsMaterial (+2 more)

### Community 40 - "Float32BufferAttribute"
Cohesion: 0.08
Nodes (12): AxesHelper, Box3Helper, DirectionalLightHelper, Float32BufferAttribute, getBoneList(), GridHelper, LineBasicMaterial, LineDashedMaterial (+4 more)

### Community 41 - "Ray"
Cohesion: 0.07
Nodes (5): ascSort(), intersect(), Layers, Ray, Raycaster

### Community 46 - "earcutLinked"
Cohesion: 0.11
Nodes (33): area(), compareXYSlope(), createNode(), cureLocalIntersections(), earcut(), earcutLinked(), eliminateHole(), eliminateHoles() (+25 more)

### Community 48 - "BufferAttribute"
Cohesion: 0.09
Nodes (4): BufferAttribute, Int16BufferAttribute, Int8BufferAttribute, Uint16BufferAttribute

### Community 50 - "photoPattern.ts"
Cohesion: 0.11
Nodes (27): clamp(), dmcColors, initialFrame, PhotoTab(), openFile(), Preview(), Range(), RangeProps (+19 more)

### Community 51 - "KeyframeTrack"
Cohesion: 0.09
Nodes (9): BooleanKeyframeTrack, ColorKeyframeTrack, hasTangents(), KeyframeTrack, QuaternionKeyframeTrack, scaleTangentTimes(), shiftTangentTimes(), StringKeyframeTrack (+1 more)

### Community 52 - "Texture"
Cohesion: 0.08
Nodes (5): CanvasTexture, FramebufferTexture, Source, Texture, TextureSource

### Community 53 - "LightShadow"
Cohesion: 0.08
Nodes (5): DirectionalLightShadow, LightShadow, PointLightShadow, SpotLight, SpotLightShadow

### Community 54 - "Euler"
Cohesion: 0.10
Nodes (3): Euler, MeshPhongMaterial, Scene

### Community 55 - "WebGLTextures"
Cohesion: 0.15
Nodes (27): WebGLTextures(), deallocateRenderTarget(), deallocateTexture(), deleteTexture(), destroyRenderTarget(), destroyTexture(), dispose(), getInternalFormat() (+19 more)

### Community 56 - "AnimationClip"
Cohesion: 0.08
Nodes (12): AnimationClip, AnimationUtils, convertArray(), flattenJSON(), getKeyframeOrder(), getTrackTypeForValueTypeName(), isTypedArray(), makeClipAdditive() (+4 more)

### Community 57 - "WebXRManager"
Cohesion: 0.10
Nodes (5): WebGLAnimation(), WebXRManager, onInputSourcesChange(), onSessionEnd(), onSessionEvent()

### Community 58 - "Path"
Cohesion: 0.12
Nodes (4): ArcCurve, EllipseCurve, Path, ShapePath

### Community 60 - "Loader"
Cohesion: 0.08
Nodes (5): AudioLoader, CompressedTextureLoader, DataTextureLoader, ImageBitmapLoader, Loader

### Community 61 - "BufferGeometry"
Cohesion: 0.11
Nodes (6): BufferGeometry, convertBufferAttribute(), getArrayBuffer(), getInterleavedBuffer(), getTypedArray(), InstancedBufferGeometry

### Community 62 - "Interpolant"
Cohesion: 0.10
Nodes (8): BezierInterpolant, cubicBezierSlope(), CubicInterpolant, DiscreteInterpolant, Interpolant, LinearInterpolant, QuaternionLinearInterpolant, solveBezierParameter()

### Community 65 - "editor-flow.cjs"
Cohesion: 0.10
Nodes (18): { app }, assert, click(), { join }, { mkdtempSync }, { once }, { setTimeout: wait }, { tmpdir } (+10 more)

### Community 66 - ".getAttribute"
Cohesion: 0.12
Nodes (6): CameraHelper, addLine(), addPoint(), copyAttributeData(), EdgesGeometry, setPoint()

### Community 69 - ".constructor"
Cohesion: 0.14
Nodes (19): createCanvasElement(), getDFGLUT(), countLightProbeGrids(), deallocateMaterial(), getProgram(), getProgramVariant(), getUniformList(), markUniformsLightsNeedsUpdate() (+11 more)

### Community 70 - "Timer"
Cohesion: 0.10
Nodes (3): AudioContext, AudioListener, Timer

### Community 71 - "FileLoader"
Cohesion: 0.13
Nodes (6): handleError(), BufferGeometryLoader, FileLoader, readData(), HttpError, LoaderUtils

### Community 72 - "WebGLProgram"
Cohesion: 0.09
Nodes (19): filterEmptyLine(), generateDefines(), generateEnvMapBlendingDefine(), generateEnvMapModeDefine(), generatePrecision(), generateShadowMapTypeDefine(), generateVertexExtensions(), getEncodingComponents() (+11 more)

### Community 73 - "LOD"
Cohesion: 0.11
Nodes (4): BoxGeometry, buildPlane(), CubeCamera, LOD

### Community 74 - "InterleavedBuffer"
Cohesion: 0.12
Nodes (4): generateUUID(), getArrayKey(), InstancedInterleavedBuffer, InterleavedBuffer

### Community 78 - "arraysEqual"
Cohesion: 0.17
Nodes (22): allocTexUnits(), arraysEqual(), copyArray(), initShadowTexture(), setValueM2(), setValueM3(), setValueM4(), setValueT1() (+14 more)

### Community 79 - "knot-choreography.js"
Cohesion: 0.13
Nodes (17): CORE_RADIUS, extend(), forward, KNOT_META, KnotChoreographer, makeFrames(), hitch(), open (+9 more)

### Community 81 - "WebGLUniforms"
Cohesion: 0.10
Nodes (12): addUniform(), fetchAttributeLocations(), getPureArraySetter(), getShaderErrors(), getSingularSetter(), handleSource(), parseUniform(), PureArrayUniform (+4 more)

### Community 82 - "WebGLBindingStates"
Cohesion: 0.19
Nodes (21): WebGLBindingStates(), bindVertexArrayObject(), createBindingState(), createVertexArrayObject(), deleteVertexArrayObject(), disableUnusedAttributes(), dispose(), enableAttribute() (+13 more)

### Community 83 - "initGLContext"
Cohesion: 0.10
Nodes (6): WebGLBufferRenderer(), WebGLCapabilities(), WebGLExtensions(), WebGLIndexedBufferRenderer(), initGLContext(), WebGLUtils()

### Community 85 - "Mesh"
Cohesion: 0.13
Nodes (4): checkIntersection(), Line, Mesh, PlaneHelper

### Community 87 - "PerspectiveCamera"
Cohesion: 0.16
Nodes (3): ArrayCamera, PerspectiveCamera, StereoCamera

### Community 91 - "EventDispatcher"
Cohesion: 0.12
Nodes (3): Controls, EventDispatcher, UniformsGroup

### Community 92 - ".constructor"
Cohesion: 0.12
Nodes (5): HemisphereLightHelper, MeshBasicMaterial, OctahedronGeometry, PointLightHelper, SphereGeometry

### Community 93 - "bracelet3d.js"
Cohesion: 0.20
Nodes (13): background(), bracelet(), createViewer(), draw(), magnify(), reset(), resize(), spin() (+5 more)

### Community 94 - "WebGLShadowMap"
Cohesion: 0.16
Nodes (9): CubeDepthTexture, DepthTexture, WebGLRenderTarget, WebGLCubeRenderTarget, WebGLShadowMap(), getDepthMaterial(), onMaterialDispose(), renderObject() (+1 more)

### Community 95 - "uploadTexture"
Cohesion: 0.19
Nodes (17): getByteLength(), getTextureTypeByteLength(), generateMipmap(), getDimensions(), getInternalDepthFormat(), getMipLevels(), getTargetType(), resizeImage() (+9 more)

### Community 96 - "ObjectLoader"
Cohesion: 0.23
Nodes (5): ObjectLoader, deserializeImage(), loadImage(), deserializeImage(), parseConstant()

### Community 98 - "ImageLoader"
Cohesion: 0.14
Nodes (7): CubeTexture, CubeTextureLoader, ImageLoader, onImageError(), onImageLoad(), removeEventListeners(), TextureLoader

### Community 100 - "ExtrudeGeometry"
Cohesion: 0.13
Nodes (4): ExtrudeGeometry, ShapeGeometry, toJSON(), toJSON$1()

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

### Community 109 - ".constructor"
Cohesion: 0.16
Nodes (5): ArrowHelper, ConeGeometry, CylinderGeometry, generateCap(), generateTorso()

### Community 110 - "warn"
Cohesion: 0.16
Nodes (7): createElementNS(), ImageUtils, serializeImage(), setQuaternionFromProperEuler(), warn(), allocateTextureUnit(), createCanvas()

### Community 112 - "WebGLMaterials"
Cohesion: 0.33
Nodes (14): WebGLMaterials(), refreshMaterialUniforms(), refreshTransformUniform(), refreshUniformsCommon(), refreshUniformsDash(), refreshUniformsDistance(), refreshUniformsLine(), refreshUniformsMatcap() (+6 more)

### Community 113 - "DataTexture"
Cohesion: 0.19
Nodes (3): ascIdSort(), copyArrayContents(), DataTexture

### Community 117 - "WebGLUniformsGroups"
Cohesion: 0.28
Nodes (11): WebGLUniformsGroups(), createBuffer(), getUniformSize(), hasUniformChanged(), hasValueChanged(), onUniformsGroupsDispose(), prepareUniformsGroup(), update() (+3 more)

### Community 118 - "linux"
Cohesion: 0.17
Nodes (12): linux, entry, Comment, Name, StartupWMClass, category, desktop, executableName (+4 more)

### Community 120 - "PolyhedronGeometry"
Cohesion: 0.17
Nodes (4): DodecahedronGeometry, IcosahedronGeometry, PolyhedronGeometry, TetrahedronGeometry

### Community 121 - "addShape"
Cohesion: 0.27
Nodes (10): addShape(), addUV(), addVertex(), buildLidFaces(), buildSideFaces(), f3(), f4(), getBevelVec() (+2 more)

### Community 124 - ".constructor"
Cohesion: 0.30
Nodes (11): applyRadius(), azimuth(), correctSeam(), correctUV(), correctUVs(), generateUVs(), getVertexByIndex(), inclination() (+3 more)

### Community 125 - "WebGLPrograms"
Cohesion: 0.21
Nodes (8): isPackedRGFormat(), WebGLPrograms(), acquireProgram(), getChannel(), getParameters(), getProgramCacheKey(), getProgramCacheKeyBooleans(), getProgramCacheKeyParameters()

### Community 127 - "Shape"
Cohesion: 0.24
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

### Community 148 - ".constructor"
Cohesion: 0.36
Nodes (5): TubeGeometry, generateBufferData(), generateIndices(), generateSegment(), generateUVs()

### Community 150 - "WebGLGeometries"
Cohesion: 0.39
Nodes (7): WebGLGeometries(), destroyGeometry(), dispose(), get(), getWireframeAttribute(), onGeometryDispose(), updateWireframeAttribute()

### Community 153 - ".setHSL"
Cohesion: 0.33
Nodes (3): damp(), hue2rgb(), lerp()

### Community 159 - "flatten"
Cohesion: 0.29
Nodes (7): flatten(), setValueM2Array(), setValueM3Array(), setValueM4Array(), setValueV2fArray(), setValueV3fArray(), setValueV4fArray()

### Community 160 - "WebGLAttributes"
Cohesion: 0.43
Nodes (5): WebGLAttributes(), ascStartSort(), createBuffer(), update(), updateBuffer()

### Community 161 - "getNormalizationScale"
Cohesion: 0.33
Nodes (3): denormalize(), getNormalizationScale(), normalize()

### Community 163 - "CubicBezier"
Cohesion: 0.33
Nodes (5): CubicBezier(), CubicBezierP0(), CubicBezierP1(), CubicBezierP2(), CubicBezierP3()

### Community 167 - "QuadraticBezier"
Cohesion: 0.33
Nodes (4): QuadraticBezier(), QuadraticBezierP0(), QuadraticBezierP1(), QuadraticBezierP2()

### Community 172 - "cloneUniforms"
Cohesion: 0.40
Nodes (4): cloneUniforms(), cloneUniformsGroups(), isThreeObject(), mergeUniforms()

### Community 173 - "SRGBToLinear"
Cohesion: 0.40
Nodes (3): createColorManagement(), LinearToSRGB(), SRGBToLinear()

### Community 174 - "DataUtils"
Cohesion: 0.40
Nodes (3): DataUtils, fromHalfFloat(), toHalfFloat()

### Community 179 - "WebGLObjects"
Cohesion: 0.67
Nodes (3): WebGLObjects(), onInstancedMeshDispose(), update()

### Community 180 - "animate"
Cohesion: 0.67
Nodes (3): animate(), setPlaying(), syncPlayButton()

## Knowledge Gaps
- **1 isolated node(s):** `RFC-3987`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1675 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **84 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Vector3` connect `Vector3` to `three.core.js`, `three.module.js`, `.parseObject`, `.setAttribute`, `Euler`, `BufferGeometry`, `.getAttribute`, `.constructor`, `LOD`, `Mesh`, `WebXRController`, `.constructor`, `clamp`, `SphericalHarmonics3`, `WebGLLights`, `.constructor`, `Curve`, `addShape`, `.constructor`, `.copy`, `.constructor`, `Points`, `.normalize`, `.angleTo`, `.fromJSON`, `.fromArray`, `.applyQuaternion`, `checkGeometryIntersection`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **What connects `RFC-3987` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StudioCanvas.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Why does `WebGLRenderer` connect `WebGLRenderer` to `three.module.js`, `error`, `WebXRManager`, `.constructor`, `.dispose`, `probeAsync`, `.compileAsync`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `useProjectStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0438969764837626 - nodes in this community are weakly interconnected._
- **Why does `Vector2` connect `Vector2` to `three.core.js`, `three.module.js`, `.setAttribute`, `Material`, `Texture`, `LightShadow`, `Euler`, `WebGLTextures`, `WebXRManager`, `Path`, `.getAttribute`, `WebGLShadowMap`, `clamp`, `.toJSON`, `WebGLLights`, `.constructor`, `Curve`, `addShape`, `MeshPhysicalMaterial`, `.constructor`, `Shape`, `DataArrayTexture`, `.constructor`, `SplineCurve`, `.fromJSON`, `checkGeometryIntersection`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05879692446856626 - nodes in this community are weakly interconnected._