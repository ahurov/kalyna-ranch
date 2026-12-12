import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector2 } from 'three'
import { expect, test } from 'vitest'
import { hitTest } from './hit.ts'

function setup() {
  const camera = new PerspectiveCamera()
  const scene = new Scene()
  const fence = new Group()
  fence.userData.editId = 'garden'
  fence.position.z = -5
  const panel = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
  fence.add(panel)
  scene.add(fence)
  const pick = () => {
    scene.updateMatrixWorld()
    return hitTest(scene, camera, new Vector2())
  }
  return { scene, camera, fence, panel, pick }
}

test('resolves the nearest tagged ancestor and honors visibility and camera layers', () => {
  const { fence, panel, camera, pick } = setup()
  expect(pick()).toBe('garden')
  panel.userData.editId = 'trim'
  expect(pick()).toBe('trim')
  fence.visible = false
  expect(pick()).toBeNull()
  fence.visible = true
  panel.layers.set(2)
  expect(pick()).toBeNull()
  camera.layers.enable(2)
  expect(pick()).toBe('trim')
  panel.material.visible = false
  expect(pick()).toBeNull()
})

test('selects only the closest surface and skips occluders on a miss', () => {
  const { scene, fence, pick } = setup()
  const wall = new Mesh(new BoxGeometry())
  wall.position.z = -3
  scene.add(wall)
  expect(pick()).toBeNull()
  wall.userData.editId = 'wood'
  expect(pick()).toBe('wood')
  wall.position.z = -7
  expect(pick()).toBe('garden')
  delete wall.userData.editId
  fence.position.x = 5
  wall.geometry = new BoxGeometry()
  expect(pick()).toBeNull()
  expect(wall.geometry.boundingBox).toBeNull()
})
