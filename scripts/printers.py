# Draws the printer pictures in public/printers/. Everything is modeled here from plain shapes, so the pictures are the project's own: no maker's photos or logos.
# Each printer is drawn from the same spot with its light off and on, so the page can fade from one to the other. One with a heatbed light is also drawn with that alone (bed), with both, and with the red it has while the bed heats (hot, hotboth).
# The print head is a picture of its own, and so is the filament tube of an open printer, so the page can move them during a print. mask is where a head can be seen past the frame, and motion.js says how far it may go.
# Needs Blender as a Python module and Pillow (pip install bpy pillow). Run: python scripts/printers.py <folder for the pictures> [model ...] [--quick]
import bpy, sys, math, os, json, fcntl
from mathutils import Matrix, Vector
from PIL import Image
from bpy_extras.object_utils import world_to_camera_view

args = [a for a in sys.argv[1:] if not a.startswith('--')]; quick = '--quick' in sys.argv
out = args[0]; os.makedirs(out, exist_ok=True)

def mat(name, color, rough=.5, metal=0, glow=None, power=1, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if glow: b.inputs['Emission Color'].default_value = (*glow, 1); b.inputs['Emission Strength'].default_value = power
    return m
def grain(m, scale=900, strength=.12):  # The fine texture of molded plastic.
    t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; b = t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = .0004
    c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs['Fac'], b.inputs['Height']); t.links.new(b.outputs['Normal'], t.nodes['Principled BSDF'].inputs['Normal']); return m
def glass(name, tint):  # Tinted sheet: lets light straight through and mirrors a little, more at a flat angle.
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); x = t.nodes.new('ShaderNodeMixShader'); a = t.nodes.new('ShaderNodeBsdfTransparent'); g = t.nodes.new('ShaderNodeBsdfGlossy'); f = t.nodes.new('ShaderNodeFresnel')
    a.inputs['Color'].default_value = (*tint, 1); g.inputs['Roughness'].default_value = .02; f.inputs['IOR'].default_value = 1.45
    t.links.new(f.outputs[0], x.inputs[0]); t.links.new(a.outputs[0], x.inputs[1]); t.links.new(g.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); return m

def finish(o, m, bevel=0, seg=3):
    o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = True
    return o
def box(m, x0, x1, y0, y1, z0, z1, bevel=.0015, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); o = bpy.context.object; o.scale = (x1-x0, y1-y0, z1-z0); bpy.ops.object.transform_apply(scale=True); return finish(o, m, bevel, seg)
def rod(m, a, b, r):
    a, b = Vector(a), Vector(b); d = b-a; bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, location=(a+b)/2, vertices=48); o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return finish(o, m)
def pill(m, x0, x1, y0, y1, z0, z1, r):  # A box with round corners seen from the front.
    s = []; n = 10
    for cx, cz, a in ((x1-r, z1-r, 0), (x0+r, z1-r, 90), (x0+r, z0+r, 180), (x1-r, z0+r, 270)): s += [(cx+r*math.cos(math.radians(a+90*i/n)), cz+r*math.sin(math.radians(a+90*i/n))) for i in range(n+1)]
    me = bpy.data.meshes.new('p'); k = len(s); me.from_pydata([(x, y0, z) for x, z in s]+[(x, y1, z) for x, z in s], [], [list(range(k)), list(range(k, 2*k))[::-1]]+[[i, i+k, (i+1) % k+k, (i+1) % k] for i in range(k)])
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(); bpy.ops.object.mode_set(mode='OBJECT'); return finish(o, m, .0012)
def tube(m, points, r):  # A cable or filament tube through these points.
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 24; n = c.splines.new('BEZIER'); n.bezier_points.add(len(points)-1)
    for b, at in zip(n.bezier_points, points): b.co = at; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def cut(o, x0, x1, y0, y1, z0, z1, r=.014):  # A window with round corners through a side wall.
    k = pill(o.data.materials[0], y0, y1, x0, x1, z0, z1, r); k.data.transform(Matrix(((0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))); k.data.flip_normals(); k.modifiers.clear(); k.hide_render = True
    b = o.modifiers.new('c', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = k; b.solver = 'EXACT'; o.modifiers.move(len(o.modifiers)-1, 0)
def pane(m, x, y0, y1, z0, z1):  # One sheet without thickness. Seen this flat, the back of a thick one would mirror everything.
    me = bpy.data.meshes.new('g'); me.from_pydata([(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], [], [(0, 1, 2, 3)]); me.materials.append(m); o = bpy.data.objects.new('g', me); bpy.context.collection.objects.link(o); return o
def text(m, s, x, y, z, size):
    bpy.ops.object.text_add(location=(x, y, z), rotation=(math.pi/2, 0, 0)); o = bpy.context.object; o.data.body = s; o.data.size = size; o.data.extrude = .0002; o.data.align_x = 'RIGHT'; o.data.materials.append(m); return o
def lamp(name, at, to, size, power, color=(1, 1, 1), sizey=None, along=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = color; l.size = size
    if sizey: l.shape = 'RECTANGLE'; l.size_y = sizey
    o = bpy.data.objects.new(name, l); o.location = at; bpy.context.collection.objects.link(o); z = (Vector(at)-Vector(to)).normalized(); x = Vector(along or (0, 0, 1)); x = (x-x.dot(z)*z).normalized() if along else x.cross(z).normalized(); o.rotation_euler = Matrix((x, z.cross(x), z)).transposed().to_euler(); return o

# Sizes in meters, from the makers' specifications and the look of the machines from the front.
MODELS = {
    'x1c': dict(w=.389, d=.389, h=.457, post=.036, head=.060, foot=.030, skin=(.60, .61, .62), metal=.75, side=(.33, .34, .35), screen=(.115, .068), name='X1C'),
    'p1s': dict(w=.389, d=.389, h=.457, post=.036, head=.050, foot=.030, skin=(.045, .047, .051), metal=0, side=(.032, .033, .036), screen=(.078, .036), name='P1S'),
    'h3c': dict(w=.493, d=.52, h=.587, post=.050, head=.066, foot=.034, skin=(.62, .63, .64), metal=.6, side=(.10, .105, .11), screen=(.130, .074), name='H3C'),
    'x1': dict(w=.389, d=.389, h=.457, post=.036, head=.060, foot=.030, skin=(.50, .51, .52), metal=.3, side=(.30, .31, .32), screen=(.115, .068), name='X1'),
    'x1e': dict(w=.389, d=.389, h=.457, post=.036, head=.060, foot=.030, skin=(.17, .175, .18), metal=.5, side=(.15, .155, .16), screen=(.115, .068), name='X1E', pale=True),
    'p1p': dict(w=.389, d=.389, h=.457, post=.036, head=.050, foot=.030, skin=(.045, .047, .051), metal=0, side=(.032, .033, .036), screen=(.078, .036), name='P1P', open=True),
    'p2s': dict(w=.392, d=.406, h=.478, post=.026, head=.056, foot=.028, skin=(.16, .165, .17), metal=.4, side=(.055, .057, .060), screen=(.128, .074), name='P2S', plain=True, wide=True, pale=True),
    'x2d': dict(w=.392, d=.406, h=.478, post=.026, head=.056, foot=.028, skin=(.075, .078, .083), metal=.4, side=(.045, .047, .050), screen=(.128, .074), name='X2D', plain=True, wide=True, pale=True, two=True, window=(.12, .90, .68, .88)),
    'p3c': dict(w=.413, d=.538, h=.540, post=.030, head=.050, foot=.030, skin=(.085, .088, .093), metal=.3, side=(.045, .047, .050), screen=(.105, .060), name='P3C', plain=True, pale=True, tools=7, bed=.142),
}
H2 = dict(w=.492, d=.514, h=.626, post=.040, left=.012, head=.074, foot=.016, metal=.5, screen=(.112, .062), plain=True, pale=True, tools=0, flush=True, bed=.172)
MODELS.update({
    'h2s': H2 | dict(skin=(.30, .31, .32), side=(.13, .135, .14), name='H2S'),
    'h2d': H2 | dict(skin=(.60, .61, .62), side=(.50, .51, .52), name='H2D', two=True, window=(.12, .90, .42, .86)),
    'h2dpro': H2 | dict(skin=(.045, .046, .048), side=(.022, .023, .025), name='H2D PRO', two=True, window=(.12, .90, .42, .86)),
    'h2c': H2 | dict(skin=(.10, .103, .108), side=(.060, .062, .066), name='H2C', two=True, window=(.12, .90, .42, .86), hotends=6),
})
# The open ones with a bed that moves: across = between the posts, bed = half its width, top = the crossbar, at = how high the arm is.
OPEN = {
    'a1mini': dict(h=.365, base=(-.105, .125, -.135, .125), across=.150, bed=.092, arm=.262, name='A1 mini', one=True, far=1.0),
    'a1': dict(h=.430, base=(-.158, .158, -.185, .165), across=.176, bed=.128, arm=.300, name='A1', far=1.13),
    'a2l': dict(h=.505, base=(-.212, .212, -.240, .200), across=.226, bed=.168, arm=.345, name='A2L', far=1.38, brace=True),
}

def build(k):
    c = MODELS[k]; w, d, h = c['w'], c['d'], c['h']; p, head, foot = c['post'], c['head'], c['foot']; X = w/2; F = -d/2; B = d/2; big = w > .45; tools = c.get('tools', 9 if big else 0); left = c.get('left', p); bare = c.get('open'); win = c.get('window'); flush = c.get('flush'); bed = flush or k == 'h3c'; t = .006
    skin = grain(mat('skin', c['skin'], .42 if c['metal'] else .55, c['metal'])); side = grain(mat('side', c['side'], .5, c['metal']*.6)); black = mat('black', (.012, .012, .013), .35); liner = grain(mat('liner', (.085, .088, .092), .55)); dark = grain(mat('dark', (.028, .029, .031), .5)); steel = mat('steel', (.75, .76, .78), .22, 1); white = grain(mat('white', (.62, .63, .64), .4)); rubber = mat('rubber', (.02, .02, .02), .8); face = mat('face', (.004, .004, .005), .08, coat=1); plate = grain(mat('plate', (.10, .085, .045), .5, .5), 2500, .5); print_ = mat('mark', (.03, .03, .035) if c['metal'] and not c.get('pale') else (.5, .5, .5), .5); brow = dark if flush else skin; gray_ = mat('gray', (.16, .165, .17), .4)
    # Shell
    r = .013
    for s in (-1, 1):
        x0, x1 = sorted((s*X, s*(X-(left if s < 0 else p)))); box(skin, x0, x1, F, F+.05, .012, h, r if False else .007, 6)
        x0, x1 = sorted((s*(X-.001), s*(X-t))); wall = box(side, x0, x1, F+.049 if not bare else -.04, B-.03, .014 if not bare else .05, h-.001, .001)
        if win and s > 0: y0, y1 = F+.05+win[0]*(d-.08), F+.05+win[1]*(d-.08); cut(wall, X-.05, X+.05, y0, y1, win[2]*h, win[3]*h); pane(glass('pane', (.62, .63, .65)), X-.0035, y0-.004, y1+.004, win[2]*h-.004, win[3]*h+.004)
        x0, x1 = sorted((s*X, s*(X-.03))); box(skin, x0, x1, B-.032, B, .012, h, .007, 6)
        for z in () if c.get('plain') or bare else (.10, .2, .3, .4) if big else (.12, .22, .32): box(side, *sorted((s*(X+.0012), s*(X-.002))), F+.09, B-.07, z*h/.457-.0015, z*h/.457+.0015, .0005)
    box(brow, -X+left-.004, X-p+.004, F+.001, F+.05, h-head, h, .004); box(brow, -X+left-.004, X-p+.004, F+.001, F+.05, .012, .012+foot, .004)
    box(side, -X+.02, X-.02, B-.012, B-.002, .014, h-.002); box(dark, -X+.004, X-.004, F+.03, B-.01, .012, .02)
    # Top: a rim with a glass lid
    for s in (-1, 1): box(black, *sorted((s*(X-.002), s*(X-.026))), F+.05, B-.004, h-.006, h+.002, .001)
    box(black, -X+.02, X-.02, B-.03, B-.004, h-.006, h+.002, .001); bare or box(glass('lid', (.75, .76, .78)), -X+.008, X-.008, F+.052, B-.008, h+.002, h+.006, .001)
    if flush: pill(dark, -.06, .05, .02, B-.03, h, h+.018, .006)
    for sx in (-1, 1):
        for y in (F+.04, B-.04): rod(rubber, (sx*(X-.035), y, 0), (sx*(X-.035), y, .014), .014)
    # Inside
    ix = X-.012; z0, z1 = .02, h-.012; bk = B-.05
    box(liner, -ix, ix, bk, bk+.004, z0, z1); front = F+.05 if not bare else -.04; box(liner, -ix, -ix+.004, front, bk, z0, z1); wall = box(liner, ix-.004, ix, front, bk, z0, z1); bare or box(liner, -ix, ix, F+.05, bk, z0, z0+.004)
    if win: cut(wall, ix-.05, ix+.05, y0, y1, win[2]*h, win[3]*h)
    if bare:  # No walls in front: the frame itself shows.
        for s in (-1, 1): box(side, *sorted((s*X, s*(X-.03))), F+.02, B-.02, .012, .012+foot, .003); box(side, *sorted((s*X, s*(X-.03))), F+.02, B-.02, h-head, h-.002, .003)
    zt = h-head-.05 if not (big or tools) else h-head-.125 if tools else h-head-.085
    for x0, x1, a, b in ((-.9, -.12, .10, .72), (.12, .9, .10, .72)): win and x0 > 0 or box(dark, x0*ix, x1*ix, bk-.006, bk+.001, a*h, b*h, .004)
    for x in (-.72*ix, .72*ix, 0): rod(steel, (x, bk-.02 if x == 0 else .02*h, z0), (x, bk-.02 if x == 0 else .02*h, h-head-.03), .004)
    for s in (-1, 1): box(dark, *sorted((s*ix, s*(ix-.018))), F+.055, bk, zt+.005, zt+.028, .002)
    # Gantry and tool head
    gy = -.01; rod(steel, (-ix+.01, gy, zt+.02), (ix-.01, gy, zt+.02), .0045); rod(steel, (-ix+.01, gy, zt-.004), (ix-.01, gy, zt-.004), .0045)
    hx = .02 if not big else .05; hw = .031 if not big else .038
    before = set(bpy.data.objects)
    box(dark, hx-hw, hx+hw, gy-.03, gy+.02, zt-.042, zt+.034, .004); pill(white if not big else dark, hx-hw-.001, hx+hw+.001, gy-.048, gy-.028, zt-.022, zt+.036, .007); rod(black, (hx, gy-.0495, zt+.010), (hx, gy-.046, zt+.010), hw*.55); rod(dark, (hx, gy-.051, zt+.010), (hx, gy-.048, zt+.010), hw*.2)
    for i in range(7):
        a = i*math.tau/7; rod(dark, (hx+hw*.16*math.cos(a), gy-.0502, zt+.010+hw*.16*math.sin(a)), (hx+hw*.5*math.cos(a+.5), gy-.0502, zt+.010+hw*.5*math.sin(a+.5)), .0011)
    box(steel, hx-.012, hx+.012, gy-.022, gy-.002, zt-.052, zt-.042, .002); rod(mat('brass', (.8, .55, .2), .3, 1), (hx, gy-.012, zt-.060), (hx, gy-.012, zt-.05), .003)
    if c.get('two'): rod(mat('brass2', (.8, .55, .2), .3, 1), (hx+.016, gy-.012, zt-.056), (hx+.016, gy-.012, zt-.044), .003); box(steel, hx+.006, hx+.024, gy-.022, gy-.002, zt-.050, zt-.040, .002)
    moving = set(bpy.data.objects)-before; far = min(ix-hw-.022, c.get('bed', .168 if big else .128)); reach = dict(at=(hx, gy-.05, zt), left=-far, right=hx)  # Further right it would be behind the frame.
    for i in range(c.get('hotends', 0)): y = F+.16+i*.034; box(dark, ix-.05, ix-.006, y, y+.026, .60*h, .70*h, .004); box(steel, ix-.035, ix-.02, y+.006, y+.020, .575*h, .60*h, .002); rod(mat('tip', (.8, .55, .2), .3, 1), (ix-.027, y+.013, .565*h), (ix-.027, y+.013, .577*h), .003)
    # Side fan duct
    pill(dark, -ix+.055, -ix+.10, bk-.045, bk-.006, .52*h-.01, zt-.03, .010); pill(dark, -ix+.068, -ix+.098, bk-.04, bk-.006, .42*h, .54*h, .006)
    # Bed
    bz = .36*h if not big else .37*h; bw = c.get('bed', .128 if not big else .168); bf = F+.075; bb = bk-.045
    box(dark, -bw, bw, bf+.01, bb, bz-.016, bz-.006, .002); box(plate, -bw, bw, bf, bb, bz, bz+.0022, .0008); box(steel, -bw, bw, bf+.002, bb, bz-.0035, bz-.0003, .0008)
    box(mat('edge', (.05, .17, .55), .35, .3) if k == 'h3c' else gray_ if flush else white, -bw-.002, bw+.002, bf-.006, bf+.004, bz-.014, bz-.001, .002)
    for x in (-.6*bw, .6*bw): rod(black, (x, bf+.03, bz-.03), (x, bf+.03, bz-.014), .011)
    box(dark, -.02, .02, bb-.01, bk-.01, bz-.03, bz-.008, .003)
    if bed: bar = mat('bar', (.45, .5, .55), .3, glow=(.16, .42, 1), power=0); box(dark, -bw+.006, bw-.006, bf-.004, bf+.02, bz-.022, bz-.012, .001); box(bar, -bw+.01, bw-.01, bf-.0055, bf+.006, bz-.026, bz-.019, .001)
    if tools:  # The rack with its tools behind the top of the door
        ry = F+.085; ztop = h-head-.004; pill(dark, -ix+.022, ix-.022, ry, ry+.05, ztop-.062, ztop, .006); amber = mat('amber', (.75, .25, .03), .4)
        for i in range(tools):
            x = (i-(tools-1)/2)*(2*ix-.085)/tools; pill(white, x-.0145, x+.0145, ry-.002, ry+.003, ztop-.054, ztop-.008, .005); pill(black, x-.0125, x+.0125, ry-.0035, ry+.002, ztop-.052, ztop-.010, .004); box(amber, x-.006, x+.006, ry-.005, ry, ztop-.026, ztop-.017, .001); box(steel, x-.0018, x+.0018, ry-.005, ry, ztop-.047, ztop-.037, .0006)
            pill(dark, x-.0105, x+.0105, ry-.004, ry+.02, ztop-.098, ztop-.070, .004); pill(white, x-.0055, x+.0055, ry-.006, ry, ztop-.094, ztop-.076, .002)
    # Door: glass with a black border, hinges and a handle
    d0, d1 = -X+left-.003, X-p+.003; dz0, dz1 = .012+foot-.004, h-head+.004; dy = F-.004; e = .011
    if not bare:
        box(glass('door', (.80, .81, .83)), d0, d1, dy, dy+.004, dz0, dz1, .0008)
        for a in ((d0, d0+e, dz0, dz1), (d1-e, d1, dz0, dz1), (d0+e, d1-e, dz0, dz0+e), (d0+e, d1-e, dz1-e, dz1)): box(black, a[0], a[1], dy+.0008, dy+.0036, a[2], a[3], 0)
        for z in (dz0+.03, dz1-.03): rod(dark, (d0+.006, dy-.002, z), (d0+.006, dy+.001, z), .0045); rod(dark, (d0+.024, dy-.002, z), (d0+.024, dy+.001, z), .0045)
        if big or tools: pill(dark, d1-.013, d1+.005, dy-.016, dy+.001, .42*h, .54*h, .004)
        else: pill(white, d1-.030, d1+.014, dy-.013, dy, .5*h-.008, .5*h+.008, .0075)
    # Screen
    knob = k in ('p1s', 'p1p'); sw, sh = c['screen']; sx = -X+p+(.004 if not big else .012); st = h+(.018 if c.get('wide') else .010) if not (big or tools) else h-.006
    if c.get('wide'): sx = -X+.014
    if flush: sx = -X+left+.006
    if knob: st = h-.004
    box(dark, sx+.02, sx+sw-.02, F-.004, F+.01, st-sh+.01, st-.012); pill(face, sx, sx+sw, F-.016, F-.004, st-sh, st, .007 if not knob else .004)
    glow = mat('glow', (0, 0, 0), .08, glow=(.35, .75, .5), power=0); gray = mat('ui', (0, 0, 0), .08, glow=(.45, .5, .55), power=0); q = F-.0163
    if knob: rod(white, (sx+sw+.018, F-.012, st-sh/2), (sx+sw+.018, F, st-sh/2), .012); box(gray, sx+.01, sx+.034, q-.0002, q+.001, st-sh+.009, st-.009, 0); [box(gray, sx+.04, sx+.068, q-.0002, q+.001, st-.012-i*.008, st-.0095-i*.008, 0) for i in range(3)]
    else:
        for i in range(5): box(gray if i else glow, sx+.007, sx+.011, q-.0002, q+.001, st-.016-i*sh*.16, st-.012-i*sh*.16, 0)
        box(gray, sx+.6*sw, sx+.93*sw, q-.0002, q+.001, st-.78*sh, st-.16*sh, 0); box(glow, sx+.18*sw, sx+.54*sw, q-.0002, q+.001, st-.34*sh, st-.18*sh, 0); [box(gray, sx+.18*sw, sx+(.5-.06*i)*sw, q-.0002, q+.001, st-(.48+.13*i)*sh, st-(.43+.13*i)*sh, 0) for i in range(3)]
    text(print_, c['name'], X-p-.004, F+.0005, h-head*.5-.006, .017 if not big else .022)
    # The chamber light: strips along the top of the sides
    led = mat('led', (.6, .6, .6), .4, glow=(.93, .97, 1), power=0); lights = []
    for s in ((-1, 1) if big or tools else (-1,)):
        z = h-head-.02 if not (big or tools) else h-head-.075 if tools else h-head-.02; box(led, *sorted((s*(ix-.004), s*(ix-.008))), F+.07, F+.07+.5*d, z, z+.007, 0)
        lights.append(lamp('chamber', (s*(ix-.012), F+.07+.25*d, z), (-s*.05, .03, .12*h), .45*d, 0, (.92, .96, 1), .012, (0, 1, 0)))
    # A soft second one stands in for light that the pale walls and parts scatter.
    lights.append(lamp('scatter', (0, F+.09, h-head-.015), (0, .06, 0), .5*w, 0, (.92, .96, 1), .05))
    # The heatbed light: a strip under the front edge of the bed that shines down.
    if bed: lights += [lamp('bed', (0, bf+.004, bz-.028), (0, bf+.03, 0), .014, 0, (.74, .87, 1), 2*bw-.03, (0, 1, 0)), lamp('bed2', (0, .5*(bf+bb), bz-.045), (0, .5*(bf+bb), 0), 1.2*bw, 0, (.74, .87, 1), 1.2*bw)]
    return c, dict(led=led, glow=glow, gray=gray, lights=lights, scale=(w*d)/(.389*.389), head=moving, reach=reach, **(dict(bar=bar) if bed else {}))

def build_open(k):  # A moving bed in front of one or two posts. Its light sits beside the camera at the left end of the arm.
    c = OPEN[k]; h, za, bw, ac = c['h'], c['arm'], c['bed'], c['across']; x0, x1, y0, y1 = c['base']; one = c.get('one')
    shell = grain(mat('shell', (.60, .61, .62), .45)); metal = grain(mat('metal', (.55, .56, .58), .38, .6)); gray_ = grain(mat('gray', (.20, .205, .215), .5)); dark = grain(mat('dark', (.028, .029, .031), .5)); black = mat('black', (.012, .012, .013), .35); steel = mat('steel', (.75, .76, .78), .22, 1); brass = mat('brass', (.8, .55, .2), .3, 1); rubber = mat('rubber', (.02, .02, .02), .8); face = mat('face', (.004, .004, .005), .08, coat=1); plate = grain(mat('plate', (.10, .085, .045), .5, .5), 2500, .5)
    # Base
    box(shell, x0, x1, y0, y1, .014, .056, .008, 5); box(dark, x0+.012, x1-.012, y0+.012, y1-.012, .008, .016, .002)
    for x in (x0+.03, x1-.03):
        for y in (y0+.03, y1-.03): rod(rubber, (x, y, 0), (x, y, .012), .013)
    for x in (-.35*bw, .35*bw): box(steel, x-.006, x+.006, y0+.02, y1-.02, .056, .061, .001)
    # Bed
    bz = .084; yb = -.018; box(gray_, -bw*.55, bw*.55, yb-bw*.6, yb+bw*.6, .061, .074, .003); box(dark, -bw, bw, yb-bw, yb+bw, .074, .081, .002); box(steel, -bw, bw, yb-bw, yb+bw, .0812, .0835, .0008); box(plate, -bw, bw, yb-bw-.003, yb+bw, bz, bz+.002, .0008); box(dark, -.03, .03, yb-bw-.012, yb-bw-.002, bz-.0005, bz+.0015, .001)
    # Posts
    py = .045; pw = .019; top = h-.012
    for s in ((1,) if one else (-1, 1)):
        x = s*ac; box(metal, x-pw, x+pw, py, py+.042, .02, top, .005, 4); box(dark, x-.004, x+.004, py-.0006, py+.001, .07, top-.02, 0); box(gray_, x-pw-.003, x+pw+.003, py-.005, py+.048, top-.012, top+.006, .004); box(gray_ if not one else shell, x-pw-.004, x+pw+.004, py-.03, py+.075, .010, .058, .006, 4)
        if c.get('brace'): rod(dark, (x, py+.03, .78*top), (x, py+.15, .045), .006); box(dark, x-pw, x+pw, py+.07, py+.17, .010, .040, .004)
    if one: box(shell, x1-.02, ac+pw+.009, y0+.06, y1+.006, .013, .0565, .008, 5)
    else: box(metal, -ac+pw, ac-pw, py+.006, py+.036, top-.026, top-.002, .004); box(gray_, -ac, ac, py-.005, py+.06, .012, .034, .004)
    # Arm, its motor and the camera with the light
    ax = -ac-.030 if not one else -.135; ay = py-.030; r = ac+.026
    box(metal, ax, r-.01, ay, ay+.020, za-.013, za+.013, .003); box(steel, ax+.01, r-.05, ay-.003, ay, za-.005, za+.005, .0008); [box(dark, x-.0015, x+.0015, ay-.0036, ay-.0028, za-.0015, za+.0015, 0) for x in [ax+.03+i*.028 for i in range(int((r-ax-.10)/.028))]]
    box(shell, ac-.030, r+.014, ay-.014, py+.030, za-.030, za+.026, .007, 5); box(gray_, ac-.022, r-.004, ay-.006, py+.01, za+.026, za+.042, .004)
    box(gray_, ax-.008, ax+.014, ay-.006, ay+.026, za-.018, za+.018, .004); box(gray_, ax-.004, ax+.006, ay, ay+.018, za-.046, za-.016, .002); box(dark, ax-.018, ax+.030, ay-.010, ay+.022, za-.060, za-.044, .004)
    rod(face, (ax-.004, ay+.006, za-.0615), (ax-.004, ay+.006, za-.058), .005); led = mat('led', (.6, .6, .6), .4, glow=(.96, .97, 1), power=0); box(led, ax+.008, ax+.026, ay-.0115, ay+.016, za-.0625, za-.056, .001)
    # Tool head
    hx = -.030 if not one else -.040; hw = .027; hy = ay-.046
    before = set(bpy.data.objects)
    box(gray_, hx-hw+.002, hx+hw-.002, hy+.006, ay-.002, za-.040, za+.046, .004); pill(shell, hx-hw, hx+hw, hy-.004, hy+.022, za-.030, za+.052, .009); rod(black, (hx, hy-.0055, za+.006), (hx, hy, za+.006), .014); rod(gray_, (hx, hy-.0065, za+.006), (hx, hy, za+.006), .005)
    for i in range(7): a = i*math.tau/7; rod(gray_, (hx+.004*math.cos(a), hy-.0062, za+.006+.004*math.sin(a)), (hx+.0128*math.cos(a+.5), hy-.0062, za+.006+.0128*math.sin(a+.5)), .0009)
    box(dark, hx-.018, hx+.018, hy+.002, hy+.030, za-.046, za-.028, .003); box(steel, hx-.009, hx+.009, hy+.008, hy+.024, za-.056, za-.046, .002); rod(brass, (hx, hy+.016, za-.064), (hx, hy+.016, za-.055), .003)
    rod(gray_, (hx-.006, hy+.014, za+.050), (hx-.006, hy+.014, za+.082), .004); rod(black, (hx+.012, hy+.014, za+.050), (hx+.012, hy+.014, za+.064), .005)
    # Filament tube and cable
    moving = set(bpy.data.objects)-before; reach = dict(at=(hx, hy, za), left=max(ax+.055, -bw), right=min(ac-.075, bw))
    e = r-.022; mid = (hx+.012+e)/2; up = za+.064+.52*(e-hx)*.9
    feed = tube(black, [(hx+.012, hy+.014, za+.060), (hx+.030, hy+.018, za+.060+.55*(up-za-.06)), (mid, 0, up), (e-.014, ay+.01, za+.050+.55*(up-za-.05)), (e, ay+.012, za+.040)], .0021)
    reach.update(tube=((hx+.012, hy+.014, za+.060), (e, ay+.012, za+.040)))
    tube(black, [(r+.010, ay+.012, za-.006), (r+.036, ay+.016, za-.05), (r+.042, ay+.02, .5*za), (r+.030, ay+.024, .075), (ac+pw, py+.02, .040)], .0032)
    # Screen, leaning back at the front right
    glow = mat('glow', (0, 0, 0), .08, glow=(.35, .75, .5), power=0); gray = mat('ui', (0, 0, 0), .08, glow=(.45, .5, .55), power=0); parts = []; sw, sh = (.078, .046) if one else (.086, .054)
    parts += [pill(face, 0, sw, -.006, .006, 0, sh, .006), box(glow, .009, .030, -.0064, -.005, sh-.016, sh-.009, 0), box(gray, .036, sw-.009, -.0064, -.005, .012, sh-.009, 0)]+[box(gray, .009, .028-.005*i, -.0064, -.005, sh-.024-.008*i, sh-.021-.008*i, 0) for i in range(2)]
    box(dark, x1-sw+.030, x1-.006, y0-.020, y0+.004, .018, .040, .004); lean = Matrix.Translation((x1-sw+.012, y0-.040, .020)) @ Matrix.Rotation(math.radians(-38), 4, 'X')
    bpy.context.view_layer.update()
    for o in parts: o.matrix_world = lean @ o.matrix_world
    text(mat('mark', (.05, .05, .055), .5), c['name'], -.02 if not one else 0, y0-.0003, .029, .015)
    lights = [lamp('chamber', (ax+.017, ay-.03, za-.066), (.02, -.09, bz), .02, 0, (.95, .97, 1), .02), lamp('scatter', (0, yb-.02, za-.05), (0, yb, 0), bw, 0, (.95, .97, 1), bw)]
    return dict(w=2*ac, d=y1-y0, h=up), dict(led=led, glow=glow, gray=gray, lights=lights, scale=.75*(c['bed']/.128)**2, head=moving, reach=reach, feed={feed})

def scene(k):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; c, on = build(k) if k in MODELS else build_open(k); w, d, h = c['w'], c['d'], c['h']
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .62, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = .16
    f = 1.15 if k in ('p1s', 'p1p') else 1.3 if k in ('h2dpro', 'p3c', 'x2d', 'h2c') else 1
    lamp('key', (-1.3, -1.7, 1.7), (0, 0, .22), 1.0, 34*f); lamp('fill', (1.6, -1.5, .7), (0, 0, .2), 1.2, 9*f, (.85, .92, 1)); lamp('rim', (1.5, 1.2, 1.3), (0, 0, .3), .8, 45*f, (.85, .92, 1)); lamp('rim2', (-1.6, .9, .9), (0, 0, .25), .8, 25*f)
    lamp('card', (-1.15, -2.3, .5), (0, 0, .25), .3, .9, (.9, .95, 1), 1.9, (1, 0, .28))  # Seen only as a soft streak in the glass.
    cam = bpy.data.cameras.new('c'); cam.lens = 85; o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; to = Vector((0, 0, h*.5)); a = math.radians(24); far = 2.05*max(h, .457)/.457*1.06 if k in MODELS else 2.17*OPEN[k]['far']
    o.location = to+Vector((math.sin(a)*far, -math.cos(a)*far, .30*far/2.05)); o.rotation_euler = (to-o.location).to_track_quat('-Z', 'Y').to_euler()
    r = s.render; r.engine = 'CYCLES'; r.film_transparent = True; r.resolution_x, r.resolution_y = (450, 500) if quick else (900, 1000); r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .35
    y = s.cycles; y.device = 'CPU'; y.samples = 64 if quick else 160; y.adaptive_threshold = .03; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.transparent_max_bounces = 16; y.max_bounces = 8; y.sample_clamp_indirect = 4
    return s, on

for k in args[1:] or [*MODELS, *OPEN]:
    s, on = scene(k)
    r, things, lamps = s.render, [o for o in bpy.data.objects if o.type not in ('LIGHT', 'CAMERA')], [o for o in bpy.data.objects if o.type == 'LIGHT']; head, feed, samples = on['head'], on.get('feed', set()), s.cycles.samples
    glass_ = [o for o in things if o.data.materials and o.data.materials[0].name in ('door', 'lid', 'pane')]
    def light(name):
        top, under, hot = name in ('on', 'both', 'hotboth'), name not in ('off', 'on'), name.startswith('hot'); lit = top or under
        if 'bar' in on: on['bar'].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, .05, .025, 1) if hot else (.16, .42, 1, 1)
        for m, power in ((on['led'], 14*top), (on['glow'], 1.1*lit), (on['gray'], .5*lit), *([(on['bar'], 7*under)] if 'bar' in on else [])): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = power
        for l in on['lights']:
            l.data.energy = (1.1*under if l.name == 'bed' else .55*under if l.name == 'bed2' else (1.3 if top else .10) if l.name.startswith('scatter') else 2.6*top)*on['scale']  # Off keeps what daylight there is in the room.
            if l.name.startswith('bed'): l.data.color = (1, .13, .07) if hot else (.26, .52, 1)
    def shot(name): r.filepath = f'/tmp/{k}-{name}.png'; bpy.ops.render.render(write_still=True); return Image.open(r.filepath).convert('RGBA')
    drawn = {}
    for o in head | feed: o.hide_render = True
    for name in ('off', 'on', 'bed', 'both', 'hot', 'hotboth') if 'bar' in on else ('off', 'on'): light(name); drawn[name] = shot(name)
    # The moving parts alone, still lit and shaded by the rest of the machine.
    for o in lamps: o.visible_camera = False
    for what, parts in (('head', head), ('tube', feed)):
        if not parts: continue
        for o in head | feed: o.hide_render = False
        for o in things: o.visible_camera = o in parts
        for name in ('off', 'on'):
            light(name); i = shot(f'{what}-{name}')
            if k in MODELS and not MODELS[k].get('open'): i = Image.merge('RGBA', [c.point(lambda v: int(v*.86)) for c in i.split()[:3]]+[i.getchannel('A')])  # Seen through the door.
            drawn[f'{what}-{name}'] = i
    at, cam = on['reach'], s.camera; W, H = r.resolution_x, r.resolution_y
    if k in MODELS:  # A sheet where the head moves, with everything in front of it cut out.
        for o in things: o.visible_camera = True; o.is_holdout = True
        for o in [*head, *glass_]: o.hide_render = True
        sheet = mat('sheet', (1, 1, 1), glow=(1, 1, 1)); box(sheet, -2, 2, at['at'][1], at['at'][1]+.001, -2, 2, 0); s.cycles.samples = 48; drawn['mask'] = shot('mask'); s.cycles.samples = samples
        drawn['mask'] = Image.merge('RGBA', [Image.new('L', drawn['mask'].size, 255)]*3+[drawn['mask'].getchannel('A')])
    # All are cut to the same edges, so one lies exactly over the other.
    full = drawn['off'].copy(); [full.alpha_composite(drawn[n]) for n in ('tube-off', 'head-off') if n in drawn]; edge = full.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); w, h = edge[2]-edge[0], edge[3]-edge[1]
    for n, i in drawn.items(): i.crop(edge).save(f'{out}/{k}-{n}.webp', quality=86, method=6, alpha_quality=95)
    def spot(p): v = world_to_camera_view(s, cam, Vector(p)); return v.x*W, (1-v.y)*H
    def go(x): a, b = spot(at['at']), spot((x, *at['at'][1:])); return [round((b[0]-a[0])/w, 4), round((b[1]-a[1])/h, 4)]
    info = dict(size=[w, h], left=go(at['left']), right=go(at['right']), **(dict(bed=True) if 'bar' in on else {}))
    if 'tube' in at: a, b = map(spot, at['tube']); info['tube'] = [round(v, 4) for v in ((a[0]-edge[0])/w, (a[1]-edge[1])/h, (b[0]-edge[0])/w, (b[1]-edge[1])/h)]
    with open(f'{out}/motion.js', 'a+') as f:  # Several models can be drawn at the same time.
        fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); t = f.read(); known = json.loads(t[t.index('{'):]) if '{' in t else {}; known[k] = info; f.seek(0); f.truncate()
        f.write('// Written by scripts/printers.py. size: of the pictures. left, right: how far the print head may go, as a part of their width and height. tube: where it leaves the head and where it is held. bed: it has a heatbed light.\nexport const MOTION = {\n'+',\n'.join(f'  "{n}": {json.dumps(v)}' for n, v in sorted(known.items()))+'\n}\n')
