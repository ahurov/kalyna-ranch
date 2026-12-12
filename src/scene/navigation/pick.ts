import { Mesh, Plane, Raycaster, Vector2, Vector3 } from 'three'
import type { Material, Object3D, PerspectiveCamera, Ray } from 'three'
import { baseScene } from '../../model/index.ts'
import { highwayHeight } from '../road/highway.ts'
import { terrainSampler } from '../terrain/layout.ts'

const MAX_PICK_DISTANCE = 400
const GROUND = new Plane(new Vector3(0, 1, 0), 0)

const sampleTerrain = terrainSampler(baseScene.site)
export function floorAt(x: number, z: number) {
  return 0.15 + Math.max(sampleTerrain(x, z).height, highwayHeight(x, z))
}

/** March against the height field instead of testing every triangle of the ground grid. */
function terrainDistance({ origin, direction }: Ray): number | null {
  const clearance = (t: number) =>
    origin.y +
    t * direction.y -
    sampleTerrain(origin.x + t * direction.x, origin.z + t * direction.z).height
  let distance = 0
  let gap = clearance(0)
  while (distance < MAX_PICK_DISTANCE) {
    // Take long steps above the site and half a grid cell near furrows and banks.
    let next = Math.min(MAX_PICK_DISTANCE, distance + Math.max(0.08, Math.abs(gap) * 0.5))
    const nextGap = clearance(next)
    if (gap > 0 && nextGap <= 0) {
      while (next - distance > 0.001) {
        const mid = (distance + next) / 2
        if (clearance(mid) > 0) distance = mid
        else next = mid
      }
      return next
    }
    distance = next
    gap = nextGap
  }
  return null
}

function pickVisible(scene: Object3D, raycaster: Raycaster): Vector3 | null {
  const targets: Mesh[] = []
  let ground: number | null = null
  function visit(object: Object3D, vegetation = false) {
    if (!object.visible || object.name.startsWith('parcel-') || object.name === 'groundcover') return
    if (object.name === 'terrain') {
      ground = terrainDistance(raycaster.ray)
      return
    }
    const trees = vegetation || object.name === 'trees' || object.name === 'surroundings'
    if (object instanceof Mesh && object.layers.test(raycaster.layers)) {
      // Skip leaf cards and woodland contact shadows, keeping solid branches,
      // neighbouring buildings and alpha-tested wire fences as camera targets.
      const pickable = (m: Material) => m.visible && !(trees && (m.alphaTest > 0 || m.transparent))
      const material = object.material
      if (Array.isArray(material) ? material.some(pickable) : pickable(material)) {
        targets.push(object)
      }
    }
    for (const child of object.children) visit(child, trees)
  }
  visit(scene)
  raycaster.far = ground ?? MAX_PICK_DISTANCE
  const hit = raycaster.intersectObjects(targets, false)[0]
  if (hit) return hit.point.clone()
  return ground === null ? null : raycaster.ray.at(ground, new Vector3())
}

export function createPicker(element: HTMLElement, camera: PerspectiveCamera, scene: Object3D) {
  const raycaster = new Raycaster()
  const ndc = new Vector2()
  return (x: number, y: number) => {
    const rect = element.getBoundingClientRect()
    ndc.set((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height)
    camera.updateMatrixWorld()
    raycaster.setFromCamera(ndc, camera)
    const point = pickVisible(scene, raycaster)
    if (point) return point
    const ground = raycaster.ray.intersectPlane(GROUND, new Vector3())
    if (ground && ground.distanceTo(camera.position) < MAX_PICK_DISTANCE) return ground
    return null
  }
}
