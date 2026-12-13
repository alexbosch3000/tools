// Three.js scene of the geocentric celestial sphere: Earth, horizon, ecliptic and zodiac, houses, bodies and aspects.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import * as Astro from 'astronomy-engine'
import { ELEMENTS, SIGNS } from '../astro/zodiac'
import { QUADRANT_COLORS, SCENE_COLORS } from '../content/legend'
import type { Layers } from '../state/storage'
import { fitFov } from './camera'
import { circle, circleLabelAnchors, DEG, differs, eclipticBasis, eclipticToEquatorial, emptiestLongitude, horizonBasis, onPlane, v3 } from './geometry'
import type { SkyAspect } from './sceneAspects'
import { BRIGHT_STARS } from './stars'
import { getEarthTexture, makeLabel } from './textures'

export interface SkyBody {
  id: string
  lon: number
  lat: number
  color: string
  glyph: string
  size: number
}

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

const R = 10
const EARTH_R = 1.35
/** Pixels the picture is lowered, to clear the toolbar over the canvas. */
const TOOLBAR_SHIFT = 22

function disposeTree(object: THREE.Object3D) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh
    mesh.geometry?.dispose()
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(material)) material.forEach((m) => m.dispose())
    else material?.dispose()
  })
}

let glowTexture: THREE.CanvasTexture | null = null
function getGlowTexture(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.35)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  glowTexture = new THREE.CanvasTexture(canvas)
  return glowTexture
}

interface BodyObjects {
  group: THREE.Group
  mesh: THREE.Mesh
  glow: THREE.Sprite
  label: THREE.Sprite
  projection: THREE.Line
  ray: THREE.Line
  hit: THREE.Mesh
}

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
  private readonly bodies = new Map<string, BodyObjects>()
  private readonly lineMaterials = new Set<LineMaterial>()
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
    this.world.add(this.ecliptic, this.horizon, this.equator, this.earthPivot, this.stars, this.sunLight)
    this.world.add(this.eclipticLabel, this.horizonLabel, this.meridianLabel)
    this.ecliptic.add(this.eclipticStatic, this.houses, this.aspects)
    this.scene.add(new THREE.AmbientLight('#8aa4c8', 0.55))

    this.farField = this.buildFarField()
    this.scene.add(this.farField)
    this.buildSphereShell()
    this.buildEquator()
    this.buildHorizon()
    this.buildEarth()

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

    if (differs(this.builtObliquity, state.obliquity, 0.001)) this.buildEcliptic(state.obliquity)
    if (differs(this.starsEpochMs, state.utcMs, 365 * 86400000)) this.buildStars(state.utcMs)

    const sun = state.bodies.find((b) => b.id === 'sun')
    if (sun) this.sunLight.position.copy(eclipticToEquatorial(sun.lon, 0, state.obliquity).multiplyScalar(50))

    const layers = state.layers
    const observer = this.view === 'observer'
    this.stars.visible = layers.stars
    this.farField.visible = layers.stars && !observer
    this.eclipticStatic.visible = layers.ecliptic
    this.equator.visible = layers.equator
    this.horizon.visible = layers.horizon || observer
    this.horizon.getObjectByName('meridian')!.visible = layers.meridian
    this.earthPivot.visible = layers.earth && !observer
    const disc = this.horizonDisc.material as THREE.MeshBasicMaterial
    disc.opacity = observer ? 0.92 : 0.14
    disc.color.set(observer ? '#14261c' : '#4199e5')
    disc.depthWrite = observer

    this.updateCircleLabels(state)
    this.updateHouses(state)
    this.updateAspects(state)
    this.updateBodies(state, u)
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
    for (const m of this.lineMaterials) m.resolution.set(width, height)
    this.requestRender()
  }

  /** Shifts the picture below the toolbar that overlays the top of the canvas, without moving the orbit centre. */
  private applyViewOffset(): void {
    if (this.view === 'observer') this.camera.clearViewOffset()
    else this.camera.setViewOffset(this.width, this.height, 0, -TOOLBAR_SHIFT, this.width, this.height)
    this.camera.updateProjectionMatrix()
  }

  private fatLine(points: THREE.Vector3[], color: string, width: number, opacity = 1, dashed = false): Line2 {
    const geometry = new LineGeometry()
    geometry.setPositions(points.flatMap((p) => [p.x, p.y, p.z]))
    const material = new LineMaterial({
      color, linewidth: width, transparent: opacity < 1, opacity, dashed, dashSize: 0.25, gapSize: 0.18, depthWrite: opacity >= 1,
    })
    material.resolution.set(this.width, this.height)
    this.lineMaterials.add(material)
    const line = new Line2(geometry, material)
    line.computeLineDistances()
    return line
  }

  private thinLine(points: THREE.Vector3[], color: string, opacity = 1, dashed = false): THREE.Line {
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = dashed
      ? new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.18, gapSize: 0.14 })
      : new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })
    const line = new THREE.Line(geometry, material)
    if (dashed) line.computeLineDistances()
    return line
  }

  /** Removes and disposes the children of a dynamic group, forgetting their line materials. */
  private clearGroup(group: THREE.Group): void {
    for (const child of [...group.children]) {
      child.traverse((c) => {
        const material = (c as THREE.Mesh).material
        if (material instanceof LineMaterial) this.lineMaterials.delete(material)
      })
      disposeTree(child)
      group.remove(child)
    }
  }

  private buildFarField(): THREE.Points {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const positions: number[] = []
    for (let i = 0; i < 1800; i++) {
      const z = 2 * random() - 1
      const a = 2 * Math.PI * random()
      const r = Math.sqrt(1 - z * z) * 900
      positions.push(r * Math.cos(a), z * 900, r * Math.sin(a))
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    return new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#56627a', size: 1.2, sizeAttenuation: false }))
  }

  private buildSphereShell(): void {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(R, 48, 32),
      new THREE.MeshBasicMaterial({ color: '#3d5a86', transparent: true, opacity: 0.06, side: THREE.BackSide, depthWrite: false }),
    )
    this.world.add(shell)
  }

  private buildEquator(): void {
    this.equator.add(this.fatLine(circle(R), SCENE_COLORS.equator, 1.8, 0.85))
    this.equator.add(this.thinLine([v3(0, 0, -R * 1.1), v3(0, 0, R * 1.1)], SCENE_COLORS.equator, 0.6, true))
    const north = makeLabel('Pôle Nord céleste', SCENE_COLORS.equator, 0.026)
    north.position.set(0, 0, R * 1.15)
    this.equator.add(north)
    this.equator.add(this.equatorLabel)
  }

  private buildHorizon(): void {
    this.horizonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(R, 96),
      new THREE.MeshBasicMaterial({ color: '#4199e5', transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
    )
    this.horizon.add(this.horizonDisc)
    this.horizon.add(this.fatLine(circle(R), SCENE_COLORS.horizon, 2.4))
    const meridian = new THREE.Group()
    meridian.name = 'meridian'
    meridian.add(this.fatLine(circle(R).map((p) => v3(0, p.x, p.y)), SCENE_COLORS.meridian, 2, 0.95))
    this.horizon.add(meridian)
    const cardinals: [string, THREE.Vector3][] = [
      ['N', v3(0, R * 1.07, 0)], ['E', v3(R * 1.07, 0, 0)], ['S', v3(0, -R * 1.07, 0)], ['O', v3(-R * 1.07, 0, 0)],
    ]
    for (const [text, position] of cardinals) {
      const label = makeLabel(text, SCENE_COLORS.horizonAngles, 0.04, { bold: true })
      label.position.copy(position)
      this.horizon.add(label)
    }
    const zenith = makeLabel('Zénith', SCENE_COLORS.horizonAngles, 0.028)
    zenith.position.set(0, 0, R * 1.06)
    this.horizon.add(zenith)
    this.horizon.add(this.thinLine([v3(0, 0, EARTH_R), v3(0, 0, R)], SCENE_COLORS.horizonAngles, 0.5, true))
  }

  private buildEarth(): void {
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R, 64, 48),
      new THREE.MeshStandardMaterial({ map: getEarthTexture(), roughness: 0.9, metalness: 0 }),
    )
    earth.rotation.x = Math.PI / 2
    this.earthPivot.add(earth)
    this.observerMarker = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: SCENE_COLORS.earthMarker }))
    this.earthPivot.add(this.observerMarker)
    this.earthPivot.add(this.thinLine([v3(0, 0, -EARTH_R * 1.6), v3(0, 0, EARTH_R * 1.6)], '#a2bddc', 0.7))
  }

  private buildEcliptic(obliquity: number): void {
    this.builtObliquity = obliquity
    const { x, y, z } = eclipticBasis(obliquity)
    this.ecliptic.matrix.makeBasis(x, y, z)
    this.ecliptic.matrixWorldNeedsUpdate = true
    this.clearGroup(this.eclipticStatic)
    const g = this.eclipticStatic
    g.add(new THREE.Mesh(
      new THREE.CircleGeometry(R, 96),
      new THREE.MeshBasicMaterial({ color: SCENE_COLORS.ecliptic, transparent: true, opacity: 0.04, side: THREE.DoubleSide, depthWrite: false }),
    ))
    g.add(this.fatLine(circle(R), SCENE_COLORS.ecliptic, 2.8))
    SIGNS.forEach((sign, i) => {
      g.add(this.fatLine(circle(R * 1.035, i * 30 + 0.6, i * 30 + 29.4, 24), ELEMENTS[sign.element].color, 5, 0.85))
      g.add(this.thinLine([onPlane(i * 30, R * 0.97), onPlane(i * 30, R * 1.07)], SCENE_COLORS.ecliptic, 0.9))
      const label = makeLabel(sign.glyph, ELEMENTS[sign.element].color, 0.045, { bold: true })
      label.position.copy(onPlane(i * 30 + 15, R * 1.13))
      g.add(label)
    })
    for (let lon = 0; lon < 360; lon += 10) {
      if (lon % 30) g.add(this.thinLine([onPlane(lon, R * 0.99), onPlane(lon, R * 1.02)], SCENE_COLORS.ecliptic, 0.6))
    }
  }

  private buildStars(utcMs: number): void {
    this.starsEpochMs = utcMs
    this.clearGroup(this.stars)
    this.starLabels = []
    const rotation = Astro.Rotation_EQJ_EQD(Astro.MakeTime(new Date(utcMs)))
    const bright: number[] = []
    const faint: number[] = []
    for (const star of BRIGHT_STARS) {
      const ra = star.ra * 15 * DEG
      const dec = star.dec * DEG
      const j2000 = new Astro.Vector(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec), Astro.MakeTime(new Date(utcMs)))
      const p = Astro.RotateVector(rotation, j2000)
      const position = v3(p.x, p.y, p.z).multiplyScalar(R)
      ;(star.mag < 1 ? bright : faint).push(position.x, position.y, position.z)
      if (star.label) {
        const label = makeLabel(star.name, '#8e9bb3', 0.022)
        label.position.copy(position.clone().multiplyScalar(1.03))
        this.stars.add(label)
        this.starLabels.push(label)
      }
    }
    for (const [positions, size] of [[bright, 5], [faint, 3]] as const) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      this.stars.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: SCENE_COLORS.stars, size, sizeAttenuation: false })))
    }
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
    this.clearGroup(this.houses)
    if (state.cusps) {
      state.cusps.forEach((cusp, i) => {
        const next = state.cusps![(i + 1) % 12]
        const width = (((next - cusp) % 360) + 360) % 360
        const sector = new THREE.Mesh(
          new THREE.CircleGeometry(R * 0.995, Math.max(4, Math.round(width / 3)), cusp * DEG, width * DEG),
          new THREE.MeshBasicMaterial({
            color: QUADRANT_COLORS[Math.floor(i / 3)], transparent: true, opacity: i % 2 ? 0.07 : 0.13,
            side: THREE.DoubleSide, depthWrite: false,
          }),
        )
        this.houses.add(sector)
        this.houses.add(this.thinLine([v3(0, 0, 0), onPlane(cusp, R)], QUADRANT_COLORS[Math.floor(i / 3)], 0.55))
        const label = makeLabel(String(i + 1), '#d9e3f2', 0.03, { bold: true })
        label.position.copy(onPlane(cusp + width / 2, R * 0.8))
        this.houses.add(label)
      })
    }
    if (state.angles) {
      const angles: [string, number, string][] = [
        ['AS', state.angles.asc, SCENE_COLORS.horizonAngles], ['DS', state.angles.asc + 180, SCENE_COLORS.horizonAngles],
        ['MC', state.angles.mc, SCENE_COLORS.meridianAngles], ['FC', state.angles.mc + 180, SCENE_COLORS.meridianAngles],
      ]
      for (const [text, lon, color] of angles) {
        this.houses.add(this.fatLine([v3(0, 0, 0), onPlane(lon, R * 1.08)], color, text === 'AS' || text === 'MC' ? 2.4 : 1.4, 0.9))
        const label = makeLabel(text, color, 0.036, { bold: true, overlay: true })
        label.position.copy(onPlane(lon, R * 1.22))
        this.houses.add(label)
      }
    }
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
    this.clearGroup(this.aspects)
    for (const a of state.aspects) {
      const la = position.get(a.a)
      const lb = position.get(a.b)
      if (la === undefined || lb === undefined) continue
      // Thicker and more opaque as the orb closes, like the wheel; minor aspects are dashed.
      const width = (a.major ? 1.2 : 0.9) + 1.6 * a.strength
      this.aspects.add(this.fatLine([onPlane(la, R * 0.985), onPlane(lb, R * 0.985)], a.color, width, 0.45 + 0.5 * a.strength, !a.major))
    }
  }

  private bodyObjects(body: SkyBody): BodyObjects {
    let objects = this.bodies.get(body.id)
    if (objects) return objects
    const group = new THREE.Group()
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22 * body.size, 24, 16), new THREE.MeshBasicMaterial({ color: body.color }))
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: getGlowTexture(), color: body.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    glow.scale.setScalar(1.6 * body.size)
    const label = makeLabel(body.glyph, body.color, 0.05, { bold: true })
    const projection = this.thinLine([v3(0, 0, 0), v3(0, 0, 1)], body.color, 0.8, true)
    const ray = this.thinLine([v3(0, 0, 0), v3(0, 0, 1)], body.color, 0.45)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
    hit.userData.bodyId = body.id
    group.add(mesh, glow, label, hit)
    this.world.add(group, projection, ray)
    objects = { group, mesh, glow, label, projection, ray, hit }
    this.bodies.set(body.id, objects)
    return objects
  }

  /** `zenith` (equatorial) orients the labels: radially outward from outside, towards the zenith from the observer. */
  private updateBodies(state: SkySceneState, zenith: THREE.Vector3): void {
    const present = new Set(state.bodies.map((b) => b.id))
    for (const [id, objects] of this.bodies) {
      const visible = present.has(id)
      objects.group.visible = visible
      objects.projection.visible = visible
      objects.ray.visible = visible
    }
    for (const body of state.bodies) {
      const o = this.bodyObjects(body)
      const lat = Math.max(-80, Math.min(80, body.lat * state.latitudeScale))
      const direction = eclipticToEquatorial(body.lon, lat, state.obliquity)
      const position = direction.clone().multiplyScalar(R)
      o.group.position.copy(position)
      if (this.view === 'observer') {
        // Seen from the centre, a radial offset would hide the label behind the body: shift it towards the zenith.
        const up = zenith.clone().addScaledVector(direction, -zenith.dot(direction))
        o.label.position.copy(up.lengthSq() > 1e-6 ? up.normalize().multiplyScalar(0.7) : v3(0, 0, 0.7))
      } else {
        o.label.position.copy(direction.clone().multiplyScalar(0.75))
      }
      const selected = state.selected === body.id
      o.mesh.scale.setScalar(selected ? 1.7 : 1)
      o.glow.scale.setScalar((selected ? 2.6 : 1.6) * body.size)

      const foot = eclipticToEquatorial(body.lon, 0, state.obliquity).multiplyScalar(R)
      o.projection.geometry.setFromPoints([position, foot])
      o.projection.computeLineDistances()
      o.projection.visible = state.layers.projections && state.layers.ecliptic && Math.abs(lat) > 0.3
      o.ray.geometry.setFromPoints([v3(0, 0, 0), position])
      o.ray.visible = selected
    }
  }

  private bindPointer(): void {
    const canvas = this.renderer.domElement
    const pick = (event: PointerEvent): string | null => {
      const rect = canvas.getBoundingClientRect()
      const ndc = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
      this.raycaster.setFromCamera(ndc, this.camera)
      const hits = [...this.bodies.values()].filter((o) => o.group.visible).map((o) => o.hit)
      const [first] = this.raycaster.intersectObjects(hits, false)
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
