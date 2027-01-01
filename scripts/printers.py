# Draws the printer pictures in public/printers/. Everything is modeled here from plain shapes, so the pictures are the project's own: no maker's photos or logos.
# Each printer is drawn twice from the same spot, with its chamber light off and on, so the page can fade from one to the other.
# Needs Blender as a Python module and Pillow (pip install bpy pillow). Run: python scripts/printers.py <folder for the pictures> [model ...] [--quick]
import bpy, sys, math, os
from mathutils import Matrix, Vector
from PIL import Image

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
}

def build(k):
    c = MODELS[k]; w, d, h = c['w'], c['d'], c['h']; p, head, foot = c['post'], c['head'], c['foot']; X = w/2; F = -d/2; B = d/2; big = k == 'h3c'; t = .006
    skin = grain(mat('skin', c['skin'], .42 if c['metal'] else .55, c['metal'])); side = grain(mat('side', c['side'], .5, c['metal']*.6)); black = mat('black', (.012, .012, .013), .35); liner = grain(mat('liner', (.085, .088, .092), .55)); dark = grain(mat('dark', (.028, .029, .031), .5)); steel = mat('steel', (.75, .76, .78), .22, 1); white = grain(mat('white', (.62, .63, .64), .4)); rubber = mat('rubber', (.02, .02, .02), .8); face = mat('face', (.004, .004, .005), .08, coat=1); plate = grain(mat('plate', (.10, .085, .045), .5, .5), 2500, .5); print_ = mat('mark', (.03, .03, .035) if c['metal'] else (.5, .5, .5), .5)
    # Shell
    r = .013
    for s in (-1, 1):
        x0, x1 = sorted((s*X, s*(X-p))); box(skin, x0, x1, F, F+.05, .012, h, r if False else .007, 6)
        x0, x1 = sorted((s*(X-.001), s*(X-t))); box(side, x0, x1, F+.049, B-.03, .014, h-.001, .001)
        x0, x1 = sorted((s*X, s*(X-.03))); box(skin, x0, x1, B-.032, B, .012, h, .007, 6)
        for z in (.10, .2, .3, .4) if big else (.12, .22, .32): box(side, *sorted((s*(X+.0012), s*(X-.002))), F+.09, B-.07, z*h/.457-.0015, z*h/.457+.0015, .0005)
    box(skin, -X+p-.004, X-p+.004, F+.001, F+.05, h-head, h, .004); box(skin, -X+p-.004, X-p+.004, F+.001, F+.05, .012, .012+foot, .004)
    box(side, -X+.02, X-.02, B-.012, B-.002, .014, h-.002); box(dark, -X+.004, X-.004, F+.03, B-.01, .012, .02)
    # Top: a rim with a glass lid
    for s in (-1, 1): box(black, *sorted((s*(X-.002), s*(X-.026))), F+.05, B-.004, h-.006, h+.002, .001)
    box(black, -X+.02, X-.02, B-.03, B-.004, h-.006, h+.002, .001); box(glass('lid', (.75, .76, .78)), -X+.008, X-.008, F+.052, B-.008, h+.002, h+.006, .001)
    for sx in (-1, 1):
        for y in (F+.04, B-.04): rod(rubber, (sx*(X-.035), y, 0), (sx*(X-.035), y, .014), .014)
    # Inside
    ix = X-.012; z0, z1 = .02, h-.012; bk = B-.05
    box(liner, -ix, ix, bk, bk+.004, z0, z1); box(liner, -ix, -ix+.004, F+.05, bk, z0, z1); box(liner, ix-.004, ix, F+.05, bk, z0, z1); box(liner, -ix, ix, F+.05, bk, z0, z0+.004)
    zt = h-head-.05 if not big else h-head-.125
    for x0, x1, a, b in ((-.9, -.12, .10, .72), (.12, .9, .10, .72)): box(dark, x0*ix, x1*ix, bk-.006, bk+.001, a*h, b*h, .004)
    for x in (-.72*ix, .72*ix, 0): rod(steel, (x, bk-.02 if x == 0 else .02*h, z0), (x, bk-.02 if x == 0 else .02*h, h-head-.03), .004)
    for s in (-1, 1): box(dark, *sorted((s*ix, s*(ix-.018))), F+.055, bk, zt+.005, zt+.028, .002)
    # Gantry and tool head
    gy = -.01; rod(steel, (-ix+.01, gy, zt+.02), (ix-.01, gy, zt+.02), .0045); rod(steel, (-ix+.01, gy, zt-.004), (ix-.01, gy, zt-.004), .0045)
    hx = .02 if not big else .05; hw = .031 if not big else .038
    box(dark, hx-hw, hx+hw, gy-.03, gy+.02, zt-.042, zt+.034, .004); pill(white if not big else dark, hx-hw-.001, hx+hw+.001, gy-.048, gy-.028, zt-.022, zt+.036, .007); rod(black, (hx, gy-.0495, zt+.010), (hx, gy-.046, zt+.010), hw*.55); rod(dark, (hx, gy-.051, zt+.010), (hx, gy-.048, zt+.010), hw*.2)
    for i in range(7):
        a = i*math.tau/7; rod(dark, (hx+hw*.16*math.cos(a), gy-.0502, zt+.010+hw*.16*math.sin(a)), (hx+hw*.5*math.cos(a+.5), gy-.0502, zt+.010+hw*.5*math.sin(a+.5)), .0011)
    box(steel, hx-.012, hx+.012, gy-.022, gy-.002, zt-.052, zt-.042, .002); rod(mat('brass', (.8, .55, .2), .3, 1), (hx, gy-.012, zt-.060), (hx, gy-.012, zt-.05), .003)
    # Side fan duct
    pill(dark, -ix+.055, -ix+.10, bk-.045, bk-.006, .52*h-.01, zt-.03, .010); pill(dark, -ix+.068, -ix+.098, bk-.04, bk-.006, .42*h, .54*h, .006)
    # Bed
    bz = .36*h if not big else .37*h; bw = .128 if not big else .168; bf = F+.075; bb = bk-.045
    box(dark, -bw, bw, bf+.01, bb, bz-.016, bz-.006, .002); box(plate, -bw, bw, bf, bb, bz, bz+.0022, .0008); box(steel, -bw, bw, bf+.002, bb, bz-.0035, bz-.0003, .0008)
    box(mat('edge', (.05, .17, .55), .35, .3) if big else white, -bw-.002, bw+.002, bf-.006, bf+.004, bz-.014, bz-.001, .002)
    for x in (-.6*bw, .6*bw): rod(black, (x, bf+.03, bz-.03), (x, bf+.03, bz-.014), .011)
    box(dark, -.02, .02, bb-.01, bk-.01, bz-.03, bz-.008, .003)
    if big:  # The rack with nine tools behind the top of the door
        ry = F+.085; ztop = h-head-.004; pill(dark, -ix+.022, ix-.022, ry, ry+.05, ztop-.062, ztop, .006); amber = mat('amber', (.75, .25, .03), .4)
        for i in range(9):
            x = (i-4)*(2*ix-.085)/9; pill(white, x-.0145, x+.0145, ry-.002, ry+.003, ztop-.054, ztop-.008, .005); pill(black, x-.0125, x+.0125, ry-.0035, ry+.002, ztop-.052, ztop-.010, .004); box(amber, x-.006, x+.006, ry-.005, ry, ztop-.026, ztop-.017, .001); box(steel, x-.0018, x+.0018, ry-.005, ry, ztop-.047, ztop-.037, .0006)
            pill(dark, x-.0105, x+.0105, ry-.004, ry+.02, ztop-.098, ztop-.070, .004); pill(white, x-.0055, x+.0055, ry-.006, ry, ztop-.094, ztop-.076, .002)
    # Door: glass with a black border, hinges and a handle
    dx = X-p+.003; dz0, dz1 = .012+foot-.004, h-head+.004; dy = F-.004; e = .011
    box(glass('door', (.80, .81, .83)), -dx, dx, dy, dy+.004, dz0, dz1, .0008)
    for a in ((-dx, -dx+e, dz0, dz1), (dx-e, dx, dz0, dz1), (-dx+e, dx-e, dz0, dz0+e), (-dx+e, dx-e, dz1-e, dz1)): box(black, a[0], a[1], dy+.0008, dy+.0036, a[2], a[3], 0)
    for z in (dz0+.03, dz1-.03): rod(dark, (-dx+.006, dy-.002, z), (-dx+.006, dy+.001, z), .0045); rod(dark, (-dx+.024, dy-.002, z), (-dx+.024, dy+.001, z), .0045)
    if big: pill(dark, dx-.013, dx+.005, dy-.016, dy+.001, .42*h, .54*h, .004)
    else: pill(white, dx-.030, dx+.014, dy-.013, dy, .5*h-.008, .5*h+.008, .0075)
    # Screen
    sw, sh = c['screen']; sx = -X+p+(.004 if not big else .012); st = h+.010 if not big else h-.006
    if k == 'p1s': st = h-.004
    box(dark, sx+.02, sx+sw-.02, F-.004, F+.01, st-sh+.01, st-.012); pill(face, sx, sx+sw, F-.016, F-.004, st-sh, st, .007 if k != 'p1s' else .004)
    glow = mat('glow', (0, 0, 0), .08, glow=(.35, .75, .5), power=0); gray = mat('ui', (0, 0, 0), .08, glow=(.45, .5, .55), power=0); q = F-.0163
    if k == 'p1s': rod(white, (sx+sw+.018, F-.012, st-sh/2), (sx+sw+.018, F, st-sh/2), .012); box(gray, sx+.01, sx+.034, q-.0002, q+.001, st-sh+.009, st-.009, 0); [box(gray, sx+.04, sx+.068, q-.0002, q+.001, st-.012-i*.008, st-.0095-i*.008, 0) for i in range(3)]
    else:
        for i in range(5): box(gray if i else glow, sx+.007, sx+.011, q-.0002, q+.001, st-.016-i*sh*.16, st-.012-i*sh*.16, 0)
        box(gray, sx+.6*sw, sx+.93*sw, q-.0002, q+.001, st-.78*sh, st-.16*sh, 0); box(glow, sx+.18*sw, sx+.54*sw, q-.0002, q+.001, st-.34*sh, st-.18*sh, 0); [box(gray, sx+.18*sw, sx+(.5-.06*i)*sw, q-.0002, q+.001, st-(.48+.13*i)*sh, st-(.43+.13*i)*sh, 0) for i in range(3)]
    text(print_, c['name'], X-p-.004, F+.0005, h-head*.5-.006, .017 if not big else .022)
    # The chamber light: strips along the top of the sides
    led = mat('led', (.6, .6, .6), .4, glow=(.93, .97, 1), power=0); lights = []
    for s in ((-1, 1) if big else (-1,)):
        z = h-head-.02 if not big else h-head-.075; box(led, *sorted((s*(ix-.004), s*(ix-.008))), F+.07, F+.07+.5*d, z, z+.007, 0)
        lights.append(lamp('chamber', (s*(ix-.012), F+.07+.25*d, z), (-s*.05, .03, .12*h), .45*d, 0, (.92, .96, 1), .012, (0, 1, 0)))
    # A soft second one stands in for light that the pale walls and parts scatter.
    lights.append(lamp('scatter', (0, F+.09, h-head-.015), (0, .06, 0), .5*w, 0, (.92, .96, 1), .05))
    return c, dict(led=led, glow=glow, gray=gray, lights=lights, scale=(w*d)/(.389*.389))

def scene(k):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; c, on = build(k); w, d, h = c['w'], c['d'], c['h']
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .62, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = .16
    f = 1.15 if k == 'p1s' else 1
    lamp('key', (-1.3, -1.7, 1.7), (0, 0, .22), 1.0, 34*f); lamp('fill', (1.6, -1.5, .7), (0, 0, .2), 1.2, 9*f, (.85, .92, 1)); lamp('rim', (1.5, 1.2, 1.3), (0, 0, .3), .8, 45*f, (.85, .92, 1)); lamp('rim2', (-1.6, .9, .9), (0, 0, .25), .8, 25*f)
    lamp('card', (-1.15, -2.3, .5), (0, 0, .25), .3, .9, (.9, .95, 1), 1.9, (1, 0, .28))  # Seen only as a soft streak in the glass.
    cam = bpy.data.cameras.new('c'); cam.lens = 85; o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; to = Vector((0, 0, h*.5)); a = math.radians(24); far = 2.05*max(h, .457)/.457*1.06
    o.location = to+Vector((math.sin(a)*far, -math.cos(a)*far, .30*far/2.05)); o.rotation_euler = (to-o.location).to_track_quat('-Z', 'Y').to_euler()
    r = s.render; r.engine = 'CYCLES'; r.film_transparent = True; r.resolution_x, r.resolution_y = (450, 500) if quick else (900, 1000); r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .35
    y = s.cycles; y.device = 'CPU'; y.samples = 64 if quick else 384; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.transparent_max_bounces = 16; y.max_bounces = 8; y.sample_clamp_indirect = 4
    return s, on

for k in args[1:] or MODELS:
    s, on = scene(k)
    for name in ('off', 'on'):
        lit = name == 'on'
        for m, power in ((on['led'], 14), (on['glow'], 1.1), (on['gray'], .5)): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = power if lit else 0
        for i, l in enumerate(on['lights']): l.data.energy = ((1.3 if lit else .10) if l.name.startswith('scatter') else 2.6 if lit else 0)*on['scale']  # Off keeps what daylight there is in the room.
        s.render.filepath = f'/tmp/{k}-{name}.png'; bpy.ops.render.render(write_still=True)
    # Both are cut to the same edges, so one lies exactly over the other.
    a, b = (Image.open(f'/tmp/{k}-{n}.png') for n in ('off', 'on')); edge = a.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    for n, i in (('off', a), ('on', b)): i.crop(edge).save(f'{out}/{k}-{n}.webp', quality=86, method=6, alpha_quality=95)
