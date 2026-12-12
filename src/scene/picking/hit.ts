import { Mesh, Raycaster, Vector2 } from 'three'
import type { Camera, Material, Object3D, OrthographicCamera, PerspectiveCamera } from 'three'
import type { EditId } from '../../state/picking.ts'

function editId(node: Object3D | null): EditId | null {
  while (node) {
    if (node.userData.editId) return node.userData.editId
    node = node.parent
  }
  return null
}

export function visitMeshes(
  scene: Object3D,
  camera: Camera,
  visit: (mesh: Mesh, id: EditId | null) => void,
) {
  scene.traverseVisible((node) => {
    if (!(node instanceof Mesh) || !camera.layers.test(node.layers)) return
    const material = node.material
    if (Array.isArray(material) ? !material.some((m) => m.visible) : !material.visible) return
    visit(node, editId(node))
  })
}

export function hitTest(scene: Object3D, camera: PerspectiveCamera | OrthographicCamera, ndc: Vector2) {
  const ray = new Raycaster()
  ray.setFromCamera(ndc, camera)
  ray.layers.mask = camera.layers.mask
  const depth = -ray.ray.direction.clone().transformDirection(camera.matrixWorldInverse).z
  ray.near = camera.near / depth
  ray.far = camera.far / depth
  const targets: Mesh[] = []
  const blockers: Mesh[] = []
  visitMeshes(scene, camera, (mesh, id) => {
    if (id) return void targets.push(mesh)
    // Ignore foliage cards, contact shadows and decorative meshes that opt
    // out of picking. An editable wire fence is selectable across its span.
    if (mesh.raycast !== Mesh.prototype.raycast) return
    const material = mesh.material
    if (Array.isArray(material) || (!material.alphaTest && !material.transparent)) {
      blockers.push(mesh)
    }
  })

  function first(mesh: Mesh) {
    // For long narrow runs Three's default bounding sphere is very loose.
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    return ray.intersectObject(mesh, false).find(({ face }) => {
      const material: Material = Array.isArray(mesh.material)
        ? mesh.material[face?.materialIndex ?? 0]
        : mesh.material
      return material.visible
    })
  }

  let result: EditId | null = null
  for (const mesh of targets) {
    const hit = first(mesh)
    if (hit) {
      result = editId(mesh)
      ray.far = hit.distance
    }
  }
  if (!result) return null
  ray.far -= 0.0001
  return blockers.some(first) ? null : result
}
