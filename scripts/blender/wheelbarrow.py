"""Rebuild the inverted yard barrow with Blender --background --factory-startup --python.
All dimensions are approximate (IMG_3744 and IMG_3743). Local coordinates in
metres are distance along the rails, depth towards the tray opening and width.
"""
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector, noise

bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, colors, slots, smooth = [], [], [], [], []
iron, sheet, rubber = range(3)
steel = (62, 67, 61)
rust = (79, 56, 43)
mint = (134, 167, 148)
zinc = (132, 126, 110)


def vertex(p, paint):
    l, d, w = p
    # Blender X, -Y, Z become glTF X, Z, Y after export.
    verts.append((1.084 - .68*l - .733212*d, -w, .16 + .733212*l - .68*d))
    p = Vector(p)
    grain = noise.noise(p * 87)
    blotch = noise.noise(p * 9) + .6 * noise.noise(p * 31) + .32 * grain
    wear = 0 if paint == tire else min(1, max(0, .18 + blotch * 1.4))
    if paint == mint:
        wear = min(1, max(0, wear + .85*d - .16))
    colors.append(tuple(max(0, (c*(1-wear) + r*wear) * (1+.29*grain) / 255)
                        for c, r in zip(paint, rust)) + (1,))
    return len(verts)-1


def face(indices, slot, rounded=False):
    faces.append(indices)
    slots.append(slot)
    smooth.append(rounded)


def connect(a, b, slot, rounded=False, closed=True):
    for i in range(0 if closed else 1, len(a)):
        face((a[i-1], a[i], b[i], b[i-1]), slot, rounded)


def rod(points, radius, paint=steel, sides=8, slot=iron):
    pts = list(map(Vector, points))
    last = None
    for i, p in enumerate(pts):
        tangent = (pts[min(i+1,len(pts)-1)] - pts[max(0,i-1)]).normalized()
        if i == 0:
            u = tangent.orthogonal().normalized()
        v = tangent.cross(u).normalized()
        u = v.cross(tangent)
        ring = [vertex(p + radius*(u*cos(tau*j/sides)+v*sin(tau*j/sides)), paint)
                for j in range(sides)]
        if last:
            connect(last, ring, slot, sides > 6)
        else:
            face(ring[::-1], slot)
        last = ring
    face(last, slot)


def turn(profile, paint, slot=iron):
    rings = [[vertex((r*cos(tau*j/48), r*sin(tau*j/48), w), paint)
              for j in range(48)] for r, w in profile]
    for previous, current in zip(rings[-1:]+rings, rings):
        connect(previous, current, slot, True)


# Narrow solid tyre, pressed steel disc and rolled rim visible in IMG_3744.
tire = (34, 38, 40)
turn([(.131,-.023), (.147,-.024), (.157,-.017), (.16,-.009),
      (.16,.009), (.157,.017), (.147,.024), (.131,.023)], tire, rubber)
turn([(.021,-.019), (.044,-.018), (.055,-.009), (.113,-.009),
      (.121,-.02), (.131,-.025), (.135,-.021), (.135,.021), (.131,.025),
      (.121,.02), (.113,.009), (.055,.009), (.044,.018), (.021,.019)], zinc)
rod([(0,0,-.105), (0,0,.105)], .011, rust, 12)
rod([(0,0,-.041), (0,0,.041)], .033, steel, 20)
for sign in (-1, 1):
    for j in range(6):
        a = tau*j/6
        rod([(r*cos(a), r*sin(a), sign*w) for r,w in
             ((.036,.014),(.061,.008),(.108,.008))], .005, zinc, 6)
        rod([(.079*cos(a), .079*sin(a), sign*w) for w in (.008,.016)], .009, steel, 6)
    rod([(0,0,sign*w) for w in (.089,.101)], .018, zinc, 6)


def panel(a, b, c, d, paint, across, down):
    a, b, c, d = map(Vector, (a,b,c,d))
    normal = (b-a).cross(d-a).normalized()
    for j in range(down+1):
        row = []
        for i in range(across+1):
            u, v = i/across, j/down
            p = a.lerp(b,u).lerp(d.lerp(c,u),v)
            if i and j and i < across and j < down:
                p += normal * (.004*noise.noise(p*8) + .001*noise.noise(p*45))
            row.append(vertex(p, paint))
        if j:
            connect(previous, row, sheet, True, False)
        previous = row


# The lip props the open tray against the ground. Riveted folded corners.
bottom = [(.32,.024,-.185), (.84,.024,-.212), (.84,.024,.212), (.32,.024,.185)]
lip = [(.232,.469,-.284), (1.015,.469,-.31), (1.015,.469,.31), (.232,.469,.284)]
panel(*bottom, (106,97,95), 20, 16)
for i in range(4):
    k = (i+1)%4
    panel(bottom[k], bottom[i], lip[i], lip[k],
          mint if i != 3 else (72,124,113), 48 if i%2 == 0 else 28, 30)
    rod([lip[i],lip[k]], .011, zinc)
    rod([bottom[i],bottom[k]], .005, steel)
    rod([bottom[i],lip[i]], .007, mint)
    for j in range(5):
        p = Vector(bottom[i]).lerp(Vector(lip[i]), .08+j*.205)
        rod([p,p+Vector((0,0,.012 if i>1 else -.012))], .006, zinc, 6)

# Rectangular rusted rails and narrow looped supports on the underside.
for sign in (-1,1):
    path = [(-.19,.084), (.06,.084), (.32,.195), (.84,.22), (1.56,.266)]
    for i, (l,w) in enumerate(path):
        section = [vertex((l,d,sign*w+z),steel) for d,z in
                   [(-.018,-.01),(.024,-.01),(.024,.01),(-.018,.01)]]
        if i:
            connect(previous,section,iron)
        else:
            face(section[::-1],iron)
        previous = section
    face(previous,iron)
    rod([(l,.001,sign*w) for l,w in [(1.31,.25),(1.563,.266)]], .024, (77,69,56), 10)
    for l in (.337,.81,1.36,1.49):
        w = .195 + (l-.32)*.057
        rod([(l,d,sign*w) for d in (-.031,.028)], .007, zinc, 6)
    rod([(l,d,sign*w) for l,d,w in [
        (.565,0,.205), (.695,-.271,.153), (.714,-.291,.15),
        (.734,-.296,.15), (.80,-.296,.15), (.818,-.283,.152),
        (.827,-.26,.16), (.85,0,.22)]], .007, rust)
    rod([(.575,-.011,sign*.207),(.79,-.29,sign*.15)], .005, steel)
rod([(-.19,0,-.086),(-.19,0,.086)], .012, rust)
rod([(.81,-.282,-.15),(.81,-.282,.15)], .006, rust)

mesh = bpy.data.meshes.new("Barrow")
mesh.from_pydata(verts, [], faces)
attr = mesh.color_attributes.new(name="Wear", type='BYTE_COLOR', domain='POINT')
for item, color in zip(attr.data, colors):
    item.color_srgb = color
for name, metal, roughness in [('Oxidised frame',.47,.78), ('Flaking enamel',.16,.86),
                               ('Old rubber',0,.89)]:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = name != 'Flaking enamel'
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = roughness
    wear = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    wear.layer_name = attr.name
    mat.node_tree.links.new(wear.outputs['Color'], shader.inputs['Base Color'])
    mesh.materials.append(mat)
for poly, slot, rounded in zip(mesh.polygons, slots, smooth):
    poly.material_index = slot
    poly.use_smooth = rounded
obj = bpy.data.objects.new("Wheelbarrow", mesh)
obj['approx'] = True
bpy.context.collection.objects.link(obj)
target = Path(__file__).resolve().parents[2] / 'public/models/wheelbarrow.glb'
target.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', export_yup=True,
                          export_extras=True, export_animations=False)
