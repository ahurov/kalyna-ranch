import type { Rect, Vec2 } from './schema.ts'

export interface Segment {
  a: Vec2
  b: Vec2
  length: number
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1])
}

/** Отрезки ломаной; closed замыкает последнюю точку на первую. */
export function pathSegments(path: Vec2[], closed = false): Segment[] {
  const segments: Segment[] = []
  const count = closed ? path.length : path.length - 1
  for (let i = 0; i < count; i++) {
    const a = path[i]
    const b = path[(i + 1) % path.length]
    segments.push({ a, b, length: distance(a, b) })
  }
  return segments
}

export function pathLength(path: Vec2[], closed = false): number {
  return pathSegments(path, closed).reduce((sum, s) => sum + s.length, 0)
}

/** Площадь многоугольника (формула шнурков), всегда положительная. */
export function polygonArea(polygon: Vec2[]): number {
  let sum = 0
  for (let i = 0; i < polygon.length; i++) {
    const [x1, z1] = polygon[i]
    const [x2, z2] = polygon[(i + 1) % polygon.length]
    sum += x1 * z2 - x2 * z1
  }
  return Math.abs(sum) / 2
}

/** Центр масс многоугольника. */
export function polygonCentroid(polygon: Vec2[]): Vec2 {
  let cx = 0
  let cz = 0
  let twiceArea = 0
  for (let i = 0; i < polygon.length; i++) {
    const [x1, z1] = polygon[i]
    const [x2, z2] = polygon[(i + 1) % polygon.length]
    const cross = x1 * z2 - x2 * z1
    cx += (x1 + x2) * cross
    cz += (z1 + z2) * cross
    twiceArea += cross
  }
  return [cx / (3 * twiceArea), cz / (3 * twiceArea)]
}

export function rectArea(rect: Rect): number {
  return rect.w * rect.d
}

export function pointInPolygon([x, z]: Vec2, polygon: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i]
    const [xj, zj] = polygon[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}
