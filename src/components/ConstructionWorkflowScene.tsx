import { memo, useEffect, useRef, type MutableRefObject } from "react"
import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"

interface ConstructionWorkflowSceneProps {
  progressRef: MutableRefObject<number>
  accent: string
}

interface RevealItem {
  object: THREE.Object3D
  start: number
  end: number
  basePosition: THREE.Vector3
  baseScale: THREE.Vector3
  fromOffset: THREE.Vector3
  grow?: "uniform" | "y"
  maxOpacity?: number
}

interface CameraFrame {
  position: readonly [number, number, number]
  target: readonly [number, number, number]
  rootRotationY: number
  fov: number
}

const BUILDING_WIDTH = 4.6
const BUILDING_DEPTH = 2.85
const FLOOR_HEIGHT = 0.56
const FLOOR_COUNT = 7
const FINAL_STAGE = 5
const VISUAL_PROGRESS_LEAD = 0.24
const OPAQUE_OPACITY_THRESHOLD = 0.72
const CONSTRUCTION_SERVICE_COLORS = {
  cold: 0x6f96a8,
  hot: 0x9a6b43,
  electrical: 0x557565,
  fire: 0x8f3a34,
  riskHigh: 0x8f3a34,
  riskMedium: 0x9c6a28,
  riskLow: 0xb5a05a
} as const
const CAMERA_FRAMES: readonly CameraFrame[] = [
  {
    position: [9.45, 6.25, 11.45],
    target: [-0.72, 1.02, 0.35],
    rootRotationY: -0.44,
    fov: 42
  },
  {
    position: [7.35, 4.65, 7.35],
    target: [-0.1, 1.82, -0.48],
    rootRotationY: -0.34,
    fov: 36
  },
  {
    position: [6.95, 4.8, 8.1],
    target: [0.32, 2.0, 0.02],
    rootRotationY: -0.28,
    fov: 34
  },
  {
    position: [6.2, 3.9, 6.7],
    target: [0, 1.9, -1.42],
    rootRotationY: -0.26,
    fov: 33
  },
  {
    position: [6, 3.8, 6.2],
    target: [1.55, 2.05, -0.3],
    rootRotationY: -0.08,
    fov: 33
  },
  {
    position: [6.8, 4.1, 7],
    target: [1.95, 2.05, -0.35],
    rootRotationY: -0.12,
    fov: 35
  }
]
const roundedBoxGeometryCache = new Map<string, RoundedBoxGeometry>()

export const ConstructionWorkflowScene = memo(function ConstructionWorkflowScene({
  progressRef,
  accent
}: ConstructionWorkflowSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100)
    camera.position.set(7.25, 4.95, 8.75)

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35))
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.shadowMap.enabled = false
    container.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xdbeafe, 1.08))
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x101827, 0.62))

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.28)
    keyLight.position.set(4.8, 8.2, 7.2)
    scene.add(keyLight)

    const accentColor = new THREE.Color(accent)
    const root = new THREE.Group()
    root.position.set(1.05, 0.34, 0)
    root.rotation.x = -0.06
    root.scale.setScalar(0.82)
    scene.add(root)

    const revealItems: RevealItem[] = []
    const projectGroup = new THREE.Group()
    const gapsGroup = new THREE.Group()
    const buildRulesGroup = new THREE.Group()
    const servicesGroup = new THREE.Group()
    const exportGroup = new THREE.Group()

    root.add(createGround(accentColor))
    root.add(projectGroup)
    root.add(gapsGroup)
    root.add(createBuilding(revealItems, accentColor))
    root.add(buildRulesGroup)
    root.add(servicesGroup)
    root.add(exportGroup)

    buildProjectLayer(projectGroup, accentColor)
    buildGapLayer(gapsGroup, accentColor)
    buildBuildRulesLayer(buildRulesGroup, accentColor)
    buildServicesLayer(servicesGroup, accentColor)
    buildExportLayer(exportGroup, accentColor)

    enablePhysicalPresentation(root)

    prepareOpacity(projectGroup)
    prepareOpacity(gapsGroup)
    prepareOpacity(buildRulesGroup)
    prepareOpacity(servicesGroup)
    prepareOpacity(exportGroup)

    let animationId = 0
    let isVisible = true
    let lastRenderedProgress = Number.NaN
    const cameraPosition = new THREE.Vector3()
    const cameraTarget = new THREE.Vector3()

    const renderFrame = () => {
      const stageProgress = THREE.MathUtils.clamp(progressRef.current + VISUAL_PROGRESS_LEAD, 0, FINAL_STAGE)
      if (Math.abs(stageProgress - lastRenderedProgress) < 0.008) return

      lastRenderedProgress = stageProgress
      applyCameraFrame(stageProgress, camera, root, cameraPosition, cameraTarget)

      revealItems.forEach((item) => {
        const amount = smoothstep(normalize(stageProgress, item.start, item.end))
        const previousAmount = typeof item.object.userData.lastRevealAmount === "number" ? item.object.userData.lastRevealAmount : -1
        if (Math.abs(previousAmount - amount) < 0.004) return

        item.object.userData.lastRevealAmount = amount
        item.object.visible = amount > 0.015
        item.object.position.copy(item.basePosition).addScaledVector(item.fromOffset, 1 - amount)

        if (item.grow === "uniform") {
          item.object.scale.copy(item.baseScale).multiplyScalar(Math.max(0.001, amount))
        } else if (item.grow === "y") {
          item.object.scale.set(item.baseScale.x, item.baseScale.y * Math.max(0.001, amount), item.baseScale.z)
        } else {
          item.object.scale.copy(item.baseScale)
        }

        setOpacity(item.object, amount * (item.maxOpacity ?? 1))
      })

      setOpacity(projectGroup, Math.max(0.16, 1 - smoothstep(normalize(stageProgress, 1.25, 2.45))))
      setOpacity(gapsGroup, smoothstep(normalize(stageProgress, 0.65, 1.25)) * (1 - smoothstep(normalize(stageProgress, 2.35, 3.1))))
      setOpacity(buildRulesGroup, smoothstep(normalize(stageProgress, 2.35, 3)) * (1 - smoothstep(normalize(stageProgress, 4.3, 4.85))))
      setOpacity(servicesGroup, smoothstep(normalize(stageProgress, 3.4, 4)) * (1 - smoothstep(normalize(stageProgress, 5.1, 5.35))))
      setOpacity(exportGroup, smoothstep(normalize(stageProgress, 4.4, 5)))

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

      root.position.x = aspect > 1.9 ? 1.2 : 1.05
      root.position.y = aspect > 1.9 ? 0.68 : 0.34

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
      window.removeEventListener("resize", handleResize)
      visibilityObserver?.disconnect()
      stopAnimation()

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }

      const disposedGeometries = new Set<THREE.BufferGeometry>()
      const disposedMaterials = new Set<THREE.Material>()

      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Line) {
          if (object.geometry && !disposedGeometries.has(object.geometry)) {
            object.geometry.dispose()
            disposedGeometries.add(object.geometry)
          }

          disposeMaterial(object.material, disposedMaterials)
        }
      })

      roundedBoxGeometryCache.clear()
      renderer.dispose()
    }
  }, [accent, progressRef])

  return <div ref={containerRef} className="absolute inset-0" aria-hidden="true" />
})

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
}

function createStudioEnvironmentMap() {
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 512

  const context = canvas.getContext("2d")
  if (!context) {
    const fallback = new THREE.Texture()
    fallback.needsUpdate = true
    return fallback
  }

  const gradient = context.createLinearGradient(0, 0, 0, canvas.height)
  gradient.addColorStop(0, "#dbeafe")
  gradient.addColorStop(0.22, "#7f9db7")
  gradient.addColorStop(0.5, "#1f2937")
  gradient.addColorStop(0.72, "#0b1220")
  gradient.addColorStop(1, "#020617")
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)

  const lightBars = [
    { x: 130, y: 58, w: 170, h: 24, alpha: 0.46 },
    { x: 560, y: 90, w: 260, h: 34, alpha: 0.38 },
    { x: 820, y: 180, w: 90, h: 220, alpha: 0.2 }
  ]

  lightBars.forEach(({ x, y, w, h, alpha }) => {
    const barGradient = context.createLinearGradient(x, y, x + w, y + h)
    barGradient.addColorStop(0, `rgba(255,255,255,0)`)
    barGradient.addColorStop(0.5, `rgba(255,255,255,${alpha})`)
    barGradient.addColorStop(1, `rgba(255,255,255,0)`)
    context.fillStyle = barGradient
    context.fillRect(x, y, w, h)
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function enablePhysicalPresentation(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return

    object.castShadow = false
    object.receiveShadow = false
  })
}

function createContactShadow() {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512

  const context = canvas.getContext("2d")
  if (!context) return new THREE.Group()

  const gradient = context.createRadialGradient(256, 256, 18, 256, 256, 236)
  gradient.addColorStop(0, "rgba(0,0,0,0.46)")
  gradient.addColorStop(0.42, "rgba(0,0,0,0.22)")
  gradient.addColorStop(1, "rgba(0,0,0,0)")
  context.fillStyle = gradient
  context.fillRect(0, 0, 512, 512)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.52,
    depthWrite: false
  })
  material.userData.baseOpacity = material.opacity

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.4), material)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0.15, -0.032, 0.08)
  return shadow
}

function createGround(accentColor: THREE.Color) {
  const group = new THREE.Group()

  const groundMaterial = new THREE.MeshBasicMaterial({
    color: 0x101418,
    transparent: true,
    opacity: 0.72
  })
  groundMaterial.userData.baseOpacity = groundMaterial.opacity

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 7.2), groundMaterial)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.045
  group.add(ground)

  group.add(createContactShadow())

  const grid = new THREE.GridHelper(9.6, 24, 0x334155, 0x1f2937)
  grid.position.y = -0.035
  group.add(grid)

  const siteLine = createPolyline(
    [
      [-2.9, 0.01, -2.1],
      [3.1, 0.01, -2.1],
      [3.1, 0.01, 2.1],
      [-2.9, 0.01, 2.1],
      [-2.9, 0.01, -2.1]
    ],
    accentColor,
    0.9
  )
  group.add(siteLine)

  return group
}

function buildProjectLayer(group: THREE.Group, accentColor: THREE.Color) {
  group.add(createPolyline([[-2.3, 0.04, -1.42], [2.3, 0.04, -1.42], [2.3, 0.04, 1.42], [-2.3, 0.04, 1.42], [-2.3, 0.04, -1.42]], 0xe5e7eb, 0.6))
  group.add(createPolyline([[-2.3, 0.05, -1.42], [2.3, 0.05, 1.42]], accentColor, 0.55))
  group.add(createPolyline([[-2.3, 0.05, 1.42], [2.3, 0.05, -1.42]], accentColor, 0.35))
  group.add(createPolyline([[-2.55, 0.06, -1.74], [2.55, 0.06, -1.74]], 0xffffff, 0.42))
  group.add(createPolyline([[-2.64, 0.06, -1.6], [-2.64, 0.06, 1.6]], 0xffffff, 0.3))
}

function buildGapLayer(group: THREE.Group, accentColor: THREE.Color) {
  const gapColors = [
    CONSTRUCTION_SERVICE_COLORS.riskHigh,
    CONSTRUCTION_SERVICE_COLORS.riskMedium,
    CONSTRUCTION_SERVICE_COLORS.riskLow
  ]
  const gapMarkers = [
    [-1.95, 0.72, -1.52],
    [1.72, 1.2, -1.52],
    [0.32, 2.04, -1.52]
  ]

  gapMarkers.forEach(([x, y, z], index) => {
    const material = new THREE.MeshBasicMaterial({
      color: gapColors[index],
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    })
    material.userData.baseOpacity = material.opacity

    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.22 - index * 0.025, 24, 14), material)
    marker.position.set(x, y, z)
    marker.userData.pulse = true
    marker.userData.offset = index * 0.85
    group.add(marker)
  })
}

function createBuilding(revealItems: RevealItem[], accentColor: THREE.Color) {
  const group = new THREE.Group()
  const concrete = createStandardMaterial(0xd7dce2, 0.94, 0.18, 0.62)
  const darkConcrete = createStandardMaterial(0x9299a3, 0.88, 0.12, 0.68)
  const glass = createGlassMaterial()
  const facade = createStandardMaterial(0xf1f5f9, 0.92, 0.08, 0.58)
  const steel = createStandardMaterial(0xa7b0ba, 0.86, 0.34, 0.38)
  const darkSteel = createStandardMaterial(0x4b5563, 0.82, 0.42, 0.32)
  const accentMaterial = createStandardMaterial(accentColor, 0.8, 0.16, 0.4)

  const base = new THREE.Mesh(createRoundedBoxGeometry(BUILDING_WIDTH + 0.35, 0.18, BUILDING_DEPTH + 0.35), darkConcrete.clone())
  base.position.set(0, 0.02, 0)
  addReveal(group, revealItems, base, 1.65, 2.05, new THREE.Vector3(0, -0.28, 0), "uniform")

  const columnHeight = FLOOR_HEIGHT * FLOOR_COUNT + 0.34
  const columnCenterY = 0.16 + columnHeight / 2
  const columnGeometry = createRoundedBoxGeometry(0.12, columnHeight, 0.12)
  const columnPositions = [
    [-2.08, columnCenterY, -1.24],
    [2.08, columnCenterY, -1.24],
    [-2.08, columnCenterY, 1.24],
    [2.08, columnCenterY, 1.24],
    [0, columnCenterY, -1.24],
    [0, columnCenterY, 1.24]
  ] as const

  addFoundationConnections(group, revealItems, columnPositions, steel, darkSteel, accentColor)

  columnPositions.forEach(([x, y, z], index) => {
    const column = new THREE.Mesh(columnGeometry, concrete.clone())
    column.position.set(x, y, z)
    addReveal(group, revealItems, column, 1.88 + index * 0.035, 2.55 + index * 0.035, new THREE.Vector3(0, -1.4, 0), "y")
  })

  for (let floor = 0; floor < FLOOR_COUNT; floor += 1) {
    const y = floor * FLOOR_HEIGHT + 0.2
    const slab = new THREE.Mesh(createRoundedBoxGeometry(BUILDING_WIDTH, 0.08, BUILDING_DEPTH), concrete.clone())
    slab.position.set(0, y, 0)
    slab.add(createLocalEdges(slab.geometry, 0x0f172a, 0.22))
    addReveal(group, revealItems, slab, 2 + floor * 0.12, 2.72 + floor * 0.12, new THREE.Vector3(-0.45, -0.2, 0), "uniform")

    if (floor > 0) {
      const core = new THREE.Mesh(createRoundedBoxGeometry(0.44, FLOOR_HEIGHT * 0.8, 0.52), darkConcrete.clone())
      core.position.set(-1.55, y - FLOOR_HEIGHT * 0.42, 0.86)
      addReveal(group, revealItems, core, 2.18 + floor * 0.1, 2.86 + floor * 0.1, new THREE.Vector3(0, -0.35, 0), "y")
    }

    if (floor < FLOOR_COUNT - 1) {
      addFacadeRow(group, revealItems, y + FLOOR_HEIGHT * 0.29, floor, facade, glass, accentMaterial, accentColor)
      addSideFacadeRow(group, revealItems, y + FLOOR_HEIGHT * 0.29, floor, facade, glass, darkSteel, accentColor)
    }

    addPerimeterFrame(group, revealItems, y + 0.08, floor, steel, darkSteel)
  }

  const roof = new THREE.Mesh(createRoundedBoxGeometry(BUILDING_WIDTH + 0.2, 0.1, BUILDING_DEPTH + 0.16), concrete.clone())
  roof.position.set(0, FLOOR_COUNT * FLOOR_HEIGHT + 0.2, 0)
  roof.add(createLocalEdges(roof.geometry, 0x0f172a, 0.3))
  addReveal(group, revealItems, roof, 3.12, 3.55, new THREE.Vector3(0.32, -0.18, 0), "uniform")
  addRoofTieFrame(group, revealItems, FLOOR_COUNT * FLOOR_HEIGHT + 0.1, steel, darkSteel, concrete)

  return group
}

function addFoundationConnections(
  group: THREE.Group,
  revealItems: RevealItem[],
  columnPositions: readonly (readonly [number, number, number])[],
  plateMaterial: THREE.MeshStandardMaterial,
  boltMaterial: THREE.MeshStandardMaterial,
  accentColor: THREE.Color
) {
  columnPositions.forEach(([x, , z], columnIndex) => {
    const revealStart = 1.72 + columnIndex * 0.025
    const plate = new THREE.Mesh(createRoundedBoxGeometry(0.42, 0.035, 0.42), plateMaterial.clone())
    plate.position.set(x, 0.16, z)
    plate.add(createLocalEdges(plate.geometry, accentColor, 0.22))
    addReveal(group, revealItems, plate, revealStart, revealStart + 0.42, new THREE.Vector3(0, -0.16, 0), "uniform")

    const boltOffsets = [
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14]
    ] as const

    boltOffsets.forEach(([offsetX, offsetZ], boltIndex) => {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.105, 12), boltMaterial.clone())
      bolt.position.set(x + offsetX, 0.23, z + offsetZ)
      addReveal(group, revealItems, bolt, revealStart + boltIndex * 0.018, revealStart + 0.38, new THREE.Vector3(0, -0.08, 0), "y")
    })
  })
}

function addPerimeterFrame(
  group: THREE.Group,
  revealItems: RevealItem[],
  y: number,
  floor: number,
  steelMaterial: THREE.MeshStandardMaterial,
  darkSteelMaterial: THREE.MeshStandardMaterial
) {
  const revealStart = 2.08 + floor * 0.12
  const beamSpecs = [
    { position: [0, y, -1.24], size: [BUILDING_WIDTH + 0.18, 0.075, 0.075] },
    { position: [0, y, 1.24], size: [BUILDING_WIDTH + 0.18, 0.075, 0.075] },
    { position: [-2.08, y, 0], size: [0.075, 0.075, BUILDING_DEPTH] },
    { position: [2.08, y, 0], size: [0.075, 0.075, BUILDING_DEPTH] },
    { position: [0, y - 0.055, 0], size: [0.06, 0.045, BUILDING_DEPTH - 0.08] }
  ] as const

  beamSpecs.forEach(({ position, size }, index) => {
    const beam = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2]), steelMaterial.clone())
    beam.position.set(position[0], position[1], position[2])
    addReveal(group, revealItems, beam, revealStart + index * 0.035, revealStart + 0.68, new THREE.Vector3(-0.18, -0.12, 0), "uniform")
  })

  const joistZ = [-0.82, -0.41, 0, 0.41, 0.82]
  joistZ.forEach((z, index) => {
    const joist = new THREE.Mesh(createRoundedBoxGeometry(BUILDING_WIDTH - 0.36, 0.035, 0.035), darkSteelMaterial.clone())
    joist.position.set(0, y - 0.085, z)
    addReveal(group, revealItems, joist, revealStart + 0.08 + index * 0.025, revealStart + 0.64, new THREE.Vector3(0.18, -0.1, 0), "uniform", 0.72)
  })
}

function addRoofTieFrame(
  group: THREE.Group,
  revealItems: RevealItem[],
  y: number,
  steelMaterial: THREE.MeshStandardMaterial,
  darkSteelMaterial: THREE.MeshStandardMaterial,
  concreteMaterial: THREE.MeshStandardMaterial
) {
  const revealStart = 3.08
  const tieSpecs = [
    { position: [0, y, -1.24], size: [BUILDING_WIDTH + 0.32, 0.085, 0.09] },
    { position: [0, y, 1.24], size: [BUILDING_WIDTH + 0.32, 0.085, 0.09] },
    { position: [-2.08, y, 0], size: [0.09, 0.085, BUILDING_DEPTH + 0.18] },
    { position: [2.08, y, 0], size: [0.09, 0.085, BUILDING_DEPTH + 0.18] }
  ] as const

  tieSpecs.forEach(({ position, size }, index) => {
    const tie = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2]), steelMaterial.clone())
    tie.position.set(position[0], position[1], position[2])
    addReveal(group, revealItems, tie, revealStart + index * 0.035, revealStart + 0.52, new THREE.Vector3(0.22, -0.12, 0), "uniform", 0.88)
  })

  const parapetSpecs = [
    { position: [0, y + 0.22, -1.48], size: [BUILDING_WIDTH + 0.34, 0.24, 0.08] },
    { position: [0, y + 0.22, 1.48], size: [BUILDING_WIDTH + 0.34, 0.24, 0.08] },
    { position: [-2.36, y + 0.22, 0], size: [0.08, 0.24, BUILDING_DEPTH + 0.32] },
    { position: [2.36, y + 0.22, 0], size: [0.08, 0.24, BUILDING_DEPTH + 0.32] }
  ] as const

  parapetSpecs.forEach(({ position, size }, index) => {
    const parapet = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2]), concreteMaterial.clone())
    parapet.position.set(position[0], position[1], position[2])
    parapet.add(createLocalEdges(parapet.geometry, 0x0f172a, 0.18))
    addReveal(group, revealItems, parapet, revealStart + 0.16 + index * 0.035, revealStart + 0.68, new THREE.Vector3(0.12, -0.1, 0), "uniform", 0.8)
  })

  const capJoists = [-0.8, -0.4, 0, 0.4, 0.8]
  capJoists.forEach((z, index) => {
    const joist = new THREE.Mesh(createRoundedBoxGeometry(BUILDING_WIDTH - 0.34, 0.035, 0.04), darkSteelMaterial.clone())
    joist.position.set(0, y - 0.075, z)
    addReveal(group, revealItems, joist, revealStart + 0.06 + index * 0.025, revealStart + 0.55, new THREE.Vector3(0.15, -0.08, 0), "uniform", 0.72)
  })
}

function addFacadeRow(
  group: THREE.Group,
  revealItems: RevealItem[],
  y: number,
  floor: number,
  facadeMaterial: THREE.MeshStandardMaterial,
  glassMaterial: THREE.MeshStandardMaterial,
  accentMaterial: THREE.MeshStandardMaterial,
  accentColor: THREE.Color
) {
  const bayWidth = BUILDING_WIDTH / 4
  const mullionMaterial = createStandardMaterial(0x64707c, 0.72, 0.28, 0.36)

  for (let bay = 0; bay < 4; bay += 1) {
    const x = -BUILDING_WIDTH / 2 + bayWidth * bay + bayWidth / 2
    const panelMaterial = bay === 1 && floor > 2 ? accentMaterial.clone() : facadeMaterial.clone()
    const panel = new THREE.Mesh(createRoundedBoxGeometry(bayWidth * 0.82, FLOOR_HEIGHT * 0.72, 0.045), panelMaterial)
    panel.position.set(x, y, -BUILDING_DEPTH / 2 - 0.035)
    addReveal(group, revealItems, panel, 2.58 + floor * 0.08 + bay * 0.035, 3.18 + floor * 0.08 + bay * 0.035, new THREE.Vector3(0, -0.18, -0.45), "uniform")

    const window = new THREE.Mesh(createRoundedBoxGeometry(bayWidth * 0.54, FLOOR_HEIGHT * 0.36, 0.05), glassMaterial.clone())
    window.position.set(x, y + 0.02, -BUILDING_DEPTH / 2 - 0.064)
    window.add(createLocalEdges(window.geometry, accentColor, 0.14))
    addReveal(group, revealItems, window, 2.72 + floor * 0.08 + bay * 0.035, 3.3 + floor * 0.08 + bay * 0.035, new THREE.Vector3(0, -0.12, -0.5), "uniform")

    const mullionXOffsets = [-bayWidth * 0.34, bayWidth * 0.34]
    mullionXOffsets.forEach((offset, mullionIndex) => {
      const mullion = new THREE.Mesh(createRoundedBoxGeometry(0.032, FLOOR_HEIGHT * 0.78, 0.06), mullionMaterial.clone())
      mullion.position.set(x + offset, y, -BUILDING_DEPTH / 2 - 0.084)
      addReveal(group, revealItems, mullion, 2.78 + floor * 0.08 + bay * 0.035 + mullionIndex * 0.015, 3.35 + floor * 0.08, new THREE.Vector3(0, -0.1, -0.32), "y", 0.82)
    })

    const sill = new THREE.Mesh(createRoundedBoxGeometry(bayWidth * 0.72, 0.035, 0.07), mullionMaterial.clone())
    sill.position.set(x, y - FLOOR_HEIGHT * 0.22, -BUILDING_DEPTH / 2 - 0.088)
    addReveal(group, revealItems, sill, 2.84 + floor * 0.08 + bay * 0.035, 3.34 + floor * 0.08, new THREE.Vector3(0, -0.08, -0.22), "uniform", 0.78)
  }
}

function addSideFacadeRow(
  group: THREE.Group,
  revealItems: RevealItem[],
  y: number,
  floor: number,
  facadeMaterial: THREE.MeshStandardMaterial,
  _glassMaterial: THREE.MeshStandardMaterial,
  trimMaterial: THREE.MeshStandardMaterial,
  accentColor: THREE.Color
) {
  const bayDepth = BUILDING_DEPTH / 3
  const louverMaterial = createStandardMaterial(0x5b6774, 0.82, 0.36, 0.3)
  const hatchMaterial = createStandardMaterial(0xe7edf3, 0.94, 0.08, 0.5)
  const gasketMaterial = createStandardMaterial(0x1e293b, 0.6, 0.18, 0.48)

  for (let bay = 0; bay < 3; bay += 1) {
    const z = -BUILDING_DEPTH / 2 + bayDepth * bay + bayDepth / 2
    const panel = new THREE.Mesh(createRoundedBoxGeometry(0.045, FLOOR_HEIGHT * 0.72, bayDepth * 0.78), facadeMaterial.clone())
    panel.position.set(BUILDING_WIDTH / 2 + 0.04, y, z)
    addReveal(group, revealItems, panel, 2.68 + floor * 0.075 + bay * 0.035, 3.28 + floor * 0.08, new THREE.Vector3(0.42, -0.16, 0), "uniform", 0.86)

    if (bay === 0) {
      addMechanicalLouver(group, revealItems, BUILDING_WIDTH / 2 + 0.076, y + 0.02, z, bayDepth * 0.48, floor, accentColor, louverMaterial)
    } else {
      addServiceAccessHatch(group, revealItems, BUILDING_WIDTH / 2 + 0.076, y + 0.015, z, bayDepth * 0.48, floor, bay, hatchMaterial, gasketMaterial, accentColor)
    }

    const verticalTrim = new THREE.Mesh(createRoundedBoxGeometry(0.065, FLOOR_HEIGHT * 0.78, 0.035), trimMaterial.clone())
    verticalTrim.position.set(BUILDING_WIDTH / 2 + 0.082, y, z - bayDepth * 0.39)
    addReveal(group, revealItems, verticalTrim, 2.88 + floor * 0.075 + bay * 0.035, 3.36 + floor * 0.08, new THREE.Vector3(0.28, -0.08, 0), "y", 0.72)
  }
}

function addMechanicalLouver(
  group: THREE.Group,
  revealItems: RevealItem[],
  x: number,
  y: number,
  z: number,
  width: number,
  floor: number,
  accentColor: THREE.Color,
  louverMaterial: THREE.MeshStandardMaterial
) {
  const frameMaterial = createStandardMaterial(0xdbe3ea, 0.92, 0.18, 0.38)
  const frame = new THREE.Mesh(createRoundedBoxGeometry(0.058, FLOOR_HEIGHT * 0.38, width, 0.012, 2), frameMaterial)
  frame.position.set(x, y, z)
  frame.add(createLocalEdges(frame.geometry, accentColor, 0.14))
  addReveal(group, revealItems, frame, 2.82 + floor * 0.075, 3.34 + floor * 0.08, new THREE.Vector3(0.3, -0.1, 0), "uniform", 0.86)

  const hood = new THREE.Mesh(createRoundedBoxGeometry(0.09, 0.05, width * 0.96, 0.01, 2), frameMaterial.clone())
  hood.position.set(x + 0.028, y + FLOOR_HEIGHT * 0.24, z)
  hood.rotation.z = -0.16
  addReveal(group, revealItems, hood, 2.86 + floor * 0.075, 3.38 + floor * 0.08, new THREE.Vector3(0.22, -0.08, 0), "uniform", 0.82)

  for (let bladeIndex = -2; bladeIndex <= 2; bladeIndex += 1) {
    const blade = new THREE.Mesh(createRoundedBoxGeometry(0.066, 0.018, width * 0.78, 0.006, 2), louverMaterial.clone())
    blade.position.set(x + 0.02, y + bladeIndex * 0.042, z)
    blade.rotation.z = -0.24
    addReveal(group, revealItems, blade, 2.9 + floor * 0.075 + bladeIndex * 0.006, 3.4 + floor * 0.08, new THREE.Vector3(0.22, -0.08, 0), "uniform", 0.82)
  }

  addPanelFasteners(group, revealItems, x + 0.035, y, z, width * 0.86, FLOOR_HEIGHT * 0.32, floor, 0, louverMaterial)
}

function addServiceAccessHatch(
  group: THREE.Group,
  revealItems: RevealItem[],
  x: number,
  y: number,
  z: number,
  width: number,
  floor: number,
  bay: number,
  hatchMaterial: THREE.MeshStandardMaterial,
  gasketMaterial: THREE.MeshStandardMaterial,
  accentColor: THREE.Color
) {
  const hatch = new THREE.Mesh(createRoundedBoxGeometry(0.056, FLOOR_HEIGHT * 0.42, width, 0.014, 2), hatchMaterial.clone())
  hatch.position.set(x, y, z)
  hatch.add(createLocalEdges(hatch.geometry, accentColor, 0.12))
  addReveal(group, revealItems, hatch, 2.82 + floor * 0.075 + bay * 0.025, 3.34 + floor * 0.08, new THREE.Vector3(0.32, -0.1, 0), "uniform", 0.82)

  const gasketSpecs = [
    { yOffset: FLOOR_HEIGHT * 0.2, zOffset: 0, size: [0.068, 0.012, width * 0.9] },
    { yOffset: -FLOOR_HEIGHT * 0.2, zOffset: 0, size: [0.068, 0.012, width * 0.9] },
    { yOffset: 0, zOffset: -width * 0.45, size: [0.068, FLOOR_HEIGHT * 0.36, 0.012] },
    { yOffset: 0, zOffset: width * 0.45, size: [0.068, FLOOR_HEIGHT * 0.36, 0.012] }
  ] as const

  gasketSpecs.forEach(({ yOffset, zOffset, size }, index) => {
    const gasket = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2], 0.004, 1), gasketMaterial.clone())
    gasket.position.set(x + 0.032, y + yOffset, z + zOffset)
    addReveal(group, revealItems, gasket, 2.88 + floor * 0.075 + index * 0.008, 3.36 + floor * 0.08, new THREE.Vector3(0.2, -0.08, 0), "uniform", 0.78)
  })

  const hingePositions = [-width * 0.36, width * 0.36] as const
  hingePositions.forEach((offset, index) => {
    const hinge = new THREE.Mesh(createRoundedBoxGeometry(0.072, 0.11, 0.024, 0.006, 2), gasketMaterial.clone())
    hinge.position.set(x + 0.03, y, z + offset)
    addReveal(group, revealItems, hinge, 2.9 + floor * 0.075 + index * 0.014, 3.38 + floor * 0.08, new THREE.Vector3(0.22, -0.08, 0), "uniform", 0.78)
  })

  const handle = new THREE.Mesh(createRoundedBoxGeometry(0.074, 0.035, 0.1, 0.008, 2), gasketMaterial.clone())
  handle.position.set(x + 0.034, y - FLOOR_HEIGHT * 0.06, z)
  addReveal(group, revealItems, handle, 2.92 + floor * 0.075, 3.38 + floor * 0.08, new THREE.Vector3(0.2, -0.06, 0), "uniform", 0.8)

  addPanelFasteners(group, revealItems, x + 0.035, y, z, width * 0.86, FLOOR_HEIGHT * 0.36, floor, bay, gasketMaterial)
}

function addPanelFasteners(
  group: THREE.Group,
  revealItems: RevealItem[],
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  floor: number,
  bay: number,
  material: THREE.MeshStandardMaterial
) {
  const positions = [
    [height / 2, -width / 2],
    [height / 2, width / 2],
    [-height / 2, -width / 2],
    [-height / 2, width / 2]
  ] as const

  positions.forEach(([yOffset, zOffset], index) => {
    const fastener = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 8), material.clone())
    fastener.position.set(x + 0.01, y + yOffset, z + zOffset)
    fastener.rotation.z = Math.PI / 2
    addReveal(group, revealItems, fastener, 2.9 + floor * 0.075 + bay * 0.018 + index * 0.006, 3.38 + floor * 0.08, new THREE.Vector3(0.16, -0.06, 0), "uniform", 0.76)
  })
}

function buildBuildRulesLayer(group: THREE.Group, accentColor: THREE.Color) {
  const frameMaterial = createStandardMaterial(0xaab2bd, 0.72, 0.12, 0.5)
  const timberMaterial = createStandardMaterial(0xb08968, 0.78, 0.04, 0.62)
  const liningMaterial = new THREE.MeshBasicMaterial({
    color: 0xd7dde4,
    transparent: true,
    opacity: 0.1,
    depthWrite: false
  })
  liningMaterial.userData.baseOpacity = liningMaterial.opacity
  const membraneMaterial = new THREE.MeshBasicMaterial({
    color: CONSTRUCTION_SERVICE_COLORS.cold,
    transparent: true,
    opacity: 0.09,
    depthWrite: false
  })
  membraneMaterial.userData.baseOpacity = membraneMaterial.opacity
  const bracketMaterial = createStandardMaterial(accentColor, 0.78, 0.18, 0.42)
  const cutoutMaterial = new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.54,
    depthWrite: false
  })
  cutoutMaterial.userData.baseOpacity = cutoutMaterial.opacity

  const lining = new THREE.Mesh(createRoundedBoxGeometry(4.42, 3.58, 0.025), liningMaterial)
  lining.position.set(0, 2.04, -1.735)
  group.add(lining)

  const membrane = new THREE.Mesh(createRoundedBoxGeometry(4.28, 3.42, 0.018), membraneMaterial)
  membrane.position.set(0, 2.04, -1.77)
  group.add(membrane)

  for (let bay = 0; bay < 7; bay += 1) {
    const stud = new THREE.Mesh(createRoundedBoxGeometry(0.055, 3.62, 0.055), frameMaterial.clone())
    stud.position.set(-2.1 + bay * 0.7, 2.03, -1.55)
    group.add(stud)
  }

  for (let level = 0; level < 6; level += 1) {
    const rail = new THREE.Mesh(createRoundedBoxGeometry(4.42, 0.045, 0.06), frameMaterial.clone())
    rail.position.set(0, 0.38 + level * 0.68, -1.58)
    group.add(rail)
  }

  const noggingRows = [1.1, 1.78, 2.46]
  noggingRows.forEach((y, rowIndex) => {
    for (let bay = 0; bay < 6; bay += 1) {
      const nogging = new THREE.Mesh(createRoundedBoxGeometry(0.46, 0.072, 0.085), timberMaterial.clone())
      nogging.position.set(-1.75 + bay * 0.7, y, -1.62)
      nogging.rotation.z = rowIndex % 2 === 0 ? 0 : 0.015
      group.add(nogging)
    }
  })

  const bracketPositions = [
    [-1.55, 0.64, -1.68],
    [1.36, 1.26, -1.68],
    [-0.24, 2.56, -1.68],
    [1.78, 3.18, -1.68]
  ]

  bracketPositions.forEach(([x, y, z], index) => {
    const bracket = new THREE.Mesh(createRoundedBoxGeometry(0.34, 0.16, 0.12), bracketMaterial.clone())
    bracket.position.set(x, y, z)
    bracket.userData.pulse = true
    bracket.userData.offset = index * 0.62
    group.add(bracket)
  })

  const cutouts = [
    [-0.8, 1.25, -1.72],
    [0.72, 2.08, -1.72]
  ]

  cutouts.forEach(([x, y, z]) => {
    const cutout = new THREE.Mesh(createRoundedBoxGeometry(0.52, 0.32, 0.035), cutoutMaterial.clone())
    cutout.position.set(x, y, z)
    group.add(cutout)
    group.add(createPolyline([[x - 0.31, y - 0.21, z - 0.02], [x + 0.31, y - 0.21, z - 0.02], [x + 0.31, y + 0.21, z - 0.02], [x - 0.31, y + 0.21, z - 0.02], [x - 0.31, y - 0.21, z - 0.02]], accentColor, 0.62))

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.012, 8, 28), bracketMaterial.clone())
    collar.position.set(x, y, z - 0.036)
    collar.rotation.x = Math.PI / 2
    group.add(collar)
  })

  group.add(createPolyline([[-2.42, 0.18, -1.72], [-2.42, 3.9, -1.72], [2.42, 3.9, -1.72], [2.42, 0.18, -1.72]], accentColor, 0.32))
}

function buildServicesLayer(group: THREE.Group, accentColor: THREE.Color) {
  const bracketMaterial = createStandardMaterial(0xcbd5e1, 0.82, 0.34, 0.28)
  const ductMaterial = createStandardMaterial(0xaab4bf, 0.84, 0.48, 0.24)
  const ductFittingMaterial = createStandardMaterial(0x7f8b98, 0.86, 0.56, 0.22)
  const equipmentMaterial = createStandardMaterial(0xe2e8f0, 0.9, 0.22, 0.34)
  const darkServiceMaterial = createStandardMaterial(0x334155, 0.78, 0.36, 0.28)

  buildServiceShaft(group, bracketMaterial, accentColor)
  buildConnectedHvacSystem(group, ductMaterial, ductFittingMaterial, equipmentMaterial, bracketMaterial, accentColor)
  buildConnectedPlumbingSystem(group, bracketMaterial)
  buildConnectedElectricalSystem(group, darkServiceMaterial, bracketMaterial)
  buildSprinklerSystem(group, bracketMaterial)

  const accessMaterial = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.16,
    depthWrite: false
  })
  accessMaterial.userData.baseOpacity = accessMaterial.opacity

  const accessPanel = new THREE.Mesh(createRoundedBoxGeometry(0.78, 0.5, 0.04), accessMaterial)
  accessPanel.position.set(2.22, 1.78, -1.72)
  accessPanel.userData.pulse = true
  accessPanel.userData.offset = 1.3
  group.add(accessPanel)
}

function buildServiceShaft(group: THREE.Group, bracketMaterial: THREE.Material, accentColor: THREE.Color) {
  const shaftMaterial = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.085,
    depthWrite: false
  })
  shaftMaterial.userData.baseOpacity = shaftMaterial.opacity

  const shaft = new THREE.Mesh(createRoundedBoxGeometry(0.54, 3.8, 0.58), shaftMaterial)
  shaft.position.set(-2.08, 2.08, 1.64)
  group.add(shaft)
  group.add(createBoxEdges(shaft, accentColor, 0.32))

  addRiserRack(group, -2.08, 2.06, 1.64, bracketMaterial)

  const floorSleeves = [0.54, 1.1, 1.66, 2.22, 2.78, 3.34]
  floorSleeves.forEach((y) => {
    const sleeve = new THREE.Mesh(createRoundedBoxGeometry(0.62, 0.04, 0.66), bracketMaterial.clone())
    sleeve.position.set(-2.08, y, 1.64)
    group.add(sleeve)
  })
}

function addRiserRack(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const railMaterial = material.clone()
  const verticals = [
    [x - 0.28, z - 0.3],
    [x - 0.28, z + 0.3],
    [x + 0.28, z - 0.3],
    [x + 0.28, z + 0.3]
  ] as const

  verticals.forEach(([railX, railZ]) => {
    const rail = new THREE.Mesh(createRoundedBoxGeometry(0.035, 3.55, 0.035, 0.006, 1), railMaterial.clone())
    rail.position.set(railX, y, railZ)
    group.add(rail)
  })

  const crossbarLevels = [0.48, 1.04, 1.6, 2.16, 2.72, 3.28] as const
  crossbarLevels.forEach((levelY) => {
    const frontBar = new THREE.Mesh(createRoundedBoxGeometry(0.62, 0.028, 0.035, 0.006, 1), railMaterial.clone())
    frontBar.position.set(x, levelY, z + 0.3)
    group.add(frontBar)

    const backBar = new THREE.Mesh(createRoundedBoxGeometry(0.62, 0.028, 0.035, 0.006, 1), railMaterial.clone())
    backBar.position.set(x, levelY, z - 0.3)
    group.add(backBar)
  })
}

function buildConnectedHvacSystem(
  group: THREE.Group,
  ductMaterial: THREE.Material,
  ductFittingMaterial: THREE.Material,
  equipmentMaterial: THREE.Material,
  bracketMaterial: THREE.Material,
  accentColor: THREE.Color
) {
  const ahu = new THREE.Group()
  ahu.position.set(-1.44, 3.94, 0.62)

  const casing = new THREE.Mesh(createRoundedBoxGeometry(0.92, 0.34, 0.58), equipmentMaterial.clone())
  casing.castShadow = true
  casing.receiveShadow = true
  ahu.add(casing)

  const coilPanel = new THREE.Mesh(createRoundedBoxGeometry(0.28, 0.28, 0.64), createStandardMaterial(0x94a3b8, 0.78, 0.36, 0.26))
  coilPanel.position.set(0.18, 0, 0)
  ahu.add(coilPanel)

  const fanMaterial = createStandardMaterial(0x475569, 0.84, 0.48, 0.24)
  ;[-0.24, 0.38].forEach((x) => {
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 28), fanMaterial.clone())
    fan.position.set(x, 0.02, -0.31)
    fan.rotation.x = Math.PI / 2
    ahu.add(fan)
  })

  const louverMaterial = createStandardMaterial(0x0f172a, 0.58, 0.12, 0.62)
  for (let row = 0; row < 4; row += 1) {
    const louver = new THREE.Mesh(createRoundedBoxGeometry(0.56, 0.018, 0.018), louverMaterial.clone())
    louver.position.set(-0.12, 0.1 - row * 0.055, -0.322)
    ahu.add(louver)
  }

  const curb = new THREE.Mesh(createRoundedBoxGeometry(1.04, 0.08, 0.68, 0.012, 1), ductFittingMaterial.clone())
  curb.position.set(0, -0.24, 0)
  ahu.add(curb)

  const disconnect = new THREE.Mesh(createRoundedBoxGeometry(0.08, 0.14, 0.1, 0.008, 1), createStandardMaterial(0xf8fafc, 0.88, 0.08, 0.46))
  disconnect.position.set(-0.52, 0.02, 0.22)
  ahu.add(disconnect)

  group.add(ahu)

  addDuctFlexConnector(group, -1.02, 3.92, 0.42, [0.36, 0.24], "z", ductFittingMaterial)
  createDuctRun(group, [[-1.02, 3.94, 0.62], [-1.02, 3.76, -1.02], [-1.92, 3.76, -1.02]], [0.34, 0.22], ductMaterial, ductFittingMaterial)
  createDuctRun(group, [[-1.92, 3.76, -1.02], [-1.92, 0.92, -1.02]], [0.32, 0.24], ductMaterial, ductFittingMaterial)

  const returnFan = createRoofFan()
  returnFan.position.set(1.7, 3.94, 0.98)
  group.add(returnFan)
  addDuctFlexConnector(group, 1.7, 3.78, 0.74, [0.3, 0.19], "z", ductFittingMaterial)
  createDuctRun(group, [[1.7, 3.77, 0.98], [1.7, 3.56, -0.92], [1.2, 3.56, -0.92]], [0.28, 0.18], ductMaterial, ductFittingMaterial)

  const floorSystems = [
    { y: 0.96, supportY: 1.18, diffuserY: 0.72, width: 0.3 },
    { y: 1.52, supportY: 1.74, diffuserY: 1.28, width: 0.28 },
    { y: 2.08, supportY: 2.3, diffuserY: 1.84, width: 0.26 },
    { y: 2.64, supportY: 2.86, diffuserY: 2.4, width: 0.24 },
    { y: 3.2, supportY: 3.42, diffuserY: 2.96, width: 0.22 }
  ] as const

  floorSystems.forEach((floor, floorIndex) => {
    createDuctRun(group, [[-1.92, floor.y, -1.02], [1.48, floor.y, -1.02]], [floor.width, 0.16], ductMaterial, ductFittingMaterial)
    addFireDamper(group, -1.76, floor.y, -1.02, floor.width, ductFittingMaterial)
    addDuctAccessDoor(group, -0.2, floor.y + 0.092, -1.02, ductFittingMaterial)
    addTrapezeDuctHanger(group, -1.1, floor.y, -1.02, floor.supportY, floor.width + 0.28, "x", bracketMaterial)
    addTrapezeDuctHanger(group, 0.38, floor.y, -1.02, floor.supportY, floor.width + 0.28, "x", bracketMaterial)

    const boxes = [-0.82, 0.62] as const
    boxes.forEach((x, branchIndex) => {
      const branchZ = branchIndex === 0 ? -0.12 : 0.42
      createVavBox(group, x, floor.y, -1.02, ductFittingMaterial, accentColor, floorIndex + branchIndex)
      createDuctRun(group, [[x, floor.y, -0.88], [x, floor.y, branchZ], [x + 0.24, floor.diffuserY, branchZ]], [0.18, 0.115], ductMaterial, ductFittingMaterial)
      addBranchTakeoffCollar(group, x, floor.y, -0.9, ductFittingMaterial)
      createDiffuser(group, x + 0.24, floor.diffuserY - 0.03, branchZ, equipmentMaterial, accentColor)
      addTrapezeDuctHanger(group, x, floor.y, -0.1, floor.supportY, 0.42, "z", bracketMaterial)
    })

    createDuctRun(group, [[1.48, floor.y, -1.02], [1.48, floor.y, 0.82]], [0.22, 0.13], ductMaterial, ductFittingMaterial)
    createReturnGrille(group, 1.48, floor.y - 0.04, 0.95, equipmentMaterial)
  })
}

function addDuctFlexConnector(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  crossSection: readonly [number, number],
  axis: "x" | "z",
  material: THREE.Material
) {
  const size: [number, number, number] = axis === "x" ? [0.18, crossSection[1], crossSection[0]] : [crossSection[0], crossSection[1], 0.18]
  const connector = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2], 0.018, 1), material.clone())
  connector.position.set(x, y, z)
  group.add(connector)

  const bandSpacing = 0.055
  for (let index = -1; index <= 1; index += 1) {
    const band = new THREE.Mesh(createRoundedBoxGeometry(axis === "x" ? 0.01 : crossSection[0] * 1.08, crossSection[1] * 1.08, axis === "x" ? crossSection[0] * 1.08 : 0.01, 0.004, 1), material.clone())
    band.position.set(axis === "x" ? x + index * bandSpacing : x, y, axis === "z" ? z + index * bandSpacing : z)
    group.add(band)
  }
}

function addFireDamper(group: THREE.Group, x: number, y: number, z: number, width: number, material: THREE.Material) {
  const frame = new THREE.Mesh(createRoundedBoxGeometry(0.055, 0.2, width * 1.2, 0.008, 1), material.clone())
  frame.position.set(x, y, z)
  group.add(frame)

  const actuator = new THREE.Mesh(createRoundedBoxGeometry(0.08, 0.08, 0.05, 0.006, 1), createStandardMaterial(0x334155, 0.82, 0.12, 0.42))
  actuator.position.set(x + 0.045, y + 0.12, z + width * 0.48)
  group.add(actuator)
}

function addDuctAccessDoor(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const door = new THREE.Mesh(createRoundedBoxGeometry(0.28, 0.012, 0.14, 0.006, 1), material.clone())
  door.position.set(x, y, z)
  group.add(door)

  const latch = new THREE.Mesh(createRoundedBoxGeometry(0.055, 0.018, 0.022, 0.004, 1), createStandardMaterial(0x1f2937, 0.84, 0.1, 0.44))
  latch.position.set(x + 0.08, y + 0.014, z)
  group.add(latch)
}

function addBranchTakeoffCollar(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const collar = new THREE.Mesh(createRoundedBoxGeometry(0.24, 0.15, 0.045, 0.008, 1), material.clone())
  collar.position.set(x, y, z)
  group.add(collar)
}

function buildConnectedPlumbingSystem(group: THREE.Group, bracketMaterial: THREE.Material) {
  const risers = {
    cold: { x: -2.22, z: 1.45, radius: 0.035, color: CONSTRUCTION_SERVICE_COLORS.cold },
    hot: { x: -2.09, z: 1.61, radius: 0.03, color: CONSTRUCTION_SERVICE_COLORS.hot },
    waste: { x: -1.94, z: 1.78, radius: 0.054, color: 0x8fa6bc },
    vent: { x: -1.82, z: 1.48, radius: 0.024, color: 0x94a3b8 }
  } as const

  Object.entries(risers).forEach(([name, riser]) => {
    group.add(createPipeBetween([riser.x, 0.26, riser.z], [riser.x, 3.86, riser.z], riser.radius, riser.color, 0.86))
    group.add(createPipeSleeve([riser.x, 0.26, riser.z], riser.radius * 1.8, riser.color, 0.88))
    group.add(createPipeSleeve([riser.x, 3.86, riser.z], riser.radius * 1.7, riser.color, 0.86))

    for (let level = 0; level < 6; level += 1) {
      addRiserClamp(group, riser.x, 0.58 + level * 0.56, riser.z, bracketMaterial)
    }

    if (name === "waste") {
      addWasteCleanouts(group, riser.x, riser.z, riser.color)
    } else if (name === "cold" || name === "hot") {
      addFloorIsolationValves(group, riser.x, riser.z, riser.color)
    }
  })

  createPumpSet(group, -2.28, 0.2, 1.98, bracketMaterial)

  const fixtureLevels = [
    { y: 0.74, fixtureX: -0.72, supportY: 1.02 },
    { y: 1.3, fixtureX: 0.26, supportY: 1.58 },
    { y: 1.86, fixtureX: 1.16, supportY: 2.14 },
    { y: 2.42, fixtureX: -0.16, supportY: 2.7 },
    { y: 2.98, fixtureX: 0.84, supportY: 3.26 }
  ] as const

  fixtureLevels.forEach((level, index) => {
    const manifold = createManifoldBox(group, level.fixtureX, level.y, 1.13, bracketMaterial)

    const coldRoute = [
      [risers.cold.x, level.y, risers.cold.z],
      [-1.48, level.y, risers.cold.z],
      [-1.48, level.y, 1.13],
      [manifold.x - 0.1, level.y, 1.13]
    ] as const
    const hotRoute = [
      [risers.hot.x, level.y + 0.055, risers.hot.z],
      [-1.34, level.y + 0.055, risers.hot.z],
      [-1.34, level.y + 0.055, 1.22],
      [manifold.x + 0.1, level.y + 0.055, 1.22]
    ] as const

    group.add(createPipeRoute(coldRoute, 0.024, 0.12, risers.cold.color, 0.86))
    group.add(createPipeRoute(hotRoute, 0.022, 0.12, risers.hot.color, 0.86))
    addPipeRouteFittings(group, coldRoute, risers.cold.radius, risers.cold.color, 0.86)
    addPipeRouteFittings(group, hotRoute, risers.hot.radius, risers.hot.color, 0.86)
    createValveSet(group, -1.48, level.y + 0.055, 1.13, risers.cold.color)
    createValveSet(group, -1.34, level.y + 0.105, 1.22, risers.hot.color)
    addServiceHanger(group, -0.84, level.y, 1.13, level.supportY, bracketMaterial)

    const fixture = createFixtureSet(index)
    fixture.position.set(level.fixtureX + 0.28, level.y - 0.02, 0.92)
    group.add(fixture)

    group.add(createPipeRoute([[manifold.x + 0.17, level.y, 1.1], [level.fixtureX + 0.18, level.y, 0.98], [level.fixtureX + 0.28, level.y - 0.08, 0.92]], 0.018, 0.08, CONSTRUCTION_SERVICE_COLORS.cold, 0.78))
    group.add(createPipeRoute([[manifold.x - 0.17, level.y + 0.05, 1.2], [level.fixtureX + 0.08, level.y + 0.05, 1.0], [level.fixtureX + 0.24, level.y - 0.06, 0.92]], 0.016, 0.08, CONSTRUCTION_SERVICE_COLORS.hot, 0.78))
    addTrapAndWaste(group, level.fixtureX + 0.28, level.y - 0.18, 0.9, risers.waste, bracketMaterial)
    addFloorDrain(group, level.fixtureX - 0.18, level.y - 0.28, 0.72, risers.waste)
  })
}

function addWasteCleanouts(group: THREE.Group, x: number, z: number, color: THREE.ColorRepresentation) {
  ;[0.74, 1.86, 2.98].forEach((y) => {
    const cleanout = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.035, 14), createStandardMaterial(color, 0.82, 0.18, 0.34))
    cleanout.position.set(x - 0.075, y, z + 0.012)
    cleanout.rotation.z = Math.PI / 2
    group.add(cleanout)
  })
}

function addFloorIsolationValves(group: THREE.Group, x: number, z: number, color: THREE.ColorRepresentation) {
  ;[0.74, 1.3, 1.86, 2.42, 2.98].forEach((y) => {
    createValveSet(group, x + 0.045, y, z, color)
  })
}

function addFloorDrain(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  wasteRiser: { readonly x: number; readonly z: number; readonly color: number }
) {
  const drainMaterial = createStandardMaterial(0x94a3b8, 0.86, 0.12, 0.42)
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.018, 16), drainMaterial)
  drain.position.set(x, y, z)
  group.add(drain)

  for (let index = -1; index <= 1; index += 1) {
    const grate = new THREE.Mesh(createRoundedBoxGeometry(0.11, 0.008, 0.008, 0.003, 1), createStandardMaterial(0x475569, 0.82, 0.14, 0.4))
    grate.position.set(x, y + 0.014, z + index * 0.024)
    group.add(grate)
  }

  group.add(createPipeRoute([[x, y - 0.018, z], [x - 0.18, y - 0.04, 1.42], [wasteRiser.x, y - 0.06, wasteRiser.z]], 0.026, 0.09, wasteRiser.color, 0.78))
}

function buildConnectedElectricalSystem(group: THREE.Group, trayMaterial: THREE.Material, bracketMaterial: THREE.Material) {
  const panelMaterial = createStandardMaterial(0x1e293b, 0.82, 0.18, 0.42)
  const riserX = 2.05
  const riserZ = -1.62
  group.add(createPipeBetween([riserX, 0.28, riserZ], [riserX, 3.72, riserZ], 0.034, CONSTRUCTION_SERVICE_COLORS.electrical, 0.74))

  const mainTray = [[riserX, 3.44, riserZ], [1.2, 3.44, -1.62], [1.2, 3.44, 1.08], [-1.36, 3.44, 1.08]] as const
  createCableTrayRun(group, mainTray, trayMaterial, bracketMaterial)

  const panelLevels = [0.82, 1.38, 1.94, 2.5, 3.06] as const
  panelLevels.forEach((y, index) => {
    const panel = new THREE.Mesh(createRoundedBoxGeometry(0.22, 0.34, 0.05), panelMaterial.clone())
    panel.position.set(2.16, y, -1.58)
    panel.userData.pulse = index === 2
    panel.userData.offset = index * 0.35
    group.add(panel)

    group.add(createPipeRoute([[riserX, y, riserZ], [1.56, y, riserZ], [1.56, y, -0.58]], 0.018, 0.09, CONSTRUCTION_SERVICE_COLORS.electrical, 0.7))
    addPipeRouteFittings(group, [[riserX, y, riserZ], [1.56, y, riserZ], [1.56, y, -0.58]], 0.022, CONSTRUCTION_SERVICE_COLORS.electrical, 0.72)

    const junction = new THREE.Mesh(createRoundedBoxGeometry(0.16, 0.12, 0.08), panelMaterial.clone())
    junction.position.set(1.56, y, -0.58)
    group.add(junction)
  })
}

function buildSprinklerSystem(group: THREE.Group, bracketMaterial: THREE.Material) {
  const fireColor = CONSTRUCTION_SERVICE_COLORS.fire
  const riserX = 1.88
  const riserZ = -1.5
  group.add(createPipeBetween([riserX, 0.34, riserZ], [riserX, 3.56, riserZ], 0.032, fireColor, 0.78))
  createValveSet(group, riserX, 0.58, riserZ, fireColor)

  const levels = [1.02, 1.58, 2.14, 2.7, 3.26] as const
  levels.forEach((y, levelIndex) => {
    const trunk = [[riserX, y, riserZ], [0.9, y, riserZ], [0.9, y, -0.72], [-1.24, y, -0.72]] as const
    group.add(createPipeRoute(trunk, 0.022, 0.1, fireColor, 0.78))
    addPipeRouteFittings(group, trunk, 0.027, fireColor, 0.8)
    addServiceHanger(group, 0.24, y, -0.72, y + 0.2, bracketMaterial)

    ;[-0.92, 0.02, 0.92].forEach((x, headIndex) => {
      const branch = [[x, y, -0.72], [x, y, -0.2], [x, y - 0.16, -0.2]] as const
      group.add(createPipeRoute(branch, 0.014, 0.055, fireColor, 0.75))
      const head = createSprinklerHead(fireColor)
      head.position.set(x, y - 0.2, -0.2)
      head.userData.pulse = levelIndex === 3 && headIndex === 1
      head.userData.offset = headIndex * 0.42
      group.add(head)
    })
  })
}

function createDuctRun(
  group: THREE.Group,
  points: readonly (readonly [number, number, number])[],
  crossSection: readonly [number, number],
  ductMaterial: THREE.Material,
  fittingMaterial: THREE.Material
) {
  for (let index = 0; index < points.length - 1; index += 1) {
    const segment = createDuctSegment(points[index], points[index + 1], crossSection, ductMaterial)
    group.add(segment)
    addDuctFlanges(group, points[index], points[index + 1], crossSection, fittingMaterial)
  }

  points.forEach((point, index) => {
    const fitting = new THREE.Mesh(createRoundedBoxGeometry(crossSection[0] * 1.2, crossSection[1] * 1.18, crossSection[0] * 1.2), fittingMaterial.clone())
    fitting.position.set(point[0], point[1], point[2])
    fitting.castShadow = true
    fitting.receiveShadow = true
    fitting.add(createLocalEdges(fitting.geometry, 0x0f172a, 0.18))
    if (index > 0 && index < points.length - 1) {
      fitting.userData.pulse = true
      fitting.userData.offset = index * 0.36
    }
    group.add(fitting)
  })
}

function createDuctSegment(
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  crossSection: readonly [number, number],
  material: THREE.Material
) {
  const startPoint = new THREE.Vector3(...start)
  const endPoint = new THREE.Vector3(...end)
  const delta = endPoint.clone().sub(startPoint)
  const length = delta.length()
  const absDelta = new THREE.Vector3(Math.abs(delta.x), Math.abs(delta.y), Math.abs(delta.z))

  let size: [number, number, number]
  if (absDelta.x >= absDelta.y && absDelta.x >= absDelta.z) {
    size = [length, crossSection[1], crossSection[0]]
  } else if (absDelta.y >= absDelta.x && absDelta.y >= absDelta.z) {
    size = [crossSection[0], length, crossSection[1]]
  } else {
    size = [crossSection[0], crossSection[1], length]
  }

  const duct = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2], 0.028, 3), material.clone())
  duct.position.copy(startPoint).add(endPoint).multiplyScalar(0.5)
  duct.castShadow = true
  duct.receiveShadow = true
  duct.add(createLocalEdges(duct.geometry, 0x0f172a, 0.14))
  return duct
}

function addDuctFlanges(
  group: THREE.Group,
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  crossSection: readonly [number, number],
  material: THREE.Material
) {
  const startPoint = new THREE.Vector3(...start)
  const endPoint = new THREE.Vector3(...end)
  const delta = endPoint.clone().sub(startPoint)
  const axis = Math.abs(delta.x) >= Math.abs(delta.z) ? "x" : Math.abs(delta.z) > Math.abs(delta.y) ? "z" : "y"

  ;[0.28, 0.72].forEach((t) => {
    const center = startPoint.clone().lerp(endPoint, t)
    let size: [number, number, number]
    if (axis === "x") {
      size = [0.035, crossSection[1] * 1.18, crossSection[0] * 1.18]
    } else if (axis === "z") {
      size = [crossSection[0] * 1.18, crossSection[1] * 1.18, 0.035]
    } else {
      size = [crossSection[0] * 1.18, 0.035, crossSection[1] * 1.18]
    }

    const flange = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2], 0.01, 2), material.clone())
    flange.position.copy(center)
    group.add(flange)
  })
}

function addTrapezeDuctHanger(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  supportY: number,
  span: number,
  axis: "x" | "z",
  material: THREE.Material
) {
  const rodOffset = span / 2
  const rodA: [number, number, number] = axis === "x" ? [x, y, z - rodOffset] : [x - rodOffset, y, z]
  const rodB: [number, number, number] = axis === "x" ? [x, y, z + rodOffset] : [x + rodOffset, y, z]
  group.add(createPipeBetween(rodA, [rodA[0], supportY, rodA[2]], 0.008, 0xcbd5e1, 0.68))
  group.add(createPipeBetween(rodB, [rodB[0], supportY, rodB[2]], 0.008, 0xcbd5e1, 0.68))

  const bearerLength = span + 0.08
  const bearerSize: [number, number, number] = axis === "x" ? [0.035, 0.026, bearerLength] : [bearerLength, 0.026, 0.035]
  const bearer = new THREE.Mesh(createRoundedBoxGeometry(bearerSize[0], bearerSize[1], bearerSize[2], 0.008, 2), material.clone())
  bearer.position.set(x, y - 0.13, z)
  group.add(bearer)
}

function createVavBox(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  accentColor: THREE.Color,
  offset: number
) {
  const box = new THREE.Mesh(createRoundedBoxGeometry(0.34, 0.22, 0.28), material.clone())
  box.position.set(x, y, z)
  box.castShadow = true
  box.receiveShadow = true
  box.userData.pulse = true
  box.userData.offset = offset * 0.2
  group.add(box)

  const inletCollar = new THREE.Mesh(createRoundedBoxGeometry(0.18, 0.13, 0.052, 0.008, 1), material.clone())
  inletCollar.position.set(x, y, z - 0.17)
  group.add(inletCollar)

  const outletCollar = new THREE.Mesh(createRoundedBoxGeometry(0.18, 0.13, 0.052, 0.008, 1), material.clone())
  outletCollar.position.set(x, y, z + 0.17)
  group.add(outletCollar)

  const damperBlade = new THREE.Mesh(createRoundedBoxGeometry(0.22, 0.012, 0.18, 0.004, 1), createStandardMaterial(0x475569, 0.82, 0.12, 0.44))
  damperBlade.position.set(x, y, z)
  damperBlade.rotation.z = 0.2
  group.add(damperBlade)

  const actuator = new THREE.Mesh(createRoundedBoxGeometry(0.1, 0.08, 0.07), createStandardMaterial(accentColor, 0.55, 0.08, 0.5))
  actuator.position.set(x + 0.02, y + 0.15, z)
  group.add(actuator)

  const controlWire = createPipeRoute([[x + 0.02, y + 0.19, z], [x + 0.18, y + 0.2, z], [x + 0.18, y + 0.2, z + 0.22]], 0.006, 0.02, 0x64748b, 0.7)
  group.add(controlWire)
}

function createDiffuser(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material, accentColor: THREE.Color) {
  const diffuser = new THREE.Mesh(createRoundedBoxGeometry(0.44, 0.03, 0.3), material.clone())
  diffuser.position.set(x, y, z)
  diffuser.receiveShadow = true
  group.add(diffuser)

  const glow = new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.22, depthWrite: false })
  glow.userData.baseOpacity = glow.opacity
  const core = new THREE.Mesh(createRoundedBoxGeometry(0.31, 0.018, 0.18), glow)
  core.position.set(x, y - 0.018, z)
  group.add(core)

  for (let index = -1; index <= 1; index += 1) {
    const slot = new THREE.Mesh(createRoundedBoxGeometry(0.32, 0.012, 0.01), createStandardMaterial(0x64748b, 0.7, 0.22, 0.36))
    slot.position.set(x, y - 0.035, z + index * 0.055)
    group.add(slot)
  }
}

function createReturnGrille(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const grille = new THREE.Mesh(createRoundedBoxGeometry(0.4, 0.035, 0.28), material.clone())
  grille.position.set(x, y, z)
  group.add(grille)

  for (let index = -2; index <= 2; index += 1) {
    const blade = new THREE.Mesh(createRoundedBoxGeometry(0.34, 0.012, 0.01), createStandardMaterial(0x475569, 0.75, 0.26, 0.34))
    blade.position.set(x, y - 0.026, z + index * 0.04)
    group.add(blade)
  }
}

function createRoofFan() {
  const group = new THREE.Group()
  const baseMaterial = createStandardMaterial(0xcbd5e1, 0.88, 0.3, 0.3)
  const base = new THREE.Mesh(createRoundedBoxGeometry(0.48, 0.18, 0.48), baseMaterial.clone())
  group.add(base)

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.28, 28), baseMaterial.clone())
  stack.position.y = 0.22
  group.add(stack)

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.08, 28), baseMaterial.clone())
  cap.position.y = 0.4
  group.add(cap)
  return group
}

function createManifoldBox(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const box = new THREE.Mesh(createRoundedBoxGeometry(0.42, 0.18, 0.08), material.clone())
  box.position.set(x, y, z)
  box.castShadow = true
  box.receiveShadow = true
  group.add(box)
  createValveSet(group, x - 0.14, y, z + 0.05, CONSTRUCTION_SERVICE_COLORS.cold)
  createValveSet(group, x + 0.14, y + 0.055, z + 0.05, CONSTRUCTION_SERVICE_COLORS.hot)
  return { x, y, z }
}

function createFixtureSet(index: number) {
  const group = new THREE.Group()
  const ceramicMaterial = createStandardMaterial(0xf8fafc, 0.9, 0.04, 0.32)
  const metalMaterial = createStandardMaterial(0x94a3b8, 0.84, 0.42, 0.24)

  const basin = new THREE.Mesh(createRoundedBoxGeometry(0.28, 0.1, 0.22), ceramicMaterial.clone())
  basin.position.y = 0.02
  group.add(basin)

  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 18), metalMaterial.clone())
  drain.position.set(0, 0.08, 0)
  group.add(drain)

  const faucet = createPipeRoute([[0.07, 0.1, 0.02], [0.07, 0.18, 0.02], [-0.02, 0.18, 0.02]], 0.01, 0.035, 0x94a3b8, 0.78)
  group.add(faucet)

  if (index % 2 === 0) {
    const cistern = new THREE.Mesh(createRoundedBoxGeometry(0.18, 0.18, 0.08), ceramicMaterial.clone())
    cistern.position.set(-0.23, 0.1, 0.02)
    group.add(cistern)
  }

  return group
}

function addTrapAndWaste(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  wasteRiser: { readonly x: number; readonly z: number; readonly radius: number; readonly color: number },
  bracketMaterial: THREE.Material
) {
  const trap = createPipeRoute([[x, y + 0.08, z], [x, y - 0.05, z], [x - 0.12, y - 0.05, z], [x - 0.12, y + 0.03, z]], 0.024, 0.055, wasteRiser.color, 0.78)
  group.add(trap)

  const wasteRoute = [[x - 0.12, y + 0.03, z], [x - 0.5, y + 0.01, 1.42], [wasteRiser.x, y - 0.03, wasteRiser.z]] as const
  group.add(createPipeRoute(wasteRoute, 0.034, 0.12, wasteRiser.color, 0.78))
  addPipeRouteFittings(group, wasteRoute, wasteRiser.radius, wasteRiser.color, 0.8)
  addServiceHanger(group, x - 0.52, y + 0.01, 1.42, y + 0.2, bracketMaterial)
}

function createPumpSet(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const skid = new THREE.Mesh(createRoundedBoxGeometry(0.72, 0.06, 0.38), material.clone())
  skid.position.set(x, y, z)
  group.add(skid)

  const pumpMaterial = createStandardMaterial(0x64748b, 0.82, 0.44, 0.24)
  ;[-0.18, 0.18].forEach((offset) => {
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 24), pumpMaterial.clone())
    pump.position.set(x + offset, y + 0.12, z)
    pump.rotation.z = Math.PI / 2
    group.add(pump)

    const gaugeStem = createPipeBetween([x + offset, y + 0.2, z], [x + offset, y + 0.27, z], 0.006, 0xcbd5e1, 0.72)
    group.add(gaugeStem)

    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 14), createStandardMaterial(0xe2e8f0, 0.86, 0.1, 0.36))
    gauge.position.set(x + offset, y + 0.29, z)
    gauge.rotation.x = Math.PI / 2
    group.add(gauge)
  })
}

function createValveSet(group: THREE.Group, x: number, y: number, z: number, color: THREE.ColorRepresentation) {
  const valveMaterial = createStandardMaterial(color, 0.84, 0.28, 0.28)
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 10), valveMaterial.clone())
  body.position.set(x, y, z)
  group.add(body)

  const handle = new THREE.Mesh(createRoundedBoxGeometry(0.11, 0.014, 0.024), createStandardMaterial(0xe2e8f0, 0.82, 0.36, 0.24))
  handle.position.set(x, y + 0.052, z)
  group.add(handle)
}

function addPipeRouteFittings(
  group: THREE.Group,
  points: readonly (readonly [number, number, number])[],
  radius: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  points.forEach((point, index) => {
    if (index === 0 || index === points.length - 1) {
      group.add(createPipeSleeve(point, radius * 1.42, color, opacity))
    } else {
      group.add(createPipeSleeve(point, radius * 1.12, color, opacity * 0.92))
    }
  })
}

function createPipeSleeve(point: readonly [number, number, number], radius: number, color: THREE.ColorRepresentation, opacity: number) {
  const sleeve = createPipeCoupler(point, radius, color, opacity)
  sleeve.scale.set(1, 0.56, 1)
  return sleeve
}

function addRiserClamp(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const clamp = new THREE.Mesh(createRoundedBoxGeometry(0.24, 0.038, 0.09), material.clone())
  clamp.position.set(x, y, z)
  group.add(clamp)
  group.add(createPipeBetween([x - 0.16, y, z], [x - 0.31, y, z], 0.006, 0xcbd5e1, 0.56))
}

function createCableTrayRun(
  group: THREE.Group,
  points: readonly (readonly [number, number, number])[],
  material: THREE.Material,
  bracketMaterial: THREE.Material
) {
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]
    const end = points[index + 1]
    const startPoint = new THREE.Vector3(...start)
    const endPoint = new THREE.Vector3(...end)
    const delta = endPoint.clone().sub(startPoint)
    const alongX = Math.abs(delta.x) >= Math.abs(delta.z)

    const base = createDuctSegment(start, end, [0.24, 0.035], material)
    group.add(base)

    const railOffset = 0.14
    if (alongX) {
      group.add(createPipeBetween([start[0], start[1] + 0.04, start[2] - railOffset], [end[0], end[1] + 0.04, end[2] - railOffset], 0.008, 0x64748b, 0.62))
      group.add(createPipeBetween([start[0], start[1] + 0.04, start[2] + railOffset], [end[0], end[1] + 0.04, end[2] + railOffset], 0.008, 0x64748b, 0.62))
    } else {
      group.add(createPipeBetween([start[0] - railOffset, start[1] + 0.04, start[2]], [end[0] - railOffset, end[1] + 0.04, end[2]], 0.008, 0x64748b, 0.62))
      group.add(createPipeBetween([start[0] + railOffset, start[1] + 0.04, start[2]], [end[0] + railOffset, end[1] + 0.04, end[2]], 0.008, 0x64748b, 0.62))
    }

    addCableTrayRungs(group, start, end, alongX, material)
    addTrapezeDuctHanger(group, (start[0] + end[0]) / 2, start[1] + 0.02, (start[2] + end[2]) / 2, start[1] + 0.24, 0.4, alongX ? "x" : "z", bracketMaterial)
  }

  points.forEach((point) => {
    const junction = new THREE.Mesh(createRoundedBoxGeometry(0.34, 0.08, 0.34), material.clone())
    junction.position.set(point[0], point[1], point[2])
    group.add(junction)
  })
}

function addCableTrayRungs(
  group: THREE.Group,
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  alongX: boolean,
  material: THREE.Material
) {
  ;[0.25, 0.5, 0.75].forEach((t) => {
    const x = THREE.MathUtils.lerp(start[0], end[0], t)
    const y = THREE.MathUtils.lerp(start[1], end[1], t) + 0.055
    const z = THREE.MathUtils.lerp(start[2], end[2], t)
    const rung = new THREE.Mesh(createRoundedBoxGeometry(alongX ? 0.026 : 0.27, 0.012, alongX ? 0.27 : 0.026, 0.004, 1), material.clone())
    rung.position.set(x, y, z)
    group.add(rung)
  })
}

function createSprinklerHead(color: THREE.ColorRepresentation) {
  const group = new THREE.Group()
  const headMaterial = createStandardMaterial(color, 0.86, 0.3, 0.26)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 14), headMaterial.clone())
  stem.position.y = 0.04
  group.add(stem)

  const deflector = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.045, 18), headMaterial.clone())
  deflector.position.y = -0.02
  deflector.rotation.x = Math.PI
  group.add(deflector)
  return group
}

function buildExportLayer(group: THREE.Group, accentColor: THREE.Color) {
  const dimensionLines = [
    [[-2.45, 0.15, 1.75], [2.45, 0.15, 1.75]],
    [[2.6, 0.15, -1.55], [2.6, 0.15, 1.55]],
    [[-2.55, 0.15, -1.55], [-2.55, 4.05, -1.55]]
  ] as const

  dimensionLines.forEach((line) => {
    group.add(createPolyline(line, 0xffffff, 0.42))
  })

}

function addReveal(
  group: THREE.Group,
  revealItems: RevealItem[],
  object: THREE.Object3D,
  start: number,
  end: number,
  fromOffset: THREE.Vector3,
  grow?: "uniform" | "y",
  maxOpacity = 1
) {
  prepareOpacity(object)
  group.add(object)
  revealItems.push({
    object,
    start,
    end,
    fromOffset,
    grow,
    maxOpacity,
    basePosition: object.position.clone(),
    baseScale: object.scale.clone()
  })
}

function createRoundedBoxGeometry(width: number, height: number, depth: number, radius = 0.035, segments = 2) {
  const safeRadius = Math.min(radius, width * 0.44, height * 0.44, depth * 0.44)
  const segmentCount = Math.min(segments, 2)
  const cacheKey = `${width}:${height}:${depth}:${safeRadius}:${segmentCount}`
  const cachedGeometry = roundedBoxGeometryCache.get(cacheKey)

  if (cachedGeometry) return cachedGeometry

  const geometry = new RoundedBoxGeometry(width, height, depth, segmentCount, safeRadius)
  roundedBoxGeometryCache.set(cacheKey, geometry)
  return geometry
}

function createStandardMaterial(
  color: THREE.ColorRepresentation,
  opacity: number,
  metalness: number,
  roughness: number
) {
  const finalOpacity = normalizeMaterialOpacity(opacity)
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: Math.min(metalness, 0.18),
    roughness: Math.max(roughness, 0.42),
    transparent: finalOpacity < 1,
    opacity: finalOpacity
  })

  material.userData.baseOpacity = finalOpacity
  return material
}

function createGlassMaterial() {
  const material = new THREE.MeshStandardMaterial({
    color: 0x9cc7d8,
    metalness: 0,
    roughness: 0.24,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide
  })
  material.userData.baseOpacity = material.opacity
  return material
}

function normalizeMaterialOpacity(opacity: number) {
  return opacity >= OPAQUE_OPACITY_THRESHOLD ? 1 : opacity
}

function createPolyline(points: readonly (readonly [number, number, number])[], color: THREE.ColorRepresentation, opacity: number) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  })
  material.userData.baseOpacity = opacity
  return new THREE.Line(geometry, material)
}

function createBoxBetween(
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  crossSection: readonly [number, number],
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const startPoint = new THREE.Vector3(...start)
  const endPoint = new THREE.Vector3(...end)
  const delta = endPoint.clone().sub(startPoint)
  const length = delta.length()
  const absDelta = new THREE.Vector3(Math.abs(delta.x), Math.abs(delta.y), Math.abs(delta.z))
  const finalOpacity = normalizeMaterialOpacity(opacity)
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.46,
    metalness: 0.2,
    transparent: finalOpacity < 1,
    opacity: finalOpacity
  })
  material.userData.baseOpacity = finalOpacity

  let size: [number, number, number]
  if (absDelta.x >= absDelta.y && absDelta.x >= absDelta.z) {
    size = [length, crossSection[0], crossSection[1]]
  } else if (absDelta.y >= absDelta.x && absDelta.y >= absDelta.z) {
    size = [crossSection[0], length, crossSection[1]]
  } else {
    size = [crossSection[0], crossSection[1], length]
  }

  const box = new THREE.Mesh(createRoundedBoxGeometry(size[0], size[1], size[2]), material)
  box.position.copy(startPoint).add(endPoint).multiplyScalar(0.5)
  box.add(createLocalEdges(box.geometry, 0x0f172a, 0.16))
  return box
}

function addServiceHanger(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  supportY: number,
  bracketMaterial: THREE.Material
) {
  group.add(createPipeBetween([x, y, z], [x, supportY, z], 0.009, 0xcbd5e1, 0.62))

  const clamp = new THREE.Mesh(createRoundedBoxGeometry(0.2, 0.032, 0.08), bracketMaterial.clone())
  clamp.position.set(x, y, z)
  group.add(clamp)
}

function createPipeRoute(
  points: readonly (readonly [number, number, number])[],
  radius: number,
  bendRadius: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const vertices = points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  const path = new THREE.CurvePath<THREE.Vector3>()
  let cursor = vertices[0].clone()

  for (let index = 1; index < vertices.length - 1; index += 1) {
    const previous = vertices[index - 1]
    const corner = vertices[index]
    const next = vertices[index + 1]
    const incoming = corner.clone().sub(previous)
    const outgoing = next.clone().sub(corner)
    const incomingLength = incoming.length()
    const outgoingLength = outgoing.length()
    const radiusAtCorner = Math.min(bendRadius, incomingLength * 0.42, outgoingLength * 0.42)

    if (radiusAtCorner <= 0.001) continue

    const incomingDirection = incoming.normalize()
    const outgoingDirection = outgoing.normalize()
    const bendStart = corner.clone().addScaledVector(incomingDirection, -radiusAtCorner)
    const bendEnd = corner.clone().addScaledVector(outgoingDirection, radiusAtCorner)

    if (cursor.distanceTo(bendStart) > 0.001) {
      path.add(new THREE.LineCurve3(cursor.clone(), bendStart.clone()))
    }

    path.add(new THREE.QuadraticBezierCurve3(bendStart, corner.clone(), bendEnd))
    cursor = bendEnd
  }

  const last = vertices[vertices.length - 1]
  if (cursor.distanceTo(last) > 0.001) {
    path.add(new THREE.LineCurve3(cursor.clone(), last.clone()))
  }

  const finalOpacity = normalizeMaterialOpacity(opacity)
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.44,
    metalness: 0.18,
    transparent: finalOpacity < 1,
    opacity: finalOpacity
  })
  material.userData.baseOpacity = finalOpacity

  return new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(16, points.length * 8), radius, 8, false), material)
}

function createPipeCoupler(
  point: readonly [number, number, number],
  radius: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const finalOpacity = normalizeMaterialOpacity(opacity)
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.38,
    metalness: 0.24,
    transparent: finalOpacity < 1,
    opacity: finalOpacity
  })
  material.userData.baseOpacity = finalOpacity

  const coupler = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 5), material)
  coupler.position.set(point[0], point[1], point[2])
  return coupler
}

function createPipeBetween(
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  radius: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const startPoint = new THREE.Vector3(...start)
  const endPoint = new THREE.Vector3(...end)
  const direction = endPoint.clone().sub(startPoint)
  const length = direction.length()
  const finalOpacity = normalizeMaterialOpacity(opacity)
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.46,
    metalness: 0.16,
    transparent: finalOpacity < 1,
    opacity: finalOpacity
  })
  material.userData.baseOpacity = finalOpacity

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 8), material)
  pipe.position.copy(startPoint).add(endPoint).multiplyScalar(0.5)
  pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  return pipe
}

function createBoxEdges(source: THREE.Mesh, color: THREE.ColorRepresentation, opacity: number) {
  const geometry = new THREE.EdgesGeometry(source.geometry)
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  })
  material.userData.baseOpacity = opacity
  const edges = new THREE.LineSegments(geometry, material)
  edges.position.copy(source.position)
  edges.rotation.copy(source.rotation)
  edges.scale.copy(source.scale)
  return edges
}

function createLocalEdges(sourceGeometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, opacity: number) {
  const geometry = new THREE.EdgesGeometry(sourceGeometry)
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  })
  material.userData.baseOpacity = opacity
  return new THREE.LineSegments(geometry, material)
}

function prepareOpacity(object: THREE.Object3D) {
  const opacityEntries: { material: THREE.Material; baseOpacity: number }[] = []

  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.LineSegments) {
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      materials.forEach((material) => {
        const baseOpacity = typeof material.userData.baseOpacity === "number" ? material.userData.baseOpacity : material.opacity
        material.userData.baseOpacity = baseOpacity
        material.transparent = true
        material.depthWrite = baseOpacity >= 0.995
        opacityEntries.push({ material, baseOpacity })
      })
    }
  })

  object.userData.opacityEntries = opacityEntries
}

function setOpacity(object: THREE.Object3D, opacity: number) {
  const boundedOpacity = THREE.MathUtils.clamp(opacity, 0, 1)
  object.visible = boundedOpacity > 0.01

  const previousOpacity = typeof object.userData.lastOpacity === "number" ? object.userData.lastOpacity : -1
  if (Math.abs(previousOpacity - boundedOpacity) < 0.004) return
  object.userData.lastOpacity = boundedOpacity

  const opacityEntries = object.userData.opacityEntries as { material: THREE.Material; baseOpacity: number }[] | undefined
  const entries = opacityEntries ?? []

  entries.forEach(({ material, baseOpacity }) => {
    const nextOpacity = baseOpacity * boundedOpacity
    if (Math.abs(material.opacity - nextOpacity) < 0.004) return

    material.opacity = nextOpacity
    material.depthWrite = nextOpacity >= 0.995
  })
}

function disposeMaterial(material: THREE.Material | THREE.Material[], disposedMaterials: Set<THREE.Material>) {
  if (Array.isArray(material)) {
    material.forEach((item) => disposeMaterial(item, disposedMaterials))
    return
  }

  if (disposedMaterials.has(material)) return
  disposedMaterials.add(material)
  material.dispose()
}

function normalize(value: number, start: number, end: number) {
  if (start === end) return value >= end ? 1 : 0
  return THREE.MathUtils.clamp((value - start) / (end - start), 0, 1)
}

function smoothstep(value: number) {
  const x = THREE.MathUtils.clamp(value, 0, 1)
  return x * x * (3 - 2 * x)
}
