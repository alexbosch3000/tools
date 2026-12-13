// Three.js scene of the geocentric celestial sphere: Earth, horizon, ecliptic and zodiac, houses, bodies and aspects.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { SCENE_COLORS } from '../content/legend'
import type { Layers } from '../state/storage'
import { fitFov } from './camera'
import { circleLabelAnchors, DEG, differs, eclipticBasis, eclipticToEquatorial, emptiestLongitude, horizonBasis, v3 } from './geometry'
import { disposeTree, LineFactory } from './lines'
import type { SkyAspect } from './sceneAspects'
import { buildFarField, buildSphereShell, EARTH_R, fillEarth, fillEcliptic, fillEquator, fillHorizon, fillStars, R } from './skyLayers'
import { BodyLayer, type SkyBody } from './skyBodies'
import { fillAspects, fillHouses } from './skyOverlays'
import { makeLabel } from './textures'

export type { SkyBody }
export type SkyFrame = 'sky' | 'local'
export type SkyView = 'overview' | 'ecliptic' | 'observer'

export interface SkySceneState {
  utcMs: number
  gast: number
  /** Local apparent sidereal time, degrees. */
  lst: number
  latitude: number
  longitude: number
  obliquity: number
  bodies: SkyBody[]
  cusps: number[] | null
  angles: { asc: number; mc: number } | null
  aspects: SkyAspect[]
  layers: Layers
  frame: SkyFrame
  latitudeScale: number
  selected: string | null
}

/** Pixels the picture is lowered, to clear the toolbar over the canvas. */
const TOOLBAR_SHIFT = 22

export class SkyScene {
  onHover: ((id: string | null, x: number, y: number) => void) | null = null
  onSelect: ((id: string | null) => void) | null = null

  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.005, 3000)
  private readonly controls: OrbitControls
  private readonly world = new THREE.Group()
  private readonly ecliptic = new THREE.Group()
  private readonly eclipticStatic = new THREE.Group()
  private readonly houses = new THREE.Group()
  private readonly aspects = new THREE.Group()
  private readonly horizon = new THREE.Group()
  private readonly equator = new THREE.Group()
  private readonly earthPivot = new THREE.Group()
  private readonly stars = new THREE.Group()
  private readonly farField: THREE.Points
  private readonly sunLight = new THREE.DirectionalLight('#fff6e0', 2.4)
  private readonly bodyLayer: BodyLayer
  private readonly lines = new LineFactory()
  private readonly resizeObserver: ResizeObserver
  /** Field of view of the current preset on a landscape viewport. */
  private baseFov = 45
  private readonly raycaster = new THREE.Raycaster()
  /** Names of the great circles, placed in the equatorial frame clear of the bodies at each update. */
  private readonly equatorLabel = makeLabel('Équateur céleste', SCENE_COLORS.equator, 0.028, { bold: true, overlay: true })
  private readonly eclipticLabel = makeLabel('Écliptique', SCENE_COLORS.ecliptic, 0.03, { bold: true, overlay: true })
  private readonly horizonLabel = makeLabel('Horizon', SCENE_COLORS.horizon, 0.03, { bold: true, overlay: true })
  private readonly meridianLabel = makeLabel('Méridien', SCENE_COLORS.meridian, 0.03, { bold: true, overlay: true })
  /** Name sprites of the bright stars, hidden where they would sit under the name of a circle. */
  private starLabels: THREE.Sprite[] = []
  private horizonDisc!: THREE.Mesh
  private meridian!: THREE.Group
  private observerMarker!: THREE.Mesh
  private state: SkySceneState | null = null
  private builtObliquity = NaN
  private starsEpochMs = NaN
  private housesKey = ''
  private aspectsKey = ''
  private view: SkyView = 'overview'
  private frameId = 0
  private pointerDown: { x: number; y: number } | null = null
  private hovered: string | null = null
  private width = 1
  private height = 1

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setClearColor('#070d19')
    this.renderer.domElement.className = 'scene-canvas'
    container.appendChild(this.renderer.domElement)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.minDistance = 3
    this.controls.maxDistance = 60
    this.controls.addEventListener('change', () => this.requestRender())

    this.world.matrixAutoUpdate = false
    this.ecliptic.matrixAutoUpdate = false
    this.horizon.matrixAutoUpdate = false
    this.scene.add(this.world)
    this.bodyLayer = new BodyLayer(this.world, this.lines)
    this.world.add(this.ecliptic, this.horizon, this.equator, this.earthPivot, this.stars, this.sunLight)
    this.world.add(this.eclipticLabel, this.horizonLabel, this.meridianLabel)
    this.ecliptic.add(this.eclipticStatic, this.houses, this.aspects)
    this.scene.add(new THREE.AmbientLight('#8aa4c8', 0.55))

    this.farField = buildFarField()
    this.scene.add(this.farField)
    this.world.add(buildSphereShell())
    fillEquator(this.equator, this.lines, this.equatorLabel)
    const horizon = fillHorizon(this.horizon, this.lines)
    this.horizonDisc = horizon.disc
    this.meridian = horizon.meridian
    this.observerMarker = fillEarth(this.earthPivot, this.lines)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
    this.setView('overview')
    this.bindPointer()
  }

  update(state: SkySceneState): void {
    this.state = state
    const frame = this.view === 'observer' ? 'local' : state.frame
    const { e, n, u } = horizonBasis(state.lst, state.latitude)
    const m = new THREE.Matrix4()
    if (frame === 'sky') m.set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1)
    else m.set(e.x, e.y, e.z, 0, u.x, u.y, u.z, 0, -n.x, -n.y, -n.z, 0, 0, 0, 0, 1)
    this.world.matrix.copy(m)
    this.world.matrixWorldNeedsUpdate = true

    this.horizon.matrix.makeBasis(e, n, u)
    this.horizon.matrixWorldNeedsUpdate = true
    this.earthPivot.rotation.z = state.gast * DEG
    this.observerMarker.position.copy(
      v3(Math.cos(state.latitude * DEG) * Math.cos(state.longitude * DEG), Math.cos(state.latitude * DEG) * Math.sin(state.longitude * DEG), Math.sin(state.latitude * DEG))
        .multiplyScalar(EARTH_R * 1.01),
    )

    if (differs(this.builtObliquity, state.obliquity, 0.001)) this.rebuildEcliptic(state.obliquity)
    if (differs(this.starsEpochMs, state.utcMs, 365 * 86400000)) this.rebuildStars(state.utcMs)

    const sun = state.bodies.find((b) => b.id === 'sun')
    if (sun) this.sunLight.position.copy(eclipticToEquatorial(sun.lon, 0, state.obliquity).multiplyScalar(50))

    const layers = state.layers
    const observer = this.view === 'observer'
    this.stars.visible = layers.stars
    this.farField.visible = layers.stars && !observer
    this.eclipticStatic.visible = layers.ecliptic
    this.equator.visible = layers.equator
    this.horizon.visible = layers.horizon || observer
    this.meridian.visible = layers.meridian
    this.earthPivot.visible = layers.earth && !observer
    const disc = this.horizonDisc.material as THREE.MeshBasicMaterial
    disc.opacity = observer ? 0.92 : 0.14
    disc.color.set(observer ? '#14261c' : '#4199e5')
    disc.depthWrite = observer

    this.updateCircleLabels(state)
    this.updateHouses(state)
    this.updateAspects(state)
    this.bodyLayer.update(state.bodies, {
      obliquity: state.obliquity, latitudeScale: state.latitudeScale, selected: state.selected, observer, zenith: u,
      projections: state.layers.projections && state.layers.ecliptic,
    })
    this.requestRender()
  }

  setView(view: SkyView): void {
    this.view = view
    const observer = view === 'observer'
    this.controls.enableZoom = !observer
    this.controls.enablePan = !observer
    this.baseFov = observer ? 70 : 45
    this.camera.fov = fitFov(this.baseFov, this.camera.aspect)
    this.applyViewOffset()
    if (observer) {
      // Look-around from the observer: the camera orbits a target a hair away, facing the south horizon.
      this.controls.minDistance = 0.01
      this.controls.maxDistance = 0.01
      this.controls.target.set(0, 0.4, 0)
      this.camera.position.set(0, 0.4, -0.01)
    } else {
      this.controls.minDistance = 3
      this.controls.maxDistance = 60
      this.controls.target.set(0, 0, 0)
      if (view === 'ecliptic') {
        const pole = eclipticToEquatorial(0, 90, this.state?.obliquity ?? 23.44).applyMatrix4(this.world.matrix)
        this.camera.position.copy(pole.multiplyScalar(31)).add(v3(0.01, 0, 0.01))
      } else {
        this.camera.position.set(19, 11, 25)
      }
    }
    this.camera.lookAt(this.controls.target)
    this.controls.update()
    if (this.state) this.update(this.state)
    this.requestRender()
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    disposeTree(this.scene)
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private requestRender(): void {
    if (!this.frameId) this.frameId = requestAnimationFrame(this.loop)
  }

  /** Hides the star names that overlap the name of a circle, in screen space, so that the circle names stay legible. */
  private declutter(): void {
    const names = [this.equatorLabel, this.eclipticLabel, this.horizonLabel, this.meridianLabel].filter((l) => l.visible)
    this.scene.updateMatrixWorld()
    const point = new THREE.Vector3()
    const box = (sprite: THREE.Sprite) => {
      sprite.getWorldPosition(point).project(this.camera)
      return { x: point.x, y: point.y, w: (2 * sprite.scale.x) / this.camera.aspect, h: 2 * sprite.scale.y }
    }
    const boxes = names.map(box)
    for (const label of this.starLabels) {
      const b = box(label)
      label.visible = !boxes.some((o) => Math.abs(o.x - b.x) < (o.w + b.w) / 2 && Math.abs(o.y - b.y) < (o.h + b.h) / 2)
    }
  }

  private readonly loop = () => {
    this.frameId = 0
    const moving = this.controls.update()
    this.declutter()
    this.renderer.render(this.scene, this.camera)
    if (moving) this.requestRender()
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.width = width
    this.height = height
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.fov = fitFov(this.baseFov, this.camera.aspect)
    this.applyViewOffset()
    this.lines.resize(width, height)
    this.requestRender()
  }

  /** Shifts the picture below the toolbar that overlays the top of the canvas, without moving the orbit centre. */
  private applyViewOffset(): void {
    if (this.view === 'observer') this.camera.clearViewOffset()
    else this.camera.setViewOffset(this.width, this.height, 0, -TOOLBAR_SHIFT, this.width, this.height)
    this.camera.updateProjectionMatrix()
  }

  /** The ecliptic frame is tilted by the obliquity of the date; everything drawn in its plane follows. */
  private rebuildEcliptic(obliquity: number): void {
    this.builtObliquity = obliquity
    const { x, y, z } = eclipticBasis(obliquity)
    this.ecliptic.matrix.makeBasis(x, y, z)
    this.ecliptic.matrixWorldNeedsUpdate = true
    this.lines.clear(this.eclipticStatic)
    fillEcliptic(this.eclipticStatic, this.lines)
  }

  private rebuildStars(utcMs: number): void {
    this.starsEpochMs = utcMs
    this.lines.clear(this.stars)
    this.starLabels = fillStars(this.stars, utcMs)
  }

  private updateCircleLabels(state: SkySceneState): void {
    const layers = state.layers
    const direction = (lon: number, lat = 0) => eclipticToEquatorial(lon, lat, state.obliquity)
    const bodyDirections = state.bodies.map((b) => direction(b.lon, Math.max(-80, Math.min(80, b.lat * state.latitudeScale))))
    const angleDirections = state.angles ? [state.angles.asc, state.angles.asc + 180, state.angles.mc, state.angles.mc + 180].map((l) => direction(l)) : []
    const anchors = circleLabelAnchors(state.lst, state.latitude, [...bodyDirections, ...angleDirections])
    this.equatorLabel.position.copy(anchors.equator).multiplyScalar(R * 1.04)
    this.horizonLabel.position.copy(anchors.horizon).multiplyScalar(R * 1.04)
    this.meridianLabel.position.copy(anchors.meridian).multiplyScalar(R * 1.04)
    const lons = [...state.bodies.map((b) => b.lon), ...(state.angles ? [state.angles.asc, state.angles.asc + 180, state.angles.mc, state.angles.mc + 180] : [])]
    this.eclipticLabel.position.copy(eclipticToEquatorial(emptiestLongitude(lons), 0, state.obliquity)).multiplyScalar(R * 1.24)
    this.eclipticLabel.visible = layers.ecliptic
    this.horizonLabel.visible = this.horizon.visible
    this.meridianLabel.visible = this.horizon.visible && layers.meridian
  }

  private updateHouses(state: SkySceneState): void {
    const key = `${state.cusps?.map((c) => c.toFixed(2)).join()}|${state.angles?.asc.toFixed(2)}|${state.angles?.mc.toFixed(2)}`
    if (key === this.housesKey) return
    this.housesKey = key
    fillHouses(this.houses, this.lines, state.cusps, state.angles)
  }

  private updateAspects(state: SkySceneState): void {
    const position = new Map<string, number>(state.bodies.map((b) => [b.id, b.lon]))
    if (state.angles) {
      position.set('asc', state.angles.asc)
      position.set('mc', state.angles.mc)
    }
    const key = state.aspects.map((a) => `${a.a}${a.b}${a.strength.toFixed(2)}${position.get(a.a)?.toFixed(1)}${position.get(a.b)?.toFixed(1)}`).join()
    if (key === this.aspectsKey) return
    this.aspectsKey = key
    fillAspects(this.aspects, this.lines, state.aspects, position)
  }

  private bindPointer(): void {
    const canvas = this.renderer.domElement
    const pick = (event: PointerEvent): string | null => {
      const rect = canvas.getBoundingClientRect()
      const ndc = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
      this.raycaster.setFromCamera(ndc, this.camera)
      const [first] = this.raycaster.intersectObjects(this.bodyLayer.hitTargets(), false)
      return (first?.object.userData.bodyId as string | undefined) ?? null
    }
    canvas.addEventListener('pointerdown', (e) => { this.pointerDown = { x: e.clientX, y: e.clientY } })
    canvas.addEventListener('pointermove', (e) => {
      if (e.buttons) return
      const id = pick(e)
      if (id !== this.hovered || id) {
        this.hovered = id
        canvas.style.cursor = id ? 'pointer' : ''
        this.onHover?.(id, e.clientX, e.clientY)
      }
    })
    canvas.addEventListener('pointerleave', () => {
      this.hovered = null
      this.onHover?.(null, 0, 0)
    })
    canvas.addEventListener('pointerup', (e) => {
      const down = this.pointerDown
      this.pointerDown = null
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return
      this.onSelect?.(pick(e))
    })
  }
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}
