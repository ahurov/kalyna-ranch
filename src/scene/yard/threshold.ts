import { CylinderGeometry, PlaneGeometry } from 'three'
import type { FenceParts } from '../fence/parts.ts'

// IMG_3754–55 and IMG_3773 at 169–176 s. Positions are projected onto
// the approximate yard floor, so these belong to the loose yard contents.
export function threshold(p: FenceParts) {
  // The pale rectangular cover has a dark lip, a batten and weights at one end.
  p.box('timber', '#615850', [0.66, 0.04, 0.79], [12.91, -0.008, 11.84], [0, -0.12, 0])
  p.box('steel', '#c6c4b8', [0.61, 0.012, 0.75], [12.91, 0.018, 11.84], [0, -0.12, 0])
  p.box('timber', '#aa9880', [0.52, 0.018, 0.074], [12.95, 0.033, 11.63], [0, -0.19, 0])
  p.box('timber', '#9b8768', [0.118, 0.087, 0.222], [12.67, 0.065, 11.91], [0, 0.1, 0])
  p.box('timber', '#7b7160', [0.148, 0.055, 0.11], [12.73, 0.05, 12.1], [0, 0.17, 0])
  for (const [x, z, yaw, length, width, tint] of [
    [12.87, 12.33, -0.2, 0.88, 0.064, '#64574c'],
    [13.21, 12.4, 0.12, 0.47, 0.079, '#94816f'],
    [13.41, 12.18, 1.17, 0.37, 0.128, '#8e7860'],
    [12.68, 11.17, -0.52, 0.43, 0.15, '#cf9c73'],
    [12.86, 10.96, -0.18, 0.195, 0.14, '#dca888'],
    [12.64, 11.32, -0.19, 0.5, 0.036, '#584d41'],
  ] as const) {
    p.box('timber', tint, [length, 0.028, width], [x, 0.006, z], [0, yaw, 0.025])
  }

  // Crumpled sacks by the table and the second threshold. Vary the folds
  // across each piece, letting its edges settle into the irregular ground.
  for (const [x, z, width, depth, yaw] of [
    [14.05, 11.38, 0.41, 0.56, 0.28],
    [14.27, 13.47, 0.74, 0.45, -0.41],
  ]) {
    const sack = new PlaneGeometry(width, depth, 15, 14).rotateX(-Math.PI / 2)
    const { position } = sack.attributes
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) / width,
        v = position.getZ(i) / depth
      const puff = 1 - 3.1 * (u * u + v * v)
      const crease = Math.sin(u * 29 + Math.sin(8 * v)) * 0.018
      position.setXYZ(
        i,
        u * width + 0.026 * Math.sin(16 * v),
        0.072 * puff + crease + p.random() * 0.015,
        v * depth + 0.038 * Math.cos(13 * u),
      )
    }
    sack.computeVertexNormals()
    p.add(sack, 'steel', '#bfbcb4', [x, 0, z], [0, yaw, 0])
  }
  porchTools(p)
}

// IMG_3756 and IMG_3773 at 172 s. Approximate loose items beside the steps.
function porchTools(p: FenceParts) {
  // Broken apron with a ragged outer edge and a rust stain under the plank.
  const patch = new PlaneGeometry(0.7, 1.57, 16, 33).rotateX(-Math.PI / 2)
  const { position } = patch.attributes
  p.add(patch, 'steel', '#807f70', [9.66, 0, 10.1])
  const color = patch.getAttribute('color')
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    const edge = x > 9.99 || Math.abs(z - 10.1) > 0.77
    const grit = 0.65 + 0.6 * p.random()
    const rust = Math.max(0, 1 - 4 * Math.hypot(x - 9.59, z - 10.69))
    position.setXYZ(
      i,
      x + (p.random() - 0.5) * (edge ? 0.09 : 0.024),
      edge ? -0.035 : 0.044 + 0.017 * grit,
      z + (p.random() - 0.5) * 0.029,
    )
    color.setXYZ(
      i,
      color.getX(i) * grit * (1 + rust),
      color.getY(i) * grit * (1 - 0.56 * rust),
      color.getZ(i) * grit * (1 - 0.78 * rust),
    )
  }
  patch.computeVertexNormals()
  p.box('timber', '#c48266', [0.17, 0.022, 1.19], [9.49, 0.071, 10.16], [0, -0.043, 0])
  p.box('timber', '#978775', [0.21, 0.027, 0.4], [10.08, 0.042, 10.53], [0, 0.22, -0.29])
  p.box('steel', '#5c5755', [0.15, 0.009, 0.48], [10, 0.04, 10.04], [0, -0.14, -0.33])
  for (const [z, radius, yaw] of [
    [9.39, 0.069, 0.07],
    [9.53, 0.049, -0.12],
    [9.65, 0.052, 0.04],
  ]) {
    const log = new CylinderGeometry(radius, radius * 0.91, 0.37, 7)
    p.add(log, 'timber', '#685848', [9.64, 0.075 + radius, z], [yaw, 0, 1.57])
  }

  // Slightly cupped steel blade. The socket extends partway down its back.
  const blade = new PlaneGeometry(0.204, 0.285, 8, 4)
  const vertices = blade.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const u = vertices.getX(i) / 0.102
    const v = vertices.getY(i) / 0.285 + 0.5
    vertices.setXYZ(i, u * (0.093 + v * 0.009), v * 0.285 + 0.017 * u ** 6, 0.026 * u * u)
  }
  blade.computeVertexNormals()
  p.add(blade, 'steel', '#632f25', [10.09, 0, 9.62], [0, 1.35, 0.46])
  const socket = new CylinderGeometry(0.025, 0.015, 0.41, 10)
  p.add(socket, 'steel', '#402e27', [9.948, 0.293, 9.62], [0, 0, 0.46])
  const shaft = new CylinderGeometry(0.018, 0.02, 1.19, 10)
  p.add(shaft, 'timber', '#c0916f', [9.602, 0.985, 9.62], [0, 0, 0.46])

  // Flattened straw fan with splayed, uneven ends bent against the ground.
  const grip = new CylinderGeometry(0.02, 0.031, 0.61, 10)
  p.add(grip, 'timber', '#d2bb8d', [9.497, 0.584, 10.04], [0, 0, 0.57])
  const fan = new CylinderGeometry(0.03, 0.108, 0.17, 12).scale(0.34, 1, 1)
  p.add(fan, 'timber', '#e4d1a0', [9.704, 0.261, 10.04], [0, 0, 0.57])
  for (let i = -12; i <= 12; i++) {
    const u = i / 12
    const strand = new CylinderGeometry(0.009, 0.006, 0.196 + 0.03 * p.random(), 5)
    const tint = i % 3 ? '#967456' : '#b5966b'
    p.add(
      strand,
      'timber',
      tint,
      [9.833, 0.122 + p.random() * 0.019, 10.04 + u * 0.114],
      [-u * 0.16, 0, 0.94],
    )
  }
}
