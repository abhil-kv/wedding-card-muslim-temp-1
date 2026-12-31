"""Procedurally models the pavilion and deer in Blender and exports GLB.
Run:  blender -b -P blender/models.py     (or: python blender/models.py with the `bpy` package)
Blender is Z-up; the front of each model faces -Y (towards the viewer after export)."""
import bpy, bmesh, math, random, os
from mathutils import Vector, noise
random.seed(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
TAU = math.tau

def lin(h):
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]

def mat(name, color, rough=.7, metal=0.0, vcol=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if vcol:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m

def obj(name, bm, material, smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    me.materials.append(material)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o

def lathe(name, profile, material, seg=48, at=(0, 0, 0), flute=0, ribs=16, smooth=True):
    """Surface of revolution from (radius, height) pairs."""
    bm = bmesh.new(); rings = []
    for r, z in profile:
        ring = []
        for i in range(seg):
            a = TAU * i / seg
            k = 1 + flute * abs(math.sin(a * ribs / 2))
            ring.append(bm.verts.new((at[0] + r * k * math.cos(a), at[1] + r * k * math.sin(a), at[2] + z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i+1) % seg], b[(i+1) % seg], b[i]))
    return obj(name, bm, material, smooth)

def box(name, size, at, material, bevel=.015):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + Vector(at)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES')
    return obj(name, bm, material)

def slab_from_outline(name, top, bottom, depth, y, material):
    """Solid wall between two curves in the XZ plane (used for the cusped arch)."""
    bm = bmesh.new(); cols = []
    for (x, zt), (_, zb) in zip(top, bottom):
        cols.append([bm.verts.new((x, y + d, z)) for d in (-depth/2, depth/2) for z in (zb, zt)])
    for a, b in zip(cols, cols[1:]):
        for q in ((0,1),(3,2),(1,3),(2,0)):
            bm.faces.new((a[q[0]], b[q[0]], b[q[1]], a[q[1]]))
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm, material)

def tube(name, pts, radius, material):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = radius; c.bevel_resolution = 2
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for p, co in zip(s.points, pts): p.co = (*co, 1)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(material)
    return o

def export(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_apply=True, export_yup=True)

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------------------------------------------------------- pavilion
def onion(r, h):  # bulbous Mughal dome profile
    return [(r*a, h*b) for a, b in [(1,0),(1.08,.1),(1.12,.22),(1.08,.36),(.96,.5),(.76,.64),(.52,.76),(.3,.85),(.14,.91),(.07,.96),(.001,1)]]

def spire(x, y, z, s, gold):
    lathe('spire', [(r*s, h*s) for r, h in [(.001,0),(.09,.02),(.03,.06),(.025,.1),(.075,.16),(.025,.22),(.02,.26),(.05,.3),(.018,.35),(.012,.46),(.001,.56)]], gold, 16, (x, y, z))

def pavilion():
    reset()
    stone = mat('sandstone', 'D9AE8A', .78); pale = mat('marble', 'F1E3CA', .38); deep = mat('carved', 'B98060', .72); gold = mat('gold', 'D4A84E', .28, 1.0)
    for i, (w, z) in enumerate([(2.5, .05), (2.3, .15)]): box('step', (w, 1.5 - i*.14, .1), (0, 0, z), stone, .025)
    for x in (-.86, .86):
        for y in (-.48, .48):
            box('plinth', (.26, .26, .2), (x, y, .3), deep)
            lathe('column', [(.12,0),(.085,.05),(.078,.6),(.066,1.12),(.085,1.16),(.06,1.2),(.12,1.3)], pale, 32, (x, y, .4), flute=.09, ribs=12, smooth=False)
            box('capital', (.24, .24, .08), (x, y, 1.73), deep)
    # cusped arch with carved edge
    N = 140; W = .8
    xs = [-W + 2*W*i/N for i in range(N+1)]
    def arch(x):
        u = abs(x) / W
        return 1.36 + .56 * (1 - u**1.9)**.75 - .075 * abs(math.sin(u * math.pi * 4.5))
    for y in (-.5, .5):
        slab_from_outline('arch', [(x, 2.08) for x in xs], [(x, arch(x)) for x in xs], .1, y, stone)
        tube('archtrim', [(x, y - .06, arch(x)) for x in xs], .018, gold)
        for x in (-.66, -.5, .5, .66):  # rosettes in the spandrels
            lathe('rosette', [(.001,0),(.04,.005),(.02,.02),(.001,.028)], pale, 12, (x, y-.06, 1.93 + (.04 if abs(x) < .6 else 0)))
    # ledges (stepped cornice) and dentils
    for w, h, z, m in [(2.02,.07,2.11,pale),(2.3,.05,2.17,stone),(2.52,.07,2.23,deep),(2.1,.09,2.31,pale),(1.9,.06,2.385,stone)]:
        box('ledge', (w, w*.62, h), (0, 0, z), m, .012)
    for i in range(27):
        box('dentil', (.032, .05, .06), (-.98 + i*.0754, -.66, 2.085), deep, .004)
    # carved parapet
    for i in range(19):
        lathe('merlon', [(.04,0),(.048,.04),(.03,.09),(.001,.14)], pale, 10, (-.9 + i*.1, -.55, 2.41))
    # drum with little arched windows
    lathe('drum', [(.68,2.41),(.68,2.74),(.74,2.76),(.74,2.82),(.62,2.84)], stone, 32, smooth=False)
    for k in range(-3, 4):
        a = -math.pi/2 + k*.36
        x, y = .685*math.cos(a), .685*math.sin(a)
        t = Vector((-math.sin(a), math.cos(a), 0))
        pts = [t*(-.07) + Vector((x, y, 2.47)), t*(-.07) + Vector((x, y, 2.6)), Vector((x, y, 2.69)), t*.07 + Vector((x, y, 2.6)), t*.07 + Vector((x, y, 2.47)), t*(-.07) + Vector((x, y, 2.47))]
        tube('window', [tuple(p) for p in pts], .016, pale)
        tube('mullion', [(x, y, 2.47), (x, y, 2.67)], .006, gold)
    lathe('dome', onion(.66, 1.05), pale, 96, (0, 0, 2.84), flute=.035, ribs=24)
    lathe('lotus', [(.2,0),(.24,.03),(.1,.08),(.001,.09)], gold, 32, (0, 0, 3.84), flute=.25, ribs=16, smooth=False)
    spire(0, 0, 3.9, 1.0, gold)
    # four small kiosks with spires on the roof corners
    for x in (-.9, .9):
        for y in (-.42, .42):
            lathe('turret', [(.1,0),(.1,.24),(.16,.26),(.16,.3),(.1,.31)], stone, 8, (x, y, 2.41), smooth=False)
            lathe('minidome', onion(.13, .24), pale, 24, (x, y, 2.72))
            spire(x, y, 2.95, .55, gold)
    # jali lattice railing behind the deer
    for i in range(-9, 10):
        for d in (-1, 1):
            tube('jali', [(i*.085 - .17*d, .5, .4), (i*.085 + .17*d, .5, .86)], .009, pale)
    box('rail', (1.75, .06, .05), (0, .5, .88), pale)
    export('pavilion')

# ---------------------------------------------------------------- deer
def capsule(bm, a, b, ra, rb):
    a, b = Vector(a), Vector(b); n = max(3, int((b - a).length / (min(ra, rb) * .45)) + 1)
    for i in range(n + 1):
        t = i / n; r = ra + (rb - ra) * t
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        bmesh.ops.translate(bm, verts=res['verts'], vec=a.lerp(b, t))

def ball(bm, c, s):
    res = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    for v in res['verts']: v.co = Vector((v.co.x*s[0], v.co.y*s[1], v.co.z*s[2])) + Vector(c)

def deer(name):
    """Side view deer facing left (-X), head turned a little to the viewer."""
    reset()
    bm = bmesh.new()
    ball(bm, (.08, 0, .86), (.46, .22, .27)); ball(bm, (-.22, 0, .88), (.24, .2, .28)); ball(bm, (.4, 0, .9), (.24, .21, .27))
    capsule(bm, (-.3, 0, .95), (-.52, -.05, 1.42), .15, .085)          # neck
    ball(bm, (-.56, -.07, 1.49), (.15, .11, .115))                      # head
    capsule(bm, (-.6, -.08, 1.48), (-.79, -.13, 1.41), .08, .043)       # muzzle
    for side, dx in ((-1, 0), (1, .09)):
        y = side * .12
        capsule(bm, (-.24 + dx, y, .8), (-.27 + dx, y, .43), .09, .042); capsule(bm, (-.27 + dx, y, .43), (-.25 + dx, y, .06), .038, .03)
        capsule(bm, (.42 + dx, y, .84), (.55 + dx, y, .46), .13, .048);  capsule(bm, (.55 + dx, y, .46), (.46 + dx, y, .06), .04, .03)
    capsule(bm, (.6, 0, .98), (.72, 0, .86), .065, .03)                 # tail
    body = obj('body', bm, mat('fur', 'FFFFFF', .88, vcol=True))
    bpy.context.view_layer.objects.active = body; body.select_set(True)
    m = body.modifiers.new('remesh', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .025
    s = body.modifiers.new('smooth', 'SMOOTH'); s.iterations = 6; s.factor = .6
    d = body.modifiers.new('decimate', 'DECIMATE'); d.ratio = .5
    for mod in ('remesh', 'smooth', 'decimate'): bpy.ops.object.modifier_apply(modifier=mod)
    # procedural coat painted into vertex colours
    me = body.data
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    tan, dark, cream = lin('B9723C'), lin('8C5228'), lin('F4E2C4')
    spots = [(random.uniform(-.22, .52), random.uniform(.86, 1.09)) for _ in range(46)]
    for i, v in enumerate(me.vertices):
        x, y, z = v.co
        n = noise.noise(v.co * 9) * .5 + noise.noise(v.co * 37) * .5
        c = [tan[k] * (1 + .22 * n) for k in range(3)] + [1]
        if z > 1.07 and x > -.2: c = dark
        if z < .72 + .04*n and -.3 < x < .48: c = cream       # belly
        if x < -.73: c = cream
        if x > .66: c = cream
        if z < .09: c = lin('3A261A')
        if any((x-a)**2 + (z-b)**2 < .00072 for a, b in spots) and abs(y) > .1: c = cream
        col.data[i].color = c
    for p in me.polygons: p.use_smooth = True
    ear = mat('ear', 'B9723C', .85); inner = mat('inner', 'E8B7A0', .8); eye = mat('eye', '1C0F08', .12); hoof = mat('nose', '2A1A12', .45)
    for side in (-1, 1):
        for nm, m_, sc, off in (('ear', ear, (.05, .022, .15), 0), ('earin', inner, (.028, .012, .11), -.017)):
            b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=3, radius=1)
            for v in b.verts:
                v.co = Vector((v.co.x*sc[0]*(1 - .45*max(v.co.z, 0)), v.co.y*sc[1], v.co.z*sc[2]))
            o = obj(nm, b, m_, True); o.location = (-.49, -.06 + side*.11 + off, 1.66); o.rotation_euler = (-side*.55, .42, 0)
        for nm, pos, r, m_ in (('eye', (-.625, -.075 + side*.092, 1.52), .025, eye), ('nostril', (-.815, -.135 + side*.02, 1.42), .02, hoof)):
            b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=3, radius=r)
            o = obj(nm, b, m_, True); o.location = pos
    export(name)

pavilion()
deer('deer')
print('done')
