// Canvas textures for the 3D views: text labels and an equirectangular map of the Earth.
import * as THREE from 'three'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { MultiPolygon, Polygon, Position } from 'geojson'
import land from 'world-atlas/land-110m.json'

export const SYMBOL_FONT = '"Segoe UI Symbol","Noto Sans Symbols 2","Noto Sans Symbols","DejaVu Sans","Apple Symbols",system-ui,sans-serif'

const labelCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>()

function labelTexture(text: string, color: string, bold: boolean): { texture: THREE.CanvasTexture; aspect: number } {
  const key = `${text}|${color}|${bold}`
  const cached = labelCache.get(key)
  if (cached) return cached
  const size = 64
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const font = `${bold ? 700 : 500} ${size}px ${SYMBOL_FONT}`
  ctx.font = font
  const width = Math.ceil(ctx.measureText(text).width) + 24
  canvas.width = width
  canvas.height = size + 24
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 10
  ctx.strokeStyle = 'rgba(8,14,26,0.9)'
  ctx.strokeText(text, width / 2, canvas.height / 2 + 2)
  ctx.fillStyle = color
  ctx.fillText(text, width / 2, canvas.height / 2 + 2)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const entry = { texture, aspect: width / canvas.height }
  labelCache.set(key, entry)
  return entry
}

/**
 * A text sprite of constant on-screen size. `height` is a fraction of the view height (about 0.04
 * for a body glyph). Occluded by opaque objects unless `overlay` is set.
 */
export function makeLabel(text: string, color: string, height = 0.04, options: { bold?: boolean; overlay?: boolean } = {}): THREE.Sprite {
  const { texture, aspect } = labelTexture(text, color, options.bold ?? false)
  const material = new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, depthTest: !options.overlay, sizeAttenuation: false,
  })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(height * aspect, height, 1)
  sprite.renderOrder = 10
  return sprite
}

/** Draws one ring of a land polygon, unwrapped across the antimeridian and closed through the pole if it circles it. */
function traceRing(ctx: CanvasRenderingContext2D, ring: Position[], width: number, height: number, shift: number) {
  const x = (lon: number) => ((lon + 180) / 360) * width + shift
  const y = (lat: number) => ((90 - lat) / 180) * height
  let previous = ring[0][0]
  let offset = 0
  const points: [number, number][] = []
  for (const [lon, lat] of ring) {
    if (lon - previous > 180) offset -= 360
    else if (previous - lon > 180) offset += 360
    previous = lon
    points.push([lon + offset, lat])
  }
  const span = points[points.length - 1][0] - points[0][0]
  if (Math.abs(span) > 180) {
    const pole = points.reduce((s, p) => s + p[1], 0) < 0 ? -90 : 90
    points.push([points[points.length - 1][0], pole], [points[0][0], pole])
  }
  ctx.moveTo(x(points[0][0]), y(points[0][1]))
  for (const [lon, lat] of points.slice(1)) ctx.lineTo(x(lon), y(lat))
  ctx.closePath()
}

let earthTexture: THREE.CanvasTexture | null = null

/** Equirectangular texture: oceans, land from Natural Earth (1:110m), and a 30 degree graticule. */
export function getEarthTexture(): THREE.CanvasTexture {
  if (earthTexture) return earthTexture
  const width = 2048
  const height = 1024
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const ocean = ctx.createLinearGradient(0, 0, 0, height)
  ocean.addColorStop(0, '#1d4f7a')
  ocean.addColorStop(0.5, '#1f5f93')
  ocean.addColorStop(1, '#1d4f7a')
  ctx.fillStyle = ocean
  ctx.fillRect(0, 0, width, height)

  const topology = land as unknown as Topology<{ land: GeometryCollection }>
  const geo = feature(topology, topology.objects.land)
  ctx.fillStyle = '#5f8f5a'
  ctx.strokeStyle = '#86b07a'
  ctx.lineWidth = 1.5
  for (const f of geo.features) {
    const geometry = f.geometry as Polygon | MultiPolygon
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    for (const shift of [-width, 0, width]) {
      ctx.beginPath()
      for (const polygon of polygons) for (const ring of polygon) traceRing(ctx, ring, width, height, shift)
      ctx.fill('evenodd')
      ctx.stroke()
    }
  }
  ctx.strokeStyle = 'rgba(220,235,255,0.18)'
  ctx.lineWidth = 1
  for (let lon = -180; lon <= 180; lon += 30) {
    const px = ((lon + 180) / 360) * width
    ctx.beginPath()
    ctx.moveTo(px, 0)
    ctx.lineTo(px, height)
    ctx.stroke()
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const py = ((90 - lat) / 180) * height
    ctx.beginPath()
    ctx.moveTo(0, py)
    ctx.lineTo(width, py)
    ctx.stroke()
  }
  earthTexture = new THREE.CanvasTexture(canvas)
  earthTexture.colorSpace = THREE.SRGBColorSpace
  earthTexture.anisotropy = 4
  return earthTexture
}
