import { memo, useEffect, useRef, type MutableRefObject } from "react"
import * as THREE from "three"

interface MachineWorkflowSceneProps {
  progressRef: MutableRefObject<number>
  accent: string
}

interface LayoutSolid {
  position: THREE.Vector3
  size: THREE.Vector3
  stage: number
  kind: number
}

interface LayoutBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
  width: number
  height: number
  depth: number
}

interface RevealBatch {
  group: THREE.Object3D
  stage: number
  basePosition: THREE.Vector3
  lift: number
  maxOpacity: number
  hideAfterStage?: number
  revealHalfSpan?: number
  minFocusAmount?: number
  meshes?: THREE.InstancedMesh[]
}

interface CameraFrame {
  position: readonly [number, number, number]
  target: readonly [number, number, number]
  rootRotationY: number
  fov: number
}

interface MaterialOpacityEntry {
  material: THREE.Material
  baseOpacity: number
  finalOpacity: number
  contextOpacity: number
  baseColor?: THREE.Color
  baseEmissive?: THREE.Color
  baseEmissiveIntensity?: number
}

interface SolidBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

const ASSET_URL = new URL("../assets/machine-layout-line.bin", import.meta.url).href
const FINAL_STAGE = 5
const VISUAL_PROGRESS_LEAD = 0.26
const FINAL_OVERVIEW_START = FINAL_STAGE - 0.75
const FINAL_OVERVIEW_READY = FINAL_STAGE - 0.5
const FINAL_GROUNDED_START = FINAL_STAGE - 0.58
const FINAL_GROUNDED_READY = FINAL_STAGE - 0.18
const FLOOR_Y = -0.055
const FLOOR_GRID_Y = FLOOR_Y - 0.018
const FLOOR_ZONE_Y = FLOOR_Y + 0.004
const FACTORY_PALETTE = {
  ghost: 0xc8d0d7,
  floor: 0xd8dce0,
  floorLine: 0xaeb7c0,
  wallPanel: 0xb8c1c9,
  machineCasing: 0x607680,
  frame: 0x3f4a54,
  detail: 0x65717c,
  safetyAmber: 0x9c6a28,
  safetyRed: 0x8f3a34,
  accessGreen: 0x557565,
  utilityBlue: 0x50778f,
  utilityTeal: 0x527972,
  reference: 0xc7ced6
} as const
const GHOST_COLOR = new THREE.Color(FACTORY_PALETTE.ghost)
const GENERATED_CELL_BOUNDS = {
  minX: -1.65,
  maxX: 2.05,
  minZ: -1.05,
  maxZ: 0.95
}
const PRIMARY_GENERATED_CELL_BOUNDS = {
  minX: 0.45,
  maxX: 1.32,
  minZ: -1.05,
  maxZ: 0.05
}
const GENERATED_CELL_CLOSEUP_FRAME: CameraFrame = {
  position: [2.85, 2.24, 1.42],
  target: [0.9, 0.9, -0.42],
  rootRotationY: -0.18,
  fov: 21
}
const CAMERA_FRAMES: readonly CameraFrame[] = [
  {
    position: [10.6, 5.8, 9.8],
    target: [-0.45, 0.92, -0.18],
    rootRotationY: -0.58,
    fov: 38
  },
  {
    position: [8.35, 4.35, 6.6],
    target: [-2.7, 0.82, -0.35],
    rootRotationY: -0.62,
    fov: 32
  },
  {
    position: [3.05, 2.36, 1.58],
    target: [0.9, 0.9, -0.42],
    rootRotationY: -0.18,
    fov: 21
  },
  {
    position: [4.7, 2.72, -4.35],
    target: [0.2, 0.98, -0.08],
    rootRotationY: -0.08,
    fov: 27
  },
  {
    position: [4.8, 3.25, -5.35],
    target: [2.1, 1.0, -0.22],
    rootRotationY: 0.42,
    fov: 29
  },
  {
    position: [8.6, 5.3, -7.65],
    target: [0.25, 0.9, -0.16],
    rootRotationY: 0.38,
    fov: 39
  }
]

export const MachineWorkflowScene = memo(function MachineWorkflowScene({
  progressRef,
  accent
}: MachineWorkflowSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 120)

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25))
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.shadowMap.enabled = false
    container.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xe2e8f0, 1.08))
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x111827, 0.58))

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.06)
    keyLight.position.set(5.4, 7.6, 4.8)
    scene.add(keyLight)

    const accentColor = new THREE.Color(accent)
    const root = new THREE.Group()
    root.position.set(0.42, 0.3, 0)
    root.rotation.x = -0.1
    root.scale.setScalar(0.88)
    scene.add(root)

    const revealBatches: RevealBatch[] = []
    let animationId = 0
    let isVisible = true
    let lastRenderedProgress = Number.NaN
    let lastRenderedGroundedAmount = Number.NaN
    let disposed = false
    const cameraPosition = new THREE.Vector3()
    const cameraTarget = new THREE.Vector3()

    fetch(ASSET_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`Unable to load ${ASSET_URL}`)
        return response.arrayBuffer()
      })
      .then((buffer) => {
        if (disposed) return

        const solids = parseLayoutSolids(buffer)
        const bounds = computeBounds(solids)
        addRevealBatch(revealBatches, root, createGround(bounds), 0, 0, 1)
        addRevealBatch(revealBatches, root, createFootprintLayer(solids, accentColor), 0.7, 0, 1)
        addRevealBatch(revealBatches, root, createSafetyAndAccessLayer(bounds, accentColor), 1.25, 0.04, 1, 1.52)
        addRevealBatch(revealBatches, root, createPrimaryMachineCellStructure(accentColor), 1.48, 0.08, 1, 2.72, 0.22, 1)

        const layoutGroup = new THREE.Group()
        layoutGroup.name = "machine-layout-line-step-derivative"
        root.add(layoutGroup)
        createLayoutBatches(solids, bounds).forEach((batch) => {
          layoutGroup.add(batch.group)
          revealBatches.push(batch)
        })

        addRevealBatch(revealBatches, root, createUtilityRoutingLayer(bounds, accentColor), 4.25, 0.08, 1)
        addRevealBatch(revealBatches, root, createReferenceDimensionLayer(bounds, accentColor), 5, 0, 0.7)
        lastRenderedProgress = Number.NaN
      })
      .catch(() => {
        if (disposed) return
        const fallback = createFallbackLine(accentColor)
        root.add(fallback)
        addRevealBatch(revealBatches, root, fallback, 2, 0.22, 1)
        lastRenderedProgress = Number.NaN
      })

    const renderFrame = () => {
      const scrollProgress = THREE.MathUtils.clamp(progressRef.current, 0, FINAL_STAGE)
      const ledProgress = THREE.MathUtils.clamp(scrollProgress + VISUAL_PROGRESS_LEAD, 0, FINAL_STAGE)
      const finalOverviewAmount = smoothstep(normalize(scrollProgress, FINAL_OVERVIEW_START, FINAL_OVERVIEW_READY))
      const finalGroundedAmount = smoothstep(normalize(scrollProgress, FINAL_GROUNDED_START, FINAL_GROUNDED_READY))
      const stageProgress = THREE.MathUtils.lerp(ledProgress, FINAL_STAGE, finalOverviewAmount)
      if (
        Math.abs(stageProgress - lastRenderedProgress) < 0.006 &&
        Math.abs(finalGroundedAmount - lastRenderedGroundedAmount) < 0.006
      ) {
        return
      }

      lastRenderedProgress = stageProgress
      lastRenderedGroundedAmount = finalGroundedAmount
      applyCameraFrame(stageProgress, camera, root, cameraPosition, cameraTarget)

      revealBatches.forEach((batch) => {
        const revealHalfSpan = batch.revealHalfSpan ?? 0.46
        const revealAmount = smoothstep(normalize(stageProgress, batch.stage - revealHalfSpan, batch.stage + revealHalfSpan))
        const holdAmount =
          typeof batch.hideAfterStage === "number"
            ? 1 - smoothstep(normalize(stageProgress, batch.hideAfterStage - 0.18, batch.hideAfterStage + 0.18))
            : 1
        const amount = revealAmount * holdAmount
        const stageDistance = Math.abs(stageProgress - batch.stage)
        const stageFocusAmount = 1 - smoothstep(normalize(stageDistance, 0.5, 1.5))
        const focusAmount = Math.max(stageFocusAmount, finalGroundedAmount, batch.minFocusAmount ?? 0)
        const previousAmount = typeof batch.group.userData.lastRevealAmount === "number" ? batch.group.userData.lastRevealAmount : -1
        const previousFocusAmount = typeof batch.group.userData.lastFocusAmount === "number" ? batch.group.userData.lastFocusAmount : -1
        if (Math.abs(previousAmount - amount) < 0.004 && Math.abs(previousFocusAmount - focusAmount) < 0.01) return

        batch.group.userData.lastRevealAmount = amount
        batch.group.userData.lastFocusAmount = focusAmount
        batch.group.visible = amount > 0.012
        batch.group.position.copy(batch.basePosition)
        batch.group.position.y += (1 - amount) * batch.lift
        const resolvedMaxOpacity = THREE.MathUtils.lerp(batch.maxOpacity, 1, finalGroundedAmount)
        setOpacity(batch.group, amount * resolvedMaxOpacity, focusAmount, finalGroundedAmount)

        batch.meshes?.forEach((mesh) => {
          const total = mesh.userData.totalInstances as number
          mesh.count = amount <= 0.012 ? 0 : Math.max(1, Math.floor(total * amount))
        })
      })

      renderer.render(scene, camera)
    }

    const animate = () => {
      animationId = 0
      if (!isVisible) return

      renderFrame()
      animationId = requestAnimationFrame(animate)
    }

    const startAnimation = () => {
      if (!animationId) {
        animationId = requestAnimationFrame(animate)
      }
    }

    const stopAnimation = () => {
      if (animationId) {
        cancelAnimationFrame(animationId)
        animationId = 0
      }
    }

    const handleResize = () => {
      if (!containerRef.current) return
      const width = containerRef.current.clientWidth
      const height = containerRef.current.clientHeight
      const aspect = width / height

      root.position.x = aspect > 1.9 ? 0.58 : 0.3
      root.position.y = aspect > 1.9 ? 0.46 : 0.26

      camera.aspect = aspect
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      lastRenderedProgress = Number.NaN
    }

    handleResize()
    window.addEventListener("resize", handleResize)

    const visibilityObserver =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              isVisible = entry.isIntersecting

              if (isVisible) {
                lastRenderedProgress = Number.NaN
                startAnimation()
              } else {
                stopAnimation()
              }
            },
            { rootMargin: "160px 0px" }
          )

    visibilityObserver?.observe(container)
    startAnimation()

    return () => {
      disposed = true
      window.removeEventListener("resize", handleResize)
      visibilityObserver?.disconnect()
      stopAnimation()

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }

      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh || object instanceof THREE.Line || object instanceof THREE.LineSegments) {
          if (object.geometry) geometries.add(object.geometry)
          const objectMaterials = Array.isArray(object.material) ? object.material : [object.material]
          objectMaterials.forEach((material) => materials.add(material))
        }
      })
      geometries.forEach((geometry) => geometry.dispose())
      materials.forEach((material) => material.dispose())
      renderer.dispose()
    }
  }, [accent, progressRef])

  return <div ref={containerRef} className="absolute inset-0" aria-hidden="true" />
})

function parseLayoutSolids(buffer: ArrayBuffer): LayoutSolid[] {
  const values = new Float32Array(buffer)
  const solids: LayoutSolid[] = []

  for (let index = 0; index + 7 < values.length; index += 8) {
    const solid = {
      position: new THREE.Vector3(values[index], values[index + 1], values[index + 2]),
      size: new THREE.Vector3(values[index + 3], values[index + 4], values[index + 5]),
      stage: values[index + 6],
      kind: values[index + 7]
    }
    solids.push(solid)
  }

  return solids
}

function computeBounds(solids: LayoutSolid[]): LayoutBounds {
  const bounds = {
    minX: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    minZ: Number.POSITIVE_INFINITY,
    maxZ: Number.NEGATIVE_INFINITY
  }

  solids.forEach((solid) => {
    bounds.minX = Math.min(bounds.minX, solid.position.x - solid.size.x / 2)
    bounds.maxX = Math.max(bounds.maxX, solid.position.x + solid.size.x / 2)
    bounds.minY = Math.min(bounds.minY, solid.position.y - solid.size.y / 2)
    bounds.maxY = Math.max(bounds.maxY, solid.position.y + solid.size.y / 2)
    bounds.minZ = Math.min(bounds.minZ, solid.position.z - solid.size.z / 2)
    bounds.maxZ = Math.max(bounds.maxZ, solid.position.z + solid.size.z / 2)
  })

  return {
    ...bounds,
    width: bounds.maxX - bounds.minX,
    height: bounds.maxY - bounds.minY,
    depth: bounds.maxZ - bounds.minZ
  }
}

function createLayoutBatches(solids: LayoutSolid[], bounds: LayoutBounds): RevealBatch[] {
  const groups = new Map<string, LayoutSolid[]>()
  const frameworkBounds = collectFrameworkBounds(solids)
  solids.forEach((solid) => {
    const materialKind = getMaterialKind(solid, frameworkBounds)
    let stage = getDisplayStage(solid, bounds)
    if (isPrimaryGeneratedCellSolid(solid) && isCellHologramOccluder(solid, materialKind)) {
      stage = 3.02
    }

    const key = `${stage.toFixed(2)}:${materialKind}`
    const existing = groups.get(key)
    if (existing) {
      existing.push(solid)
    } else {
      groups.set(key, [solid])
    }
  })

  const geometry = new THREE.BoxGeometry(1, 1, 1)
  const batches: RevealBatch[] = []

  Array.from(groups.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .forEach(([key, items]) => {
      const [stageText, kindText] = key.split(":")
      const stage = Number(stageText)
      const kind = Number(kindText)
      const material = createKindMaterial(kind)
      const mesh = new THREE.InstancedMesh(geometry, material, items.length)
      const matrix = new THREE.Matrix4()
      const quaternion = new THREE.Quaternion()

      items
        .sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z || a.position.y - b.position.y)
        .forEach((item, index) => {
          matrix.compose(item.position, quaternion, item.size)
          mesh.setMatrixAt(index, matrix)
        })

      mesh.count = 0
      mesh.frustumCulled = false
      mesh.instanceMatrix.needsUpdate = true
      mesh.userData.totalInstances = items.length

      const group = new THREE.Group()
      group.add(mesh)
      prepareOpacity(group)
      batches.push({
        group,
        stage,
        meshes: [mesh],
        basePosition: group.position.clone(),
        lift: stage <= 1 ? 0.06 : 0.18,
        maxOpacity: kind === 3 ? 0.38 : kind === 5 ? 0.42 : kind === 0 ? 0.9 : 1,
        revealHalfSpan: stage < 2 ? 0.22 : stage < 3.35 ? 0.24 : 0.42
      })
    })

  return batches
}

function getDisplayStage(solid: LayoutSolid, bounds: LayoutBounds) {
  if (solid.kind === 3) return 0.6
  if (isGeneratedCellSolid(solid)) {
    if (isPrimaryGeneratedCellSolid(solid)) {
      if (solid.kind === 0) return 1.52
      if (solid.kind === 1 || solid.kind === 4) return 1.58
      return 1.64
    }

    if (solid.kind === 0) return 2.58
    if (solid.kind === 1 || solid.kind === 4) return 2.68
    return 2.78
  }

  const section = THREE.MathUtils.clamp((solid.position.x - bounds.minX) / Math.max(bounds.width, 0.001), 0, 1)
  const baseStage = section < 0.34 ? 2.72 : section < 0.66 ? 2.9 : 3.05

  if (solid.kind === 0) return baseStage
  if (solid.kind === 1 || solid.kind === 4) return baseStage + 0.12
  return baseStage + 0.22
}

function isGeneratedCellSolid(solid: LayoutSolid) {
  return (
    solid.position.x >= GENERATED_CELL_BOUNDS.minX &&
    solid.position.x <= GENERATED_CELL_BOUNDS.maxX &&
    solid.position.z >= GENERATED_CELL_BOUNDS.minZ &&
    solid.position.z <= GENERATED_CELL_BOUNDS.maxZ
  )
}

function isPrimaryGeneratedCellSolid(solid: LayoutSolid) {
  return (
    solid.position.x >= PRIMARY_GENERATED_CELL_BOUNDS.minX &&
    solid.position.x <= PRIMARY_GENERATED_CELL_BOUNDS.maxX &&
    solid.position.z >= PRIMARY_GENERATED_CELL_BOUNDS.minZ &&
    solid.position.z <= PRIMARY_GENERATED_CELL_BOUNDS.maxZ
  )
}

function getMaterialKind(solid: LayoutSolid, frameworkBounds: SolidBounds[] = []) {
  const minDimension = Math.min(solid.size.x, solid.size.y, solid.size.z)
  const maxDimension = Math.max(solid.size.x, solid.size.y, solid.size.z)
  const horizontalSpan = Math.max(solid.size.x, solid.size.z)

  if (isFrameworkAttachmentSolid(solid, frameworkBounds)) return 5
  if (isWallPanelSolid(solid) || isContextShellSolid(solid)) return 5
  if (solid.size.y < 0.28 && horizontalSpan > 1.2) return 5
  if (solid.size.x * solid.size.z > 0.6 && solid.size.y < 0.4) return 5
  if (solid.kind === 0 && minDimension < 0.1 && horizontalSpan > 1.2) return 5
  if (solid.kind === 2 && minDimension < 0.05 && maxDimension > 1.1) return 5
  return solid.kind
}

function isCellHologramOccluder(solid: LayoutSolid, materialKind: number) {
  const wideSpan = Math.max(solid.size.x, solid.size.z)
  const volume = solid.size.x * solid.size.y * solid.size.z
  return materialKind === 5 || (materialKind === 0 && (solid.size.y > 0.72 || wideSpan > 0.52 || volume > 0.05))
}

function collectFrameworkBounds(solids: LayoutSolid[]) {
  return solids.filter(isFrameworkBeamSolid).map((solid) => expandBounds(getSolidBounds(solid), 0.09))
}

function isFrameworkBeamSolid(solid: LayoutSolid) {
  if (solid.kind !== 0) return false

  const verticalPost = solid.size.y > 0.62 && Math.max(solid.size.x, solid.size.z) < 0.32
  const horizontalBeam =
    (solid.size.x > 0.9 && solid.size.y < 0.24 && solid.size.z < 0.24) ||
    (solid.size.z > 0.9 && solid.size.y < 0.24 && solid.size.x < 0.24)

  return verticalPost || horizontalBeam
}

function isFrameworkAttachmentSolid(solid: LayoutSolid, frameworkBounds: SolidBounds[]) {
  if (solid.kind !== 1 && solid.kind !== 2) return false

  const minDimension = Math.min(solid.size.x, solid.size.y, solid.size.z)
  const maxDimension = Math.max(solid.size.x, solid.size.y, solid.size.z)
  const compactConnector = minDimension < 0.16 && maxDimension < 0.48
  if (!compactConnector) return false

  const solidBounds = getSolidBounds(solid)
  return frameworkBounds.some((framework) => boundsIntersect(solidBounds, framework))
}

function getSolidBounds(solid: LayoutSolid): SolidBounds {
  return {
    minX: solid.position.x - solid.size.x / 2,
    maxX: solid.position.x + solid.size.x / 2,
    minY: solid.position.y - solid.size.y / 2,
    maxY: solid.position.y + solid.size.y / 2,
    minZ: solid.position.z - solid.size.z / 2,
    maxZ: solid.position.z + solid.size.z / 2
  }
}

function expandBounds(bounds: SolidBounds, amount: number): SolidBounds {
  return {
    minX: bounds.minX - amount,
    maxX: bounds.maxX + amount,
    minY: bounds.minY - amount,
    maxY: bounds.maxY + amount,
    minZ: bounds.minZ - amount,
    maxZ: bounds.maxZ + amount
  }
}

function boundsIntersect(left: SolidBounds, right: SolidBounds) {
  return (
    left.minX <= right.maxX &&
    left.maxX >= right.minX &&
    left.minY <= right.maxY &&
    left.maxY >= right.minY &&
    left.minZ <= right.maxZ &&
    left.maxZ >= right.minZ
  )
}

function isContextShellSolid(solid: LayoutSolid) {
  if (solid.kind !== 0) return false

  const horizontalArea = solid.size.x * solid.size.z
  const broadSpan = Math.max(solid.size.x, solid.size.z)
  const volume = horizontalArea * solid.size.y
  return solid.size.y > 0.68 || broadSpan > 1.05 || horizontalArea > 0.42 || volume > 0.12
}

function isWallPanelSolid(solid: LayoutSolid) {
  if (solid.kind !== 0 || solid.size.y < 0.45) return false

  const spansX = solid.size.x > 1.2 && solid.size.z < 0.16
  const spansZ = solid.size.z > 1.2 && solid.size.x < 0.16
  return spansX || spansZ
}

function createKindMaterial(kind: number) {
  const machineCellCasingOpacity = 0.36
  const colorByKind: Record<number, THREE.ColorRepresentation> = {
    0: FACTORY_PALETTE.machineCasing,
    1: 0x596775,
    2: 0x7b8792,
    3: FACTORY_PALETTE.wallPanel,
    4: FACTORY_PALETTE.safetyAmber,
    5: FACTORY_PALETTE.wallPanel
  }

  const opacityByKind: Record<number, number> = {
    0: machineCellCasingOpacity,
    1: 1,
    2: 1,
    3: 0.12,
    4: 1,
    5: 0.16
  }
  const opacity = opacityByKind[kind] ?? 0.95
  const contextOpacityByKind: Record<number, number> = {
    0: 0.06,
    1: 0.34,
    2: 0.32,
    3: 0.012,
    4: 0.22,
    5: 0.012
  }
  const finalOpacityByKind: Record<number, number> = {
    0: 1,
    1: 1,
    2: 1,
    3: 1,
    4: 1,
    5: 1
  }

  const material = new THREE.MeshStandardMaterial({
    color: colorByKind[kind] ?? FACTORY_PALETTE.reference,
    emissive: 0x000000,
    emissiveIntensity: 0,
    metalness: kind === 1 || kind === 4 ? 0.18 : 0.07,
    roughness: kind === 0 ? 0.46 : 0.52,
    transparent: opacity < 0.995,
    opacity,
    depthWrite: opacity >= 0.995
  })
  material.userData.baseOpacity = opacity
  material.userData.contextOpacity = contextOpacityByKind[kind] ?? Math.min(opacity, 0.08)
  material.userData.finalOpacity = finalOpacityByKind[kind] ?? opacity
  material.userData.finalEmissiveIntensity = kind === 4 || kind === 5 ? 0.05 : 0
  return material
}

function createGround(bounds: LayoutBounds) {
  const group = new THREE.Group()
  const margin = 0.55
  const width = bounds.width + margin * 2
  const depth = bounds.depth + margin * 2
  const centerX = (bounds.minX + bounds.maxX) / 2
  const centerZ = (bounds.minZ + bounds.maxZ) / 2

  const floorMaterial = new THREE.MeshBasicMaterial({
    color: FACTORY_PALETTE.floor,
    transparent: true,
    opacity: 0.06,
    depthWrite: false
  })
  floorMaterial.userData.baseOpacity = floorMaterial.opacity

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(centerX, FLOOR_Y, centerZ)
  group.add(floor)
  group.add(createFloorGrid(bounds, 0.38))
  group.add(createRectangleLine(centerX, centerZ, width - margin * 0.55, depth - margin * 0.55, FACTORY_PALETTE.floorLine, 0.22, FLOOR_GRID_Y))

  prepareOpacity(group)
  return group
}

function createFloorGrid(bounds: LayoutBounds, step: number) {
  const vertices: number[] = []
  const minX = Math.floor((bounds.minX - 0.4) / step) * step
  const maxX = Math.ceil((bounds.maxX + 0.4) / step) * step
  const minZ = Math.floor((bounds.minZ - 0.4) / step) * step
  const maxZ = Math.ceil((bounds.maxZ + 0.4) / step) * step
  const y = FLOOR_GRID_Y

  for (let x = minX; x <= maxX; x += step) {
    vertices.push(x, y, minZ, x, y, maxZ)
  }

  for (let z = minZ; z <= maxZ; z += step) {
    vertices.push(minX, y, z, maxX, y, z)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
  const material = new THREE.LineBasicMaterial({
    color: FACTORY_PALETTE.floorLine,
    transparent: true,
    opacity: 0.14,
    depthWrite: false
  })
  material.userData.baseOpacity = material.opacity
  return new THREE.LineSegments(geometry, material)
}

function createFloorZone(
  x: number,
  z: number,
  width: number,
  depth: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide
  })
  material.userData.baseOpacity = opacity
  material.userData.finalOpacity = opacity * 0.62

  const zone = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material)
  zone.rotation.x = -Math.PI / 2
  zone.position.set(x, FLOOR_ZONE_Y, z)
  return zone
}

function createFootprintLayer(solids: LayoutSolid[], accentColor: THREE.Color) {
  const group = new THREE.Group()
  const candidates = solids
    .filter((solid) => {
      const bottom = solid.position.y - solid.size.y / 2
      const area = solid.size.x * solid.size.z
      return bottom < 0.12 && area > 0.035 && solid.size.y < 0.55
    })
    .sort((a, b) => b.size.x * b.size.z - a.size.x * a.size.z)
    .slice(0, 90)

  const neutralVertices: number[] = []
  const accentVertices: number[] = []

  candidates.forEach((solid, index) => {
    const target = index < 14 ? accentVertices : neutralVertices
    addRectangleVertices(target, solid.position.x, solid.position.z, solid.size.x, solid.size.z, 0.025)
  })

  if (neutralVertices.length) {
    group.add(createLineSegments(neutralVertices, FACTORY_PALETTE.floorLine, 0.26))
  }

  if (accentVertices.length) {
    group.add(createLineSegments(accentVertices, FACTORY_PALETTE.safetyAmber, 0.82))
  }

  prepareOpacity(group)
  return group
}

function createSafetyAndAccessLayer(bounds: LayoutBounds, accentColor: THREE.Color) {
  const group = new THREE.Group()
  const cellCenterX = (GENERATED_CELL_BOUNDS.minX + GENERATED_CELL_BOUNDS.maxX) / 2
  const cellCenterZ = (GENERATED_CELL_BOUNDS.minZ + GENERATED_CELL_BOUNDS.maxZ) / 2
  const cellWidth = GENERATED_CELL_BOUNDS.maxX - GENERATED_CELL_BOUNDS.minX
  const cellDepth = GENERATED_CELL_BOUNDS.maxZ - GENERATED_CELL_BOUNDS.minZ
  const laneWidth = Math.min(0.68, Math.max(0.44, bounds.width * 0.065))
  const laneDepth = Math.min(Math.max(cellDepth + 1.45, 2.2), Math.max(bounds.depth - 0.7, 1.2))
  const leftLaneX = THREE.MathUtils.clamp(
    GENERATED_CELL_BOUNDS.minX - 0.58,
    bounds.minX + laneWidth / 2,
    bounds.maxX - laneWidth / 2
  )
  const rightLaneX = THREE.MathUtils.clamp(
    GENERATED_CELL_BOUNDS.maxX + 0.58,
    bounds.minX + laneWidth / 2,
    bounds.maxX - laneWidth / 2
  )
  const laneZ = THREE.MathUtils.clamp(
    cellCenterZ + 0.08,
    bounds.minZ + laneDepth / 2,
    bounds.maxZ - laneDepth / 2
  )

  group.add(createFloorZone(cellCenterX, cellCenterZ, cellWidth + 0.72, cellDepth + 0.58, FACTORY_PALETTE.floor, 0.1))
  group.add(createRectangleLine(cellCenterX, cellCenterZ, cellWidth + 0.72, cellDepth + 0.58, FACTORY_PALETTE.safetyAmber, 0.82, FLOOR_ZONE_Y + 0.01))

  ;[leftLaneX, rightLaneX].forEach((x) => {
    group.add(createFloorZone(x, laneZ, laneWidth, laneDepth, FACTORY_PALETTE.floor, 0.07))
    group.add(createRectangleLine(x, laneZ, laneWidth, laneDepth, FACTORY_PALETTE.accessGreen, 0.84, FLOOR_ZONE_Y + 0.012))
  })

  const guardLineZ = GENERATED_CELL_BOUNDS.maxZ + 0.42
  group.add(createPolyline([
    [GENERATED_CELL_BOUNDS.minX - 0.35, 0.12, guardLineZ],
    [GENERATED_CELL_BOUNDS.maxX + 0.35, 0.12, guardLineZ]
  ], FACTORY_PALETTE.safetyRed, 0.86))

  for (let index = 0; index < 8; index += 1) {
    const x = THREE.MathUtils.lerp(GENERATED_CELL_BOUNDS.minX - 0.18, GENERATED_CELL_BOUNDS.maxX + 0.18, index / 7)
    group.add(createPolyline([
      [x - 0.12, FLOOR_ZONE_Y + 0.016, guardLineZ - 0.12],
      [x + 0.12, FLOOR_ZONE_Y + 0.016, guardLineZ + 0.12]
    ], FACTORY_PALETTE.safetyAmber, 0.82))
  }

  prepareOpacity(group)
  return group
}

function createUtilityRoutingLayer(bounds: LayoutBounds, accentColor: THREE.Color) {
  const group = new THREE.Group()
  const minX = Math.max(bounds.minX + 0.8, GENERATED_CELL_BOUNDS.minX - 1.45)
  const maxX = Math.min(bounds.maxX - 0.8, GENERATED_CELL_BOUNDS.maxX + 1.45)
  const frontZ = Math.max(bounds.minZ + 0.65, GENERATED_CELL_BOUNDS.minZ - 0.72)
  const rearZ = Math.min(bounds.maxZ - 0.55, GENERATED_CELL_BOUNDS.maxZ + 0.78)
  const midX = (minX + maxX) / 2
  const midZ = (frontZ + rearZ) / 2
  const routeY = 0.86
  const powerColor = accentColor.clone().multiplyScalar(0.74)

  const routes: {
    points: readonly (readonly [number, number, number])[]
    color: THREE.ColorRepresentation
    radius: number
    opacity: number
    drops: readonly number[]
  }[] = [
    {
      points: [
        [minX, routeY, frontZ],
        [midX - 0.35, routeY, frontZ],
        [midX - 0.35, routeY, midZ],
        [maxX, routeY, midZ]
      ],
      color: powerColor,
      radius: 0.022,
      opacity: 1,
      drops: [1, 3]
    },
    {
      points: [
        [minX + 0.22, routeY + 0.16, rearZ],
        [midX + 0.35, routeY + 0.16, rearZ],
        [midX + 0.35, routeY + 0.16, frontZ + 0.42],
        [maxX - 0.16, routeY + 0.16, frontZ + 0.42]
      ],
      color: FACTORY_PALETTE.utilityBlue,
      radius: 0.018,
      opacity: 1,
      drops: [0, 2]
    },
    {
      points: [
        [minX + 0.55, routeY - 0.14, midZ - 0.34],
        [midX, routeY - 0.14, midZ - 0.34],
        [midX, routeY - 0.14, rearZ - 0.12],
        [maxX - 0.5, routeY - 0.14, rearZ - 0.12]
      ],
      color: FACTORY_PALETTE.utilityTeal,
      radius: 0.019,
      opacity: 1,
      drops: [1, 3]
    }
  ]

  routes.forEach((route) => {
    group.add(createTubeRoute(route.points, route.radius, route.color, route.opacity))
    route.points.forEach((point, index) => {
      if (index > 0 && index < route.points.length - 1) {
        group.add(createConnectionNode(point, route.color, route.opacity))
      }

      if (route.drops.includes(index)) {
        group.add(createTubeRoute([point, [point[0], 0.16, point[2]]], route.radius * 0.72, route.color, route.opacity))
        group.add(createConnectionNode([point[0], 0.16, point[2]], route.color, route.opacity))
      }
    })
  })

  group.add(createRectangleLine(midX, midZ, maxX - minX + 0.35, rearZ - frontZ + 0.35, FACTORY_PALETTE.floorLine, 0.18, FLOOR_ZONE_Y + 0.018))

  prepareOpacity(group)
  return group
}

function createPrimaryMachineCellStructure(accentColor: THREE.Color) {
  const group = new THREE.Group()
  const frameMaterial = createSolidCellMaterial(0x5f6f7f)
  const darkMaterial = createSolidCellMaterial(0x2f3944)
  const deckMaterial = createSolidCellMaterial(0x465564)
  const accentMaterial = createSolidCellMaterial(accentColor.clone().multiplyScalar(0.68))

  addCellBox(group, [0.92, 0.3, -0.48], [1.08, 0.08, 0.72], deckMaterial)
  addCellBox(group, [0.92, 0.4, -0.84], [1.08, 0.08, 0.08], frameMaterial)
  addCellBox(group, [0.92, 0.4, -0.12], [1.08, 0.08, 0.08], frameMaterial)
  addCellBox(group, [0.38, 0.4, -0.48], [0.08, 0.08, 0.72], frameMaterial)
  addCellBox(group, [1.46, 0.4, -0.48], [0.08, 0.08, 0.72], frameMaterial)

  ;[
    [0.38, 0.86, -0.84],
    [1.46, 0.86, -0.84],
    [0.38, 0.86, -0.12],
    [1.46, 0.86, -0.12]
  ].forEach((position) => {
    addCellBox(group, position as [number, number, number], [0.08, 0.92, 0.08], frameMaterial)
  })

  addCellBox(group, [0.92, 1.32, -0.84], [1.12, 0.08, 0.08], frameMaterial)
  addCellBox(group, [0.92, 1.32, -0.12], [1.12, 0.08, 0.08], frameMaterial)
  addCellBox(group, [0.38, 1.32, -0.48], [0.08, 0.08, 0.72], frameMaterial)
  addCellBox(group, [1.46, 1.32, -0.48], [0.08, 0.08, 0.72], frameMaterial)

  addCellBox(group, [0.78, 0.73, -0.48], [0.42, 0.18, 0.42], darkMaterial)
  addCellBox(group, [1.15, 0.88, -0.45], [0.24, 0.48, 0.3], deckMaterial)
  addCellBox(group, [1.32, 1.04, -0.5], [0.16, 0.76, 0.2], frameMaterial)
  addCellBox(group, [0.58, 0.98, -0.5], [0.1, 0.52, 0.16], frameMaterial)
  addCellBox(group, [0.94, 1.13, -0.5], [0.62, 0.08, 0.12], accentMaterial)
  addCellBox(group, [0.9, 0.58, -0.84], [0.4, 0.08, 0.12], accentMaterial)

  group.add(createRectangleLine(0.92, -0.48, 1.2, 0.84, accentColor, 0.68, FLOOR_ZONE_Y + 0.022, 0.68))
  prepareOpacity(group)
  return group
}

function createSolidCellMaterial(color: THREE.ColorRepresentation) {
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.16,
    roughness: 0.48,
    transparent: false,
    opacity: 1,
    depthWrite: true
  })
  material.userData.baseOpacity = 1
  material.userData.contextOpacity = 0.9
  material.userData.finalOpacity = 1
  return material
}

function addCellBox(
  group: THREE.Group,
  position: readonly [number, number, number],
  size: readonly [number, number, number],
  material: THREE.Material
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material)
  mesh.position.set(position[0], position[1], position[2])
  mesh.frustumCulled = false
  group.add(mesh)
}

function createReferenceDimensionLayer(bounds: LayoutBounds, accentColor: THREE.Color) {
  const group = new THREE.Group()
  const y = 0.08
  const offset = 0.34
  group.add(createPolyline([
    [bounds.minX, y, bounds.maxZ + offset],
    [bounds.maxX, y, bounds.maxZ + offset]
  ], FACTORY_PALETTE.reference, 0.28, 0.18))
  group.add(createPolyline([
    [bounds.maxX + offset, y, bounds.minZ],
    [bounds.maxX + offset, y, bounds.maxZ]
  ], FACTORY_PALETTE.reference, 0.28, 0.18))
  group.add(createPolyline([
    [bounds.minX - offset, y, bounds.minZ],
    [bounds.minX - offset, bounds.maxY, bounds.minZ]
  ], FACTORY_PALETTE.floorLine, 0.24))
  prepareOpacity(group)
  return group
}

function createRectangleLine(
  x: number,
  z: number,
  width: number,
  depth: number,
  color: THREE.ColorRepresentation,
  opacity: number,
  y: number,
  finalOpacity = opacity
) {
  const vertices: number[] = []
  addRectangleVertices(vertices, x, z, width, depth, y)
  return createLineSegments(vertices, color, opacity, finalOpacity)
}

function addRectangleVertices(vertices: number[], x: number, z: number, width: number, depth: number, y: number) {
  const minX = x - width / 2
  const maxX = x + width / 2
  const minZ = z - depth / 2
  const maxZ = z + depth / 2
  vertices.push(
    minX, y, minZ, maxX, y, minZ,
    maxX, y, minZ, maxX, y, maxZ,
    maxX, y, maxZ, minX, y, maxZ,
    minX, y, maxZ, minX, y, minZ
  )
}

function createLineSegments(
  vertices: number[],
  color: THREE.ColorRepresentation,
  opacity: number,
  finalOpacity = opacity
) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  })
  material.userData.baseOpacity = opacity
  material.userData.finalOpacity = finalOpacity
  return new THREE.LineSegments(geometry, material)
}

function createTubeRoute(
  points: readonly (readonly [number, number, number])[],
  radius: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  if (points.length < 2) return new THREE.Group()

  const path = new THREE.CurvePath<THREE.Vector3>()
  for (let index = 0; index < points.length - 1; index += 1) {
    path.add(new THREE.LineCurve3(
      new THREE.Vector3(...points[index]),
      new THREE.Vector3(...points[index + 1])
    ))
  }

  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.16,
    roughness: 0.42,
    transparent: opacity < 0.995,
    opacity,
    depthWrite: opacity >= 0.995
  })
  material.userData.baseOpacity = opacity
  material.userData.finalOpacity = Math.min(1, opacity + 0.12)

  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(path, Math.max(16, points.length * 8), radius, 8, false),
    material
  )
  tube.frustumCulled = false
  return tube
}

function createConnectionNode(
  point: readonly [number, number, number],
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.18,
    roughness: 0.36,
    transparent: opacity < 0.995,
    opacity,
    depthWrite: opacity >= 0.995
  })
  material.userData.baseOpacity = opacity
  material.userData.finalOpacity = Math.min(1, opacity + 0.1)

  const node = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 8), material)
  node.position.set(point[0], point[1], point[2])
  node.frustumCulled = false
  return node
}

function createFallbackLine(accentColor: THREE.Color) {
  const group = new THREE.Group()
  const material = createKindMaterial(0)

  ;[-4.4, -2.6, -0.8, 1.2, 3.25].forEach((x, index) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65 + index * 0.08, 1.05), material.clone())
    body.position.set(x, 0.36 + index * 0.04, index % 2 === 0 ? -0.6 : 0.75)
    group.add(body)
  })

  group.add(createPolyline([[-5.2, 0.65, 1.8], [-1.5, 0.65, 1.8], [-1.5, 0.65, -1.3], [4.5, 0.65, -1.3]], accentColor, 0.66))
  prepareOpacity(group)
  return group
}

function addRevealBatch(
  batches: RevealBatch[],
  parent: THREE.Group,
  group: THREE.Object3D,
  stage: number,
  lift: number,
  maxOpacity: number,
  hideAfterStage?: number,
  revealHalfSpan?: number,
  minFocusAmount?: number
) {
  prepareOpacity(group)
  parent.add(group)
  batches.push({
    group,
    stage,
    basePosition: group.position.clone(),
    lift,
    maxOpacity,
    hideAfterStage,
    revealHalfSpan,
    minFocusAmount
  })
}

function applyCameraFrame(
  progress: number,
  camera: THREE.PerspectiveCamera,
  root: THREE.Group,
  position: THREE.Vector3,
  target: THREE.Vector3
) {
  const lowerIndex = Math.min(Math.floor(progress), CAMERA_FRAMES.length - 1)
  const upperIndex = Math.min(lowerIndex + 1, CAMERA_FRAMES.length - 1)
  const amount = smoothstep(progress - lowerIndex)
  const lower = CAMERA_FRAMES[lowerIndex]
  const upper = CAMERA_FRAMES[upperIndex]

  position.set(
    THREE.MathUtils.lerp(lower.position[0], upper.position[0], amount),
    THREE.MathUtils.lerp(lower.position[1], upper.position[1], amount),
    THREE.MathUtils.lerp(lower.position[2], upper.position[2], amount)
  )
  target.set(
    THREE.MathUtils.lerp(lower.target[0], upper.target[0], amount),
    THREE.MathUtils.lerp(lower.target[1], upper.target[1], amount),
    THREE.MathUtils.lerp(lower.target[2], upper.target[2], amount)
  )

  camera.position.copy(position)

  const nextFov = THREE.MathUtils.lerp(lower.fov, upper.fov, amount)
  if (Math.abs(camera.fov - nextFov) > 0.01) {
    camera.fov = nextFov
    camera.updateProjectionMatrix()
  }

  camera.lookAt(target)
  root.rotation.y = THREE.MathUtils.lerp(lower.rootRotationY, upper.rootRotationY, amount)

  const generatedCellCloseupAmount =
    smoothstep(normalize(progress, 1.82, 2.04)) * (1 - smoothstep(normalize(progress, 2.82, 3.08)))

  if (generatedCellCloseupAmount > 0.001) {
    position.set(
      THREE.MathUtils.lerp(position.x, GENERATED_CELL_CLOSEUP_FRAME.position[0], generatedCellCloseupAmount),
      THREE.MathUtils.lerp(position.y, GENERATED_CELL_CLOSEUP_FRAME.position[1], generatedCellCloseupAmount),
      THREE.MathUtils.lerp(position.z, GENERATED_CELL_CLOSEUP_FRAME.position[2], generatedCellCloseupAmount)
    )
    target.set(
      THREE.MathUtils.lerp(target.x, GENERATED_CELL_CLOSEUP_FRAME.target[0], generatedCellCloseupAmount),
      THREE.MathUtils.lerp(target.y, GENERATED_CELL_CLOSEUP_FRAME.target[1], generatedCellCloseupAmount),
      THREE.MathUtils.lerp(target.z, GENERATED_CELL_CLOSEUP_FRAME.target[2], generatedCellCloseupAmount)
    )
    camera.position.copy(position)
    camera.lookAt(target)

    const closeupFov = THREE.MathUtils.lerp(camera.fov, GENERATED_CELL_CLOSEUP_FRAME.fov, generatedCellCloseupAmount)
    if (Math.abs(camera.fov - closeupFov) > 0.01) {
      camera.fov = closeupFov
      camera.updateProjectionMatrix()
    }

    root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, GENERATED_CELL_CLOSEUP_FRAME.rootRotationY, generatedCellCloseupAmount)
  }
}

function createPolyline(
  points: readonly (readonly [number, number, number])[],
  color: THREE.ColorRepresentation,
  opacity: number,
  finalOpacity = opacity
) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  })
  material.userData.baseOpacity = opacity
  material.userData.finalOpacity = finalOpacity
  return new THREE.Line(geometry, material)
}

function prepareOpacity(object: THREE.Object3D) {
  const opacityEntries: MaterialOpacityEntry[] = []

  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.InstancedMesh || child instanceof THREE.Line || child instanceof THREE.LineSegments) {
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      materials.forEach((material) => {
        const baseOpacity = typeof material.userData.baseOpacity === "number" ? material.userData.baseOpacity : material.opacity
        const finalOpacity = typeof material.userData.finalOpacity === "number" ? material.userData.finalOpacity : baseOpacity
        const contextOpacity =
          typeof material.userData.contextOpacity === "number"
            ? material.userData.contextOpacity
            : Math.min(baseOpacity, 0.08)
        const colorMaterial = material as THREE.Material & {
          color?: THREE.Color
          emissive?: THREE.Color
          emissiveIntensity?: number
        }
        material.userData.baseOpacity = baseOpacity
        material.userData.contextOpacity = contextOpacity
        material.userData.finalOpacity = finalOpacity
        material.transparent = true
        material.depthWrite = baseOpacity >= 0.995
        opacityEntries.push({
          material,
          baseOpacity,
          finalOpacity,
          contextOpacity,
          baseColor: colorMaterial.color?.clone(),
          baseEmissive: colorMaterial.emissive?.clone(),
          baseEmissiveIntensity: colorMaterial.emissiveIntensity
        })
      })
    }
  })

  object.userData.opacityEntries = opacityEntries
}

function setOpacity(object: THREE.Object3D, opacity: number, focusAmount = 0, finalAmount = 0) {
  const boundedOpacity = THREE.MathUtils.clamp(opacity, 0, 1)
  const boundedFocusAmount = THREE.MathUtils.clamp(focusAmount, 0, 1)
  const boundedFinalAmount = THREE.MathUtils.clamp(finalAmount, 0, 1)
  object.visible = boundedOpacity > 0.01

  const previousOpacity = typeof object.userData.lastOpacity === "number" ? object.userData.lastOpacity : -1
  const previousFocusAmount = typeof object.userData.lastOpacityFocusAmount === "number" ? object.userData.lastOpacityFocusAmount : -1
  const previousFinalAmount = typeof object.userData.lastOpacityFinalAmount === "number" ? object.userData.lastOpacityFinalAmount : -1
  if (
    Math.abs(previousOpacity - boundedOpacity) < 0.004 &&
    Math.abs(previousFocusAmount - boundedFocusAmount) < 0.01 &&
    Math.abs(previousFinalAmount - boundedFinalAmount) < 0.01
  ) {
    return
  }
  object.userData.lastOpacity = boundedOpacity
  object.userData.lastOpacityFocusAmount = boundedFocusAmount
  object.userData.lastOpacityFinalAmount = boundedFinalAmount

  const entries = object.userData.opacityEntries as MaterialOpacityEntry[] | undefined
  entries?.forEach(({ material, baseOpacity, finalOpacity, contextOpacity, baseColor, baseEmissive, baseEmissiveIntensity }) => {
    const focusedOpacity = THREE.MathUtils.lerp(contextOpacity, baseOpacity, boundedFocusAmount)
    const nextBaseOpacity = THREE.MathUtils.lerp(focusedOpacity, finalOpacity, boundedFinalAmount)
    const nextOpacity = nextBaseOpacity * boundedOpacity
    const shouldBeTransparent = nextOpacity < 0.995
    const shouldDepthWrite = nextOpacity >= 0.995

    if (Math.abs(material.opacity - nextOpacity) >= 0.004) {
      material.opacity = nextOpacity
    }

    if (material.transparent !== shouldBeTransparent) {
      material.transparent = shouldBeTransparent
      material.needsUpdate = true
    }

    const colorMaterial = material as THREE.Material & {
      color?: THREE.Color
      emissive?: THREE.Color
      emissiveIntensity?: number
    }
    const resolvedFocusAmount = Math.max(boundedFocusAmount, boundedFinalAmount)

    if (baseColor && colorMaterial.color) {
      colorMaterial.color.copy(GHOST_COLOR).lerp(baseColor, resolvedFocusAmount)
    }

    if (baseEmissive && colorMaterial.emissive) {
      colorMaterial.emissive.copy(baseEmissive).multiplyScalar(resolvedFocusAmount)
    }

    if (typeof baseEmissiveIntensity === "number" && typeof colorMaterial.emissiveIntensity === "number") {
      const nextEmissiveIntensity = baseEmissiveIntensity * resolvedFocusAmount
      if (Math.abs(colorMaterial.emissiveIntensity - nextEmissiveIntensity) >= 0.004) {
        colorMaterial.emissiveIntensity = nextEmissiveIntensity
      }
    }

    if (material.depthWrite !== shouldDepthWrite) {
      material.depthWrite = shouldDepthWrite
    }
  })
}

function normalize(value: number, start: number, end: number) {
  if (start === end) return value >= end ? 1 : 0
  return THREE.MathUtils.clamp((value - start) / (end - start), 0, 1)
}

function smoothstep(value: number) {
  const x = THREE.MathUtils.clamp(value, 0, 1)
  return x * x * (3 - 2 * x)
}
