import { memo, useEffect, useRef, type MutableRefObject } from "react"
import * as THREE from "three"

interface PrototypingWorkflowSceneProps {
  progressRef: MutableRefObject<number>
  accent: string
}

interface RevealBatch {
  group: THREE.Object3D
  stage: number
  basePosition: THREE.Vector3
  lift: number
  maxOpacity: number
  hideAfterStage?: number
  revealHalfSpan?: number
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
}

const FINAL_STAGE = 5
const VISUAL_PROGRESS_LEAD = 0.22
const OPAQUE_OPACITY_THRESHOLD = 0.94
const PROTOTYPE_PALETTE = {
  ground: 0x0c0f10,
  grid: 0x2d3636,
  sheet: 0xd8ddd9,
  graphite: 0x394241,
  metal: 0x8e9894,
  darkMetal: 0x596360,
  carbon: 0x202928,
  amber: 0xa27a36,
  red: 0x8f3a34,
  blue: 0x547d91,
  green: 0x6f8661,
  ghost: 0xc6ccc7
} as const
const CAMERA_FRAMES: readonly CameraFrame[] = [
  {
    position: [6.8, 4.4, 7.1],
    target: [-0.4, 0.86, -0.1],
    rootRotationY: -0.46,
    fov: 41
  },
  {
    position: [5.8, 3.62, 5.8],
    target: [0, 0.9, -0.05],
    rootRotationY: -0.32,
    fov: 35
  },
  {
    position: [5.3, 3.25, 5.2],
    target: [0.1, 0.85, -0.02],
    rootRotationY: -0.12,
    fov: 32
  },
  {
    position: [4.6, 2.82, 4.15],
    target: [0.14, 0.78, -0.02],
    rootRotationY: 0.08,
    fov: 29
  },
  {
    position: [5.1, 3.08, 4.75],
    target: [0.1, 0.86, -0.08],
    rootRotationY: 0.26,
    fov: 31
  },
  {
    position: [6.7, 4.1, 6.45],
    target: [0.12, 0.82, -0.04],
    rootRotationY: 0.42,
    fov: 38
  }
]

export const PrototypingWorkflowScene = memo(function PrototypingWorkflowScene({
  progressRef,
  accent
}: PrototypingWorkflowSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100)

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.3))
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.shadowMap.enabled = false
    container.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xe5e7eb, 1.04))
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x101312, 0.58))

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.18)
    keyLight.position.set(5.4, 7.8, 5.8)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0x9fb7a8, 0.48)
    fillLight.position.set(-4.2, 3.6, -4.8)
    scene.add(fillLight)

    const accentColor = new THREE.Color(accent)
    const root = new THREE.Group()
    root.position.set(0.58, 0.28, 0)
    root.rotation.x = -0.08
    root.scale.setScalar(0.9)
    scene.add(root)

    const revealBatches: RevealBatch[] = []

    root.add(createGround(accentColor))
    addRevealBatch(revealBatches, root, createIntakeLayer(accentColor), 0, 0.18, 1, 1.55)
    addRevealBatch(revealBatches, root, createInterfaceLayer(accentColor), 1, 0.14, 1, 3.05)
    addRevealBatch(revealBatches, root, createConceptLayer(accentColor), 2, 0.16, 0.96, 3.55)
    addRevealBatch(revealBatches, root, createPrototypeLayer(accentColor), 3, 0.18, 1)
    addRevealBatch(revealBatches, root, createTestLayer(accentColor), 4, 0.16, 1)
    addRevealBatch(revealBatches, root, createHandoffLayer(accentColor), 5, 0.12, 1)

    let animationId = 0
    let isVisible = true
    let lastRenderedProgress = Number.NaN
    let disposed = false
    const cameraPosition = new THREE.Vector3()
    const cameraTarget = new THREE.Vector3()

    const renderFrame = () => {
      const stageProgress = THREE.MathUtils.clamp(progressRef.current + VISUAL_PROGRESS_LEAD, 0, FINAL_STAGE)
      if (Math.abs(stageProgress - lastRenderedProgress) < 0.007) return

      lastRenderedProgress = stageProgress
      applyCameraFrame(stageProgress, camera, root, cameraPosition, cameraTarget)

      revealBatches.forEach((batch) => {
        const halfSpan = batch.revealHalfSpan ?? 0.46
        const revealAmount = smoothstep(normalize(stageProgress, batch.stage - halfSpan, batch.stage + halfSpan))
        const holdAmount =
          typeof batch.hideAfterStage === "number"
            ? 1 - smoothstep(normalize(stageProgress, batch.hideAfterStage - 0.18, batch.hideAfterStage + 0.28))
            : 1
        const amount = revealAmount * holdAmount
        const previousAmount = typeof batch.group.userData.lastRevealAmount === "number" ? batch.group.userData.lastRevealAmount : -1

        if (Math.abs(previousAmount - amount) < 0.004) return

        batch.group.userData.lastRevealAmount = amount
        batch.group.position.copy(batch.basePosition)
        batch.group.position.y += (1 - amount) * batch.lift
        batch.group.scale.setScalar(THREE.MathUtils.lerp(0.985, 1, amount))
        setOpacity(batch.group, amount * batch.maxOpacity)
      })

      renderer.render(scene, camera)
    }

    const animate = () => {
      animationId = 0
      if (!isVisible || disposed) return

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

      root.position.x = aspect > 1.9 ? 0.72 : 0.48
      root.position.y = aspect > 1.9 ? 0.42 : 0.24
      root.scale.setScalar(aspect > 1.9 ? 0.96 : 0.88)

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
        if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.LineSegments) {
          if (object.geometry) geometries.add(object.geometry)
          disposeMaterial(object.material, materials)
        }
      })
      geometries.forEach((geometry) => geometry.dispose())
      materials.forEach((material) => material.dispose())
      renderer.dispose()
    }
  }, [accent, progressRef])

  return <div ref={containerRef} className="absolute inset-0" aria-hidden="true" />
})

function createGround(accentColor: THREE.Color) {
  const group = new THREE.Group()
  const groundMaterial = new THREE.MeshBasicMaterial({
    color: PROTOTYPE_PALETTE.ground,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  })
  groundMaterial.userData.baseOpacity = groundMaterial.opacity

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 6.4), groundMaterial)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.06
  group.add(ground)

  group.add(createGrid(8.8, 6.4, 20, 14, PROTOTYPE_PALETTE.grid, 0.34))
  group.add(createRectangleLine(0, 0, 4.6, 3.15, accentColor, 0.38, -0.035))
  group.add(createPolyline([[-2.3, -0.026, 0], [2.3, -0.026, 0]], PROTOTYPE_PALETTE.grid, 0.42))
  group.add(createPolyline([[0, -0.024, -1.58], [0, -0.024, 1.58]], PROTOTYPE_PALETTE.grid, 0.42))
  return group
}

function createIntakeLayer(accentColor: THREE.Color) {
  const group = new THREE.Group()
  const sheetMaterial = createBasicMaterial(PROTOTYPE_PALETTE.sheet, 0.82)
  const markMaterial = createBasicMaterial(PROTOTYPE_PALETTE.graphite, 0.48)
  const accentMaterial = createBasicMaterial(accentColor, 0.74)

  ;[-0.44, 0, 0.44].forEach((offset, index) => {
    const sheetGroup = new THREE.Group()
    const sheet = createBox([0.72, 0.92, 0.035], [0, 0, 0], sheetMaterial)
    sheetGroup.add(sheet)
    sheetGroup.add(createBox([0.48, 0.022, 0.012], [0, 0.22, 0.03], markMaterial))
    sheetGroup.add(createBox([0.36, 0.018, 0.012], [-0.06, 0.11, 0.03], markMaterial))
    sheetGroup.add(createBox([0.42, 0.018, 0.012], [0, 0.02, 0.03], markMaterial))
    sheetGroup.add(createBox([0.2, 0.018, 0.012], [-0.13, -0.09, 0.03], accentMaterial))
    sheetGroup.add(createBox([0.48, 0.018, 0.012], [0, -0.23, 0.03], markMaterial))
    sheetGroup.position.set(-2.22 + offset, 1.02 + index * 0.05, -1.36 + index * 0.16)
    sheetGroup.rotation.y = -0.62 + index * 0.1
    sheetGroup.rotation.z = -0.06 + index * 0.04
    group.add(sheetGroup)
  })

  const path = [
    [-1.48, 0.36, -0.92],
    [-0.84, 0.54, -0.62],
    [-0.42, 0.66, -0.3],
    [0.02, 0.7, -0.08]
  ] as const
  group.add(createPolyline(path, accentColor, 0.7))
  path.forEach((point) => {
    group.add(createSphere(point, 0.055, accentColor, 0.74))
  })

  prepareOpacity(group)
  return group
}

function createInterfaceLayer(accentColor: THREE.Color) {
  const group = new THREE.Group()
  group.add(createLineBox([0, 0.78, 0], [3.25, 1.7, 2.15], accentColor, 0.55))
  group.add(createLineBox([0.08, 0.58, -0.05], [2.15, 0.72, 1.18], PROTOTYPE_PALETTE.ghost, 0.28))

  const mountPoints = [
    [-1.34, 0.12, -0.84],
    [1.34, 0.12, -0.84],
    [-1.34, 0.12, 0.84],
    [1.34, 0.12, 0.84]
  ] as const
  mountPoints.forEach((point) => {
    const pad = createCylinder([point[0], point[1], point[2]], 0.12, 0.035, PROTOTYPE_PALETTE.metal, 0.78)
    group.add(pad)
    group.add(createSphere([point[0], point[1] + 0.06, point[2]], 0.04, accentColor, 0.88))
  })

  group.add(createVectorArrow([0.1, 1.82, -0.35], [0.1, 1.22, -0.35], PROTOTYPE_PALETTE.amber, 0.88))
  group.add(createVectorArrow([-1.75, 0.72, 0.02], [-1.16, 0.72, 0.02], PROTOTYPE_PALETTE.blue, 0.82))
  group.add(createVectorArrow([1.72, 0.86, 0.16], [1.15, 0.86, 0.16], PROTOTYPE_PALETTE.green, 0.82))

  prepareOpacity(group)
  return group
}

function createConceptLayer(accentColor: THREE.Color) {
  const group = new THREE.Group()
  const positions = [-1.45, 0, 1.45] as const

  positions.forEach((x, index) => {
    const concept = createConceptModule(accentColor, index)
    concept.position.set(x, 0.28, -0.32 + Math.abs(index - 1) * 0.18)
    concept.scale.setScalar(index === 1 ? 1.08 : 0.9)
    concept.rotation.y = (index - 1) * 0.22
    group.add(concept)
  })

  group.add(createPolyline([[-1.45, 0.08, 1.1], [0, 0.08, 1.34], [1.45, 0.08, 1.1]], accentColor, 0.46))
  group.add(createRectangleLine(0, -0.32, 1.44, 1.08, accentColor, 0.72, 0.08))

  prepareOpacity(group)
  return group
}

function createPrototypeLayer(accentColor: THREE.Color) {
  const group = new THREE.Group()
  const metal = createStandardMaterial(PROTOTYPE_PALETTE.metal, 1, 0.16, 0.48)
  const dark = createStandardMaterial(PROTOTYPE_PALETTE.darkMetal, 1, 0.18, 0.44)
  const carbon = createStandardMaterial(PROTOTYPE_PALETTE.carbon, 1, 0.12, 0.52)
  const accentMaterial = createStandardMaterial(accentColor, 0.92, 0.12, 0.42)

  addBoxWithEdges(group, [0, 0.16, 0], [2.35, 0.16, 1.24], metal, PROTOTYPE_PALETTE.carbon, 0.18)
  addBoxWithEdges(group, [-0.78, 0.42, 0], [0.18, 0.48, 1.14], dark, PROTOTYPE_PALETTE.carbon, 0.18)
  addBoxWithEdges(group, [0.78, 0.42, 0], [0.18, 0.48, 1.14], dark, PROTOTYPE_PALETTE.carbon, 0.18)
  addBoxWithEdges(group, [0, 0.46, 0], [0.9, 0.54, 0.62], carbon, PROTOTYPE_PALETTE.ghost, 0.14)
  addBoxWithEdges(group, [0, 0.8, -0.38], [0.62, 0.24, 0.28], dark, PROTOTYPE_PALETTE.ghost, 0.14)
  addBoxWithEdges(group, [0, 0.78, 0.42], [1.28, 0.11, 0.16], accentMaterial, PROTOTYPE_PALETTE.carbon, 0.22)
  addBoxWithEdges(group, [0, 1.02, 0.42], [0.12, 0.54, 0.12], metal, PROTOTYPE_PALETTE.carbon, 0.16)
  addBoxWithEdges(group, [0, 1.32, 0.42], [0.42, 0.16, 0.22], dark, PROTOTYPE_PALETTE.ghost, 0.16)

  ;[-0.86, -0.42, 0.42, 0.86].forEach((x) => {
    group.add(createCylinder([x, 0.28, -0.46], 0.055, 0.075, PROTOTYPE_PALETTE.carbon, 0.9))
    group.add(createCylinder([x, 0.28, 0.46], 0.055, 0.075, PROTOTYPE_PALETTE.carbon, 0.9))
  })

  group.add(createTubeRoute([[-0.94, 0.58, -0.46], [-0.44, 0.76, -0.46], [0.34, 0.76, -0.28], [0.82, 0.54, -0.28]], 0.025, PROTOTYPE_PALETTE.blue, 0.78))
  group.add(createTubeRoute([[-0.72, 0.52, 0.52], [-0.28, 0.66, 0.7], [0.42, 0.66, 0.62], [0.9, 0.5, 0.48]], 0.022, PROTOTYPE_PALETTE.green, 0.76))

  prepareOpacity(group)
  return group
}

function createTestLayer(accentColor: THREE.Color) {
  const group = new THREE.Group()
  group.add(createLineBox([0, 0.64, 0], [2.7, 1.18, 1.55], PROTOTYPE_PALETTE.ghost, 0.26))
  group.add(createVectorArrow([0, 1.98, -0.2], [0, 1.1, -0.2], PROTOTYPE_PALETTE.red, 0.9))
  group.add(createVectorArrow([-1.72, 0.72, 0.18], [-0.98, 0.72, 0.18], accentColor, 0.86))
  group.add(createVectorArrow([1.72, 0.72, -0.12], [0.98, 0.72, -0.12], PROTOTYPE_PALETTE.amber, 0.86))

  const sensorPoints = [
    [-0.48, 0.94, 0.44],
    [0.44, 0.94, 0.44],
    [-0.62, 0.46, -0.54],
    [0.62, 0.46, -0.54]
  ] as const

  sensorPoints.forEach((point, index) => {
    group.add(createSphere(point, 0.055, index < 2 ? accentColor : PROTOTYPE_PALETTE.blue, 0.92))
    group.add(createTubeRoute([point, [point[0] * 1.12, point[1] + 0.22, point[2] + 0.44]], 0.01, PROTOTYPE_PALETTE.ghost, 0.54))
  })

  ;[-0.38, 0, 0.38].forEach((x) => {
    group.add(createBox([0.28, 0.018, 0.07], [x, 0.88, 0.57], createBasicMaterial(accentColor, 0.82)))
  })

  group.add(createRectangleLine(0, 0, 3.18, 1.94, PROTOTYPE_PALETTE.amber, 0.32, 0.02))

  prepareOpacity(group)
  return group
}

function createHandoffLayer(accentColor: THREE.Color) {
  const group = new THREE.Group()
  const sheet = createBasicMaterial(PROTOTYPE_PALETTE.sheet, 0.76)
  const dark = createBasicMaterial(PROTOTYPE_PALETTE.graphite, 0.5)
  const crate = createStandardMaterial(0x4f5a55, 0.78, 0.08, 0.62)

  addBoxWithEdges(group, [2.05, 0.16, 0.72], [1.2, 0.18, 0.82], crate, PROTOTYPE_PALETTE.ghost, 0.14)
  addBoxWithEdges(group, [2.05, 0.56, 0.72], [1.05, 0.5, 0.62], crate, accentColor, 0.18)
  group.add(createLineBox([0, 0.54, 0], [2.52, 1.08, 1.38], accentColor, 0.5))

  ;[0, 0.09, 0.18].forEach((offset, index) => {
    const doc = new THREE.Group()
    doc.add(createBox([0.76, 0.035, 0.52], [0, 0, 0], sheet))
    doc.add(createBox([0.48, 0.012, 0.014], [0, 0.02, 0.275], dark))
    doc.add(createBox([0.32, 0.012, 0.014], [-0.08, -0.08, 0.275], dark))
    doc.position.set(-2.05 + offset, 0.34 + index * 0.05, 0.92 - index * 0.06)
    doc.rotation.y = 0.62
    doc.rotation.x = -0.16
    group.add(doc)
  })

  group.add(createPolyline([[-1.35, 0.08, -1.02], [1.35, 0.08, -1.02]], PROTOTYPE_PALETTE.ghost, 0.48))
  group.add(createPolyline([[1.52, 0.08, -0.72], [1.52, 0.08, 0.72]], PROTOTYPE_PALETTE.ghost, 0.48))
  group.add(createVectorArrow([-0.55, 0.18, -1.02], [-1.25, 0.18, -1.02], accentColor, 0.68))
  group.add(createVectorArrow([0.55, 0.18, -1.02], [1.25, 0.18, -1.02], accentColor, 0.68))

  prepareOpacity(group)
  return group
}

function createConceptModule(accentColor: THREE.Color, index: number) {
  const group = new THREE.Group()
  const baseColor = index === 1 ? PROTOTYPE_PALETTE.metal : PROTOTYPE_PALETTE.ghost
  const bodyColor = index === 1 ? PROTOTYPE_PALETTE.darkMetal : PROTOTYPE_PALETTE.graphite
  const base = createStandardMaterial(baseColor, index === 1 ? 0.86 : 0.48, 0.1, 0.56)
  const body = createStandardMaterial(bodyColor, index === 1 ? 0.9 : 0.52, 0.12, 0.5)
  const accent = createStandardMaterial(index === 1 ? accentColor : PROTOTYPE_PALETTE.ghost, index === 1 ? 0.88 : 0.34, 0.08, 0.46)

  addBoxWithEdges(group, [0, 0.08, 0], [0.92, 0.12, 0.58], base, PROTOTYPE_PALETTE.carbon, 0.12)
  addBoxWithEdges(group, [0, 0.28, 0], [0.54, 0.32, 0.36], body, PROTOTYPE_PALETTE.ghost, 0.11)

  if (index === 0) {
    addBoxWithEdges(group, [-0.36, 0.42, 0], [0.1, 0.38, 0.48], body, PROTOTYPE_PALETTE.ghost, 0.1)
    addBoxWithEdges(group, [0.36, 0.42, 0], [0.1, 0.38, 0.48], body, PROTOTYPE_PALETTE.ghost, 0.1)
  } else if (index === 1) {
    addBoxWithEdges(group, [0, 0.54, -0.17], [0.42, 0.2, 0.1], accent, PROTOTYPE_PALETTE.carbon, 0.14)
    addBoxWithEdges(group, [0, 0.54, 0.17], [0.42, 0.2, 0.1], accent, PROTOTYPE_PALETTE.carbon, 0.14)
  } else {
    group.add(createCylinder([0, 0.48, 0], 0.2, 0.32, bodyColor, 0.5))
  }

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
  revealHalfSpan?: number
) {
  prepareOpacity(group)
  parent.add(group)
  batches.push({
    group,
    stage,
    lift,
    maxOpacity,
    hideAfterStage,
    revealHalfSpan,
    basePosition: group.position.clone()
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
}

function createGrid(
  width: number,
  depth: number,
  columns: number,
  rows: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const vertices: number[] = []
  const minX = -width / 2
  const maxX = width / 2
  const minZ = -depth / 2
  const maxZ = depth / 2
  const y = -0.032

  for (let index = 0; index <= columns; index += 1) {
    const x = THREE.MathUtils.lerp(minX, maxX, index / columns)
    vertices.push(x, y, minZ, x, y, maxZ)
  }

  for (let index = 0; index <= rows; index += 1) {
    const z = THREE.MathUtils.lerp(minZ, maxZ, index / rows)
    vertices.push(minX, y, z, maxX, y, z)
  }

  return createLineSegments(vertices, color, opacity)
}

function createRectangleLine(
  x: number,
  z: number,
  width: number,
  depth: number,
  color: THREE.ColorRepresentation,
  opacity: number,
  y: number
) {
  const vertices: number[] = []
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
  return createLineSegments(vertices, color, opacity)
}

function createLineBox(
  center: readonly [number, number, number],
  size: readonly [number, number, number],
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const [cx, cy, cz] = center
  const [sx, sy, sz] = size.map((value) => value / 2) as [number, number, number]
  const corners = [
    [cx - sx, cy - sy, cz - sz],
    [cx + sx, cy - sy, cz - sz],
    [cx + sx, cy + sy, cz - sz],
    [cx - sx, cy + sy, cz - sz],
    [cx - sx, cy - sy, cz + sz],
    [cx + sx, cy - sy, cz + sz],
    [cx + sx, cy + sy, cz + sz],
    [cx - sx, cy + sy, cz + sz]
  ] as const
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7]
  ] as const
  const vertices: number[] = []
  edges.forEach(([start, end]) => {
    vertices.push(...corners[start], ...corners[end])
  })
  return createLineSegments(vertices, color, opacity)
}

function createLineSegments(vertices: number[], color: THREE.ColorRepresentation, opacity: number) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  })
  material.userData.baseOpacity = opacity
  return new THREE.LineSegments(geometry, material)
}

function createPolyline(
  points: readonly (readonly [number, number, number])[],
  color: THREE.ColorRepresentation,
  opacity: number
) {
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

function createVectorArrow(
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const group = new THREE.Group()
  const startPoint = new THREE.Vector3(...start)
  const endPoint = new THREE.Vector3(...end)
  const direction = endPoint.clone().sub(startPoint)
  const length = direction.length()

  if (length <= 0.001) return group

  const shaftEnd = startPoint.clone().addScaledVector(direction, Math.max(0.001, 1 - 0.13 / length))
  group.add(createCylinderBetween(startPoint, shaftEnd, 0.016, color, opacity))

  const coneMaterial = createStandardMaterial(color, opacity, 0.1, 0.42)
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 18), coneMaterial)
  cone.position.copy(endPoint)
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  cone.frustumCulled = false
  group.add(cone)
  return group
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

  const material = createStandardMaterial(color, opacity, 0.14, 0.42)
  const tube = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(18, points.length * 8), radius, 8, false), material)
  tube.frustumCulled = false
  return tube
}

function createCylinderBetween(
  startPoint: THREE.Vector3,
  endPoint: THREE.Vector3,
  radius: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const direction = endPoint.clone().sub(startPoint)
  const length = direction.length()
  const material = createStandardMaterial(color, opacity, 0.12, 0.46)
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 10), material)
  cylinder.position.copy(startPoint).add(endPoint).multiplyScalar(0.5)
  cylinder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  cylinder.frustumCulled = false
  return cylinder
}

function createSphere(
  point: readonly [number, number, number],
  radius: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const material = createStandardMaterial(color, opacity, 0.12, 0.38)
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 10), material)
  sphere.position.set(point[0], point[1], point[2])
  sphere.frustumCulled = false
  return sphere
}

function createCylinder(
  point: readonly [number, number, number],
  radius: number,
  height: number,
  color: THREE.ColorRepresentation,
  opacity: number
) {
  const material = createStandardMaterial(color, opacity, 0.16, 0.44)
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 22), material)
  cylinder.position.set(point[0], point[1], point[2])
  cylinder.frustumCulled = false
  return cylinder
}

function createBox(
  size: readonly [number, number, number],
  position: readonly [number, number, number],
  material: THREE.Material
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material.clone())
  mesh.position.set(position[0], position[1], position[2])
  mesh.frustumCulled = false
  return mesh
}

function addBoxWithEdges(
  group: THREE.Group,
  position: readonly [number, number, number],
  size: readonly [number, number, number],
  material: THREE.Material,
  edgeColor: THREE.ColorRepresentation,
  edgeOpacity: number
) {
  const mesh = createBox(size, position, material)
  group.add(mesh)
  const edges = createLocalEdges(mesh.geometry, edgeColor, edgeOpacity)
  edges.position.copy(mesh.position)
  group.add(edges)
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

function createStandardMaterial(
  color: THREE.ColorRepresentation,
  opacity: number,
  metalness: number,
  roughness: number
) {
  const finalOpacity = normalizeMaterialOpacity(opacity)
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    transparent: finalOpacity < 1,
    opacity: finalOpacity,
    depthWrite: finalOpacity >= 0.995
  })
  material.userData.baseOpacity = finalOpacity
  return material
}

function createBasicMaterial(color: THREE.ColorRepresentation, opacity: number) {
  const finalOpacity = normalizeMaterialOpacity(opacity)
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: finalOpacity < 1,
    opacity: finalOpacity,
    depthWrite: finalOpacity >= 0.995
  })
  material.userData.baseOpacity = finalOpacity
  return material
}

function normalizeMaterialOpacity(opacity: number) {
  return opacity >= OPAQUE_OPACITY_THRESHOLD ? 1 : opacity
}

function prepareOpacity(object: THREE.Object3D) {
  const opacityEntries: MaterialOpacityEntry[] = []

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

  const entries = object.userData.opacityEntries as MaterialOpacityEntry[] | undefined
  entries?.forEach(({ material, baseOpacity }) => {
    const nextOpacity = baseOpacity * boundedOpacity
    const shouldBeTransparent = nextOpacity < 0.995

    if (Math.abs(material.opacity - nextOpacity) >= 0.004) {
      material.opacity = nextOpacity
    }

    if (material.transparent !== shouldBeTransparent) {
      material.transparent = shouldBeTransparent
      material.needsUpdate = true
    }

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
}

function normalize(value: number, start: number, end: number) {
  if (start === end) return value >= end ? 1 : 0
  return THREE.MathUtils.clamp((value - start) / (end - start), 0, 1)
}

function smoothstep(value: number) {
  const x = THREE.MathUtils.clamp(value, 0, 1)
  return x * x * (3 - 2 * x)
}
