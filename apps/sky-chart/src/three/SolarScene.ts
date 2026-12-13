// Three.js heliocentric view: true-scale orbits, planets, and the lines of sight from the Earth onto the zodiac.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { BODIES, ELEMENTS, SIGNS, type PlanetId } from '../astro/zodiac'
import { SOLAR_COLORS } from '../content/legend'
import { geoMoonPosition, helioPosition, ORBITAL_PERIOD_DAYS, type HelioPosition } from '../astro/ephemeris'
import { fitFov } from './camera'
import { differs } from './geometry'
import { getEarthTexture, makeLabel } from './textures'

type OrbitingId = Exclude<PlanetId, 'sun' | 'moon'>
const ORBITING: readonly OrbitingId[] = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']

export type SolarPreset = 'inner' | 'outer'

export interface SolarBody {
  id: PlanetId
  color: string
  glyph: string
  retrograde: boolean
}

export interface SolarSceneState {
  utcMs: number
  /** Tropical longitude of date of the Sun, to align the zodiac ring (which follows the equinox) with J2000 coordinates. */
  sunLongitude: number
  bodies: SolarBody[]
  selected: string | null
}

/** Scene units per astronomical unit. */
const AU = 4
/** The Moon is drawn this many times farther from the Earth than it is, otherwise it would touch it. */
const MOON_EXAGGERATION = 60
const DAY_MS = 86400000

/** J2000 ecliptic coordinates (z towards the ecliptic north pole) to scene coordinates (y up). */
const toScene = (p: HelioPosition) => new THREE.Vector3(p.x * AU, p.z * AU, -p.y * AU)

export class SolarScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.01, 5000)
  private readonly controls: OrbitControls
  private readonly orbits = new THREE.Group()
  private readonly orbitLines = new Map<string, Line2>()
  private readonly moonOrbit = new THREE.Group()
  private moonOrbitEpoch = NaN
  private readonly zodiac = new THREE.Group()
  private readonly sightLines = new THREE.Group()
  private readonly planets = new Map<string, { mesh: THREE.Mesh; label: THREE.Sprite }>()
  private readonly lineMaterials = new Set<LineMaterial>()
  private readonly resizeObserver: ResizeObserver
  private readonly earth: THREE.Mesh
  private readonly moon: THREE.Mesh
  private preset: SolarPreset = 'inner'
  private state: SolarSceneState | null = null
  private orbitsEpoch = NaN
  private frameId = 0
  private width = 1
  private height = 1

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setClearColor('#070d19')
    this.renderer.domElement.className = 'scene-canvas'
    container.appendChild(this.renderer.domElement)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.addEventListener('change', () => this.requestRender())

    this.scene.add(new THREE.AmbientLight('#8090b0', 0.5))
    this.scene.add(new THREE.PointLight('#fff4dc', 2.6, 0, 0))
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.35, 32, 24), new THREE.MeshBasicMaterial({ color: '#ffd45a' }))
    this.scene.add(sun)
    const sunLabel = makeLabel('☉︎ Soleil', '#ffd45a', 0.032)
    sunLabel.position.set(0, 0.7, 0)
    this.scene.add(sunLabel)
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 24), new THREE.MeshStandardMaterial({ map: getEarthTexture() }))
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: '#cfd6e0' }))
    const earthLabel = makeLabel('Terre', '#7fc3ff', 0.03, { bold: true })
    earthLabel.position.set(0, 0.45, 0)
    this.earth.add(earthLabel)
    this.scene.add(this.earth, this.moon, this.orbits, this.moonOrbit, this.zodiac, this.sightLines)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
    this.setPreset('inner')
  }

  setPreset(preset: SolarPreset): void {
    this.preset = preset
    if (preset === 'inner') this.camera.position.set(0, 14, 13)
    else this.camera.position.set(0, 250, 250)
    this.controls.target.set(0, 0, 0)
    this.controls.maxDistance = preset === 'inner' ? 80 : 900
    this.controls.minDistance = 1
    this.controls.update()
    if (this.state) this.update(this.state)
    this.requestRender()
  }

  update(state: SolarSceneState): void {
    this.state = state
    if (!(Math.abs(state.utcMs - this.orbitsEpoch) < 50 * 365 * DAY_MS)) this.buildOrbits(state.utcMs)
    const earth = helioPosition('earth', state.utcMs)
    const earthPos = toScene(earth)
    this.earth.position.copy(earthPos)
    if (differs(this.moonOrbitEpoch, state.utcMs, 20 * DAY_MS)) this.buildMoonOrbit(state.utcMs)
    this.moonOrbit.position.copy(earthPos)
    const hasMoon = state.bodies.some((b) => b.id === 'moon')
    this.moonOrbit.visible = hasMoon
    this.moon.visible = hasMoon
    for (const [id, line] of this.orbitLines) line.visible = id === 'earth' || state.bodies.some((b) => b.id === id)
    this.earth.rotation.y = ((state.utcMs / DAY_MS) % 1) * Math.PI * 2
    const moon = geoMoonPosition(state.utcMs)
    this.moon.position.copy(earthPos).add(toScene(moon).multiplyScalar(MOON_EXAGGERATION))

    const positions = new Map<string, THREE.Vector3>()
    for (const id of ORBITING) {
      const p = toScene(helioPosition(id, state.utcMs))
      positions.set(id, p)
      const body = state.bodies.find((b) => b.id === id)
      const objects = this.planetObjects(id, body?.color ?? '#ffffff', body?.glyph ?? id)
      objects.mesh.position.copy(p)
      objects.mesh.visible = Boolean(body)
      objects.mesh.scale.setScalar(state.selected === id ? 1.6 : 1)
    }
    positions.set('sun', new THREE.Vector3(0, 0, 0))
    positions.set('moon', this.moon.position.clone())

    // The zodiac is a direction, not a place: its ring is centred on the Earth and turned by the precession since J2000.
    const radius = (this.preset === 'inner' ? 2.7 : 46) * AU
    const sunJ2000 = (Math.atan2(-earth.y, -earth.x) * 180) / Math.PI
    this.buildZodiac(earthPos, radius, state.sunLongitude - sunJ2000)

    this.clearLines(this.sightLines)
    for (const body of state.bodies) {
      const target = positions.get(body.id)
      if (!target) continue
      const direction = target.clone().sub(earthPos)
      direction.y = 0
      if (direction.lengthSq() === 0) continue
      direction.normalize()
      const end = earthPos.clone().add(direction.multiplyScalar(radius))
      const selected = state.selected === body.id
      this.sightLines.add(this.fatLine([earthPos, end], body.color, selected ? 2.6 : 1.3, selected ? 1 : 0.55, body.retrograde))
      const marker = makeLabel(`${body.glyph}${body.retrograde ? '℞' : ''}`, body.color, 0.035, { bold: true, overlay: true })
      marker.position.copy(end.clone().sub(earthPos).multiplyScalar(1.06).add(earthPos))
      this.sightLines.add(marker)
    }
    this.requestRender()
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      mesh.geometry?.dispose()
      const material = mesh.material as THREE.Material | undefined
      material?.dispose?.()
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private planetObjects(id: string, color: string, glyph: string) {
    let objects = this.planets.get(id)
    if (!objects) {
      const size = id === 'jupiter' || id === 'saturn' ? 0.2 : id === 'pluto' ? 0.07 : 0.12
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35 }))
      const label = makeLabel(glyph, color, 0.04, { bold: true })
      label.position.set(0, size + 0.35, 0)
      mesh.add(label)
      this.scene.add(mesh)
      objects = { mesh, label }
      this.planets.set(id, objects)
    }
    return objects
  }

  private buildOrbits(utcMs: number): void {
    this.orbitsEpoch = utcMs
    this.clearLines(this.orbits)
    this.orbitLines.clear()
    for (const id of [...ORBITING, 'earth'] as const) {
      const period = ORBITAL_PERIOD_DAYS[id] * DAY_MS
      const samples = id === 'pluto' || id === 'neptune' ? 180 : 240
      const points = Array.from({ length: samples + 1 }, (_, i) => toScene(helioPosition(id, utcMs - period / 2 + (period * i) / samples)))
      const line = this.fatLine(points, id === 'earth' ? SOLAR_COLORS.earthOrbit : BODIES[id].color, id === 'earth' ? 2 : 1.5, 0.7)
      this.orbits.add(line)
      this.orbitLines.set(id, line)
    }
  }

  /** One lunar month of the geocentric Moon, drawn around the Earth with the same exaggeration as the Moon itself. */
  private buildMoonOrbit(utcMs: number): void {
    this.moonOrbitEpoch = utcMs
    this.clearLines(this.moonOrbit)
    const month = 27.32 * DAY_MS
    const points = Array.from({ length: 73 }, (_, i) => toScene(geoMoonPosition(utcMs + (month * i) / 72)).multiplyScalar(MOON_EXAGGERATION))
    this.moonOrbit.add(this.fatLine(points, BODIES.moon.color, 1.4, 0.65))
  }

  private buildZodiac(center: THREE.Vector3, radius: number, offsetDeg: number): void {
    this.clearLines(this.zodiac)
    this.zodiac.position.copy(center)
    const at = (lon: number, r: number) => {
      const a = ((lon - offsetDeg) * Math.PI) / 180
      return new THREE.Vector3(r * Math.cos(a), 0, -r * Math.sin(a))
    }
    SIGNS.forEach((sign, i) => {
      const color = ELEMENTS[sign.element].color
      const arc = Array.from({ length: 31 }, (_, k) => at(i * 30 + k, radius))
      this.zodiac.add(this.fatLine(arc, color, 4, 0.8))
      this.zodiac.add(this.fatLine([at(i * 30, radius * 0.97), at(i * 30, radius * 1.03)], '#e4b54e', 1.2, 0.8))
      const label = makeLabel(sign.glyph, color, 0.045, { bold: true })
      label.position.copy(at(i * 30 + 15, radius * 1.08))
      this.zodiac.add(label)
    })
  }

  private fatLine(points: THREE.Vector3[], color: string, width: number, opacity: number, dashed = false): Line2 {
    const geometry = new LineGeometry()
    geometry.setPositions(points.flatMap((p) => [p.x, p.y, p.z]))
    const material = new LineMaterial({ color, linewidth: width, transparent: true, opacity, dashed, dashSize: 0.3, gapSize: 0.25, depthWrite: false })
    material.resolution.set(this.width, this.height)
    this.lineMaterials.add(material)
    const line = new Line2(geometry, material)
    line.computeLineDistances()
    return line
  }

  private clearLines(group: THREE.Group): void {
    for (const child of [...group.children]) {
      const mesh = child as THREE.Mesh
      if (mesh.material instanceof LineMaterial) this.lineMaterials.delete(mesh.material)
      mesh.geometry?.dispose()
      ;(mesh.material as THREE.Material | undefined)?.dispose()
      group.remove(child)
    }
  }

  private requestRender(): void {
    if (!this.frameId) this.frameId = requestAnimationFrame(this.loop)
  }

  private readonly loop = () => {
    this.frameId = 0
    const moving = this.controls.update()
    this.renderer.render(this.scene, this.camera)
    if (moving) this.requestRender()
  }

  private resize(): void {
    this.width = Math.max(1, this.container.clientWidth)
    this.height = Math.max(1, this.container.clientHeight)
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    this.camera.fov = fitFov(45, this.camera.aspect)
    this.camera.updateProjectionMatrix()
    for (const m of this.lineMaterials) m.resolution.set(this.width, this.height)
    this.requestRender()
  }
}
