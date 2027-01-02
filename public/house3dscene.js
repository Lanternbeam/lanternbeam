// Draws the 3D map with three.js, once for each look. It only draws when something changes, so it costs nothing while you read.
import * as T from '/vendor/three/three.module.min.js'

const H = 4, THICK = .45, D = Math.PI / 180
// What each look makes of the same home. `tone` pulls every color of the furniture towards one color, by how much.
const LOOKS = {
  original: { wall: '#dcc6a2', cap: '#f0e0c2', trim: '#f3eee4', base: '#10243c', glass: '#a9dcf5', tone: ['#000000', 0], sky: ['#fff4e2', '#5f7a95', 1.5], sun: ['#ffe9c9', 1.5], glow: ['#ffc46b', 34] },
  jarvis: { wall: '#0d4a6e', cap: '#6fe9ff', trim: '#1c7fa8', base: '#04192b', glass: '#9ff1ff', tone: ['#0f6a94', .74], lines: '#2fe3ff', sky: ['#bff3ff', '#0a3a5c', 1.7], sun: ['#8fe8ff', 1.1], glow: ['#ffc46b', 40], floors: '#0b3a58' },
  wizard: { wall: 'castle', cap: '#a89a80', trim: '#6b5a42', base: '#4b3a24', glass: '#ffdf8a', tone: ['#5a3315', .3], sky: ['#ffeccb', '#6a5136', 1.5], sun: ['#ffd9a0', 1.6], glow: ['#ff9a2e', 46], teeth: true, towers: ['castle', '#6f1622'], swap: { tile: 'flags', carpet: 'redcarpet' } },
  accord: { wall: '#d9d3c2', cap: '#c8561f', trim: '#7d8a80', base: '#1b2a3c', glass: '#7cc4ff', tone: ['#5a7264', .38], lines: '#7cc4ff', sky: ['#eaf3ff', '#33506e', 1.5], sun: ['#ffe2bd', 1.4], glow: ['#ffb45a', 40], towers: ['#d9d3c2', '#c8561f'], swap: { tile: 'plates', wood: 'plates', carpet: 'plates', stone: 'panels', planks: 'panels' } },
  bastion: { wall: '#2b2f34', cap: '#e0281c', trim: '#4b5158', base: '#0a0b0d', glass: '#ff8375', tone: ['#17191c', .66], lines: '#ff4a3a', sky: ['#dfe6ee', '#2a1416', 1.5], sun: ['#ffffff', 1.5], glow: ['#ff6a4a', 46], towers: ['#1c1f23', '#e0281c'], swap: { tile: 'dark', wood: 'dark', carpet: 'dark', stone: 'black', planks: 'black' } },
}

// ---- Surfaces, drawn here so there are no pictures to load
let seed = 7
const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = list => list[Math.floor(luck() * list.length)]
const planks = (colors, n, gap) => (g, p) => { for (let i = 0; i < n; i++) { let x = -luck() * p / 2; while (x < p) { const w = p * (.3 + luck() * .35); g.fillStyle = pick(colors); g.fillRect(x, i * p / n, w, p / n); g.fillStyle = gap; g.fillRect(x, i * p / n, 2, p / n); x += w } g.fillStyle = gap; g.fillRect(0, i * p / n, p, 1.5) } }
const blocks = (colors, gap, rows) => (g, p) => { g.fillStyle = gap; g.fillRect(0, 0, p, p); for (let r = 0; r < rows; r++) { let x = -luck() * p * .15; while (x < p) { const w = p * (.16 + luck() * .18); g.fillStyle = pick(colors); g.fillRect(x + 2, r * p / rows + 2, w - 4, p / rows - 4); x += w } } }
const diamonds = (a, b, line) => (g, p) => { g.fillStyle = a; g.fillRect(0, 0, p, p); g.fillStyle = b; g.beginPath(); g.moveTo(p / 2, 0); g.lineTo(p, p / 2); g.lineTo(p / 2, p); g.lineTo(0, p / 2); g.fill(); g.strokeStyle = line; g.lineWidth = 4; g.stroke() }
const fuzz = (a, more) => (g, p) => { g.fillStyle = a; g.fillRect(0, 0, p, p); for (let i = 0; i < 900; i++) { g.fillStyle = pick(more); g.fillRect(luck() * p, luck() * p, 2, 2) } }
const plates = (a, b, line, light) => (g, p) => { g.fillStyle = a; g.fillRect(0, 0, p, p); g.fillStyle = b; g.fillRect(p / 2, 0, p / 2, p / 2); g.fillRect(0, p / 2, p / 2, p / 2); g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, p / 2, p / 2); g.strokeRect(p / 2, p / 2, p / 2, p / 2); g.strokeRect(0, 0, p, p); if (light) { g.fillStyle = light; g.fillRect(p * .44, p * .2, p * .025, p * .1) } }
// Pixels, feet that one picture covers, and how it is drawn. The last three are stretched over what they lie on.
const SURFACES = {
  tile: [256, 2.3, diamonds('#a98462', '#b08c69', '#866648')], wood: [512, 6, planks(['#4a2c20', '#543325', '#432619', '#5b3828'], 12, '#2c1810')], carpet: [128, 3, fuzz('#b9a488', ['#ae987b', '#c4b096'])],
  planks: [512, 6.6, planks(['#c79a5f', '#8a3b26', '#6b5a45', '#b98a58', '#7a6a52', '#d0a871'], 10, '#3c2a1c')], stone: [256, 4, blocks(['#c9b591', '#b8a482', '#bd9a72', '#d3c2a2', '#a8977b'], '#8c7c66', 5)],
  castle: [256, 4, blocks(['#9a8f7c', '#8b806e', '#a79b86', '#7f7565'], '#5c5344', 6)], flags: [512, 7, blocks(['#8f7b5e', '#9c8868', '#84714f', '#a5916f'], '#4f3f28', 6)], redcarpet: [128, 3, fuzz('#7a1c22', ['#8a2a2e', '#69141b', '#a8792c'])],
  plates: [256, 4, plates('#4c5b57', '#566662', '#2b3633', '#ffb45a')], panels: [256, 5, plates('#bdb8a8', '#c9c4b5', '#85806f', '#c8561f')], dark: [256, 4, plates('#16181b', '#1d2024', '#3a3f44', '#ff3b2e')], black: [256, 5, plates('#24272b', '#2b2f34', '#0c0d0f', '#ff3b2e')],
  rug: [256, 0, (g, p) => { g.fillStyle = '#33201a'; g.fillRect(0, 0, p, p); const c = ['#8f2f22', '#d8c79a', '#a5482c', '#7c6549']; for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) { g.fillStyle = c[(i * 3 + j * 2 + i * j) % 4]; g.fillRect(8 + i * 49, 8 + j * 41, 43, 35) } }],
  sun: [512, 0, (g, p) => { g.fillStyle = '#eadfc6'; g.fillRect(0, 0, p, p); g.fillStyle = '#4d423b'; g.fillRect(22, 22, p - 44, p - 44); g.translate(p / 2, p / 2); const star = (n, a, b, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, t = i * Math.PI / n; g.lineTo(Math.sin(t) * r, -Math.cos(t) * r) } g.fill() }, disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill() }; star(16, 215, 150, '#eadfc6'); disc(148, '#a58a68'); star(24, 140, 112, '#eadfc6'); disc(100, '#c9b08a'); disc(74, '#4d423b'); star(4, 72, 20, '#eadfc6') }],
  round: [256, 0, (g, p) => { g.fillStyle = '#b7a587'; g.fillRect(0, 0, p, p); g.translate(p / 2, p / 2); ['#7d6a53', '#cdbd9f', '#8f7b62', '#c2b091', '#7d6a53'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, 122 - i * 25, 0, 7); g.fill() }) }],
}
function surface(id) {
  const [px, feet, draw] = SURFACES[id], sheet = document.createElement('canvas'); sheet.width = sheet.height = px; draw(sheet.getContext('2d'), px)
  const t = new T.CanvasTexture(sheet); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (feet) t.repeat.set(1 / feet, 1 / feet); return t
}

// Gives back what the page needs to show a home: its canvas, and ways to look at it. Throws when the browser can't draw in 3D.
export function openScene(house, lookId) {
  const look = LOOKS[lookId] || LOOKS.jarvis, paper = new T.WebGLRenderer({ antialias: true, alpha: true }), scene = new T.Scene(), [x0, d0, x1, d1] = house.bounds, mid = [(x0 + x1) / 2, (d0 + d1) / 2], wide = x1 - x0, deep = d1 - d0, far = Math.hypot(wide, deep)
  paper.setPixelRatio(Math.min(devicePixelRatio, 2)); paper.shadowMap.enabled = true; paper.shadowMap.type = T.PCFSoftShadowMap; paper.shadowMap.autoUpdate = false; paper.shadowMap.needsUpdate = true; paper.setClearColor(0, 0)
  scene.add(new T.HemisphereLight(look.sky[0], look.sky[1], look.sky[2]))
  const sun = new T.DirectionalLight(look.sun[0], look.sun[1] * 1.3); sun.position.set(mid[0] + far * .45, far * .95, -mid[1] + far * .3); sun.target.position.set(mid[0], 0, -mid[1]); sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -far * .62, right: far * .62, top: far * .62, bottom: -far * .62, near: 1, far: far * 2.4 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target)

  // Everything of one surface becomes one shape, so a whole home is drawn in a few steps.
  const piles = new Map(), edges = [], tint = new T.Color(look.tone[0]), v = new T.Vector3(), n = new T.Vector3()
  const real = s => look.swap?.[s] || (['wall', 'cap', 'trim', 'base', 'glass'].includes(s) ? look[s] : s)
  function add(shape, stuff, { flat = false, own = false, line = false } = {}) {
    const s = stuff === 'glass' ? 'glass' : real(stuff), g = shape.index ? shape.toNonIndexed() : shape, drawn = Object.hasOwn(SURFACES, s), key = s === 'glass' ? 'glass' : drawn ? s : flat ? 'flat' : 'plain'
    if (!piles.has(key)) piles.set(key, { at: [], up: [], uv: [], color: [] })
    const pile = piles.get(key), p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, c = drawn || s === 'glass' ? null : new T.Color(s)
    if (c && stuff[0] === '#') c.lerp(tint, look.tone[1]); if (c && look.floors && flat) c.set(look.floors)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i); pile.at.push(v.x, v.y, v.z); pile.up.push(n.x, n.y, n.z)
      if (drawn) pile.uv.push(...own ? [u.getX(i), u.getY(i)] : Math.abs(n.y) > .7 ? [v.x, v.z] : Math.abs(n.x) > Math.abs(n.z) ? [v.z, v.y] : [v.x, v.y])
      if (c) pile.color.push(c.r, c.g, c.b)
    }
    if (line && look.lines) edges.push(new T.EdgesGeometry(shape, 30).attributes.position.array)
  }
  const m = new T.Matrix4(), turned = new T.Matrix4()
  const box = (stuff, x, d, w, deep, h, y = 0, turn = 0, more) => { const g = new T.BoxGeometry(w, h, deep); g.applyMatrix4(m.makeTranslation(x, y + h / 2, -d).multiply(turned.makeRotationY(turn))); add(g, stuff, more) }
  const post = (stuff, x, d, r, h, y = 0, top = r, sides = 20) => add(new T.CylinderGeometry(top, r, h, sides).translate(x, y + h / 2, -d), stuff)
  const outline = points => { const s = new T.Shape(); points.forEach(([x, d], i) => i ? s.lineTo(x, d) : s.moveTo(x, d)); return s }
  const block = (stuff, points, h, y = 0, more) => add(new T.ExtrudeGeometry(outline(points), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), stuff, more)
  // A wall from one point to another. The gaps are measured along it.
  function wall([ax, ad], [bx, bd], gaps) {
    const long = Math.hypot(bx - ax, bd - ad), turn = Math.atan2(bd - ad, bx - ax)
    const piece = (from, to, h, stuff, y = 0, thick = THICK, line) => { if (to - from < .02) return; const s = (from + to) / 2 / long; box(stuff, ax + (bx - ax) * s, ad + (bd - ad) * s, to - from, thick, h, y, turn, { line }) }
    const whole = (from, to) => { piece(from, to, H - .12, 'wall', 0, THICK, true); piece(from, to, .12, 'cap', H - .12, THICK + .04); piece(from, to, .35, 'trim', 0, THICK + .1); if (look.teeth) for (let s = from + .25; s < to - .4; s += 1.15) piece(s, s + .6, .5, 'wall', H, THICK) }
    let at = -THICK / 2
    for (const [from, to, kind] of gaps) {
      whole(at, from); at = to
      if (kind === 'window' || kind === 'high') { const sill = kind === 'window' ? 1.9 : 3; piece(from, to, sill, 'wall', 0, THICK, true); piece(from, to, .12, 'trim', sill, THICK + .3); piece(from, to, H - sill - .12, 'glass', sill + .12, .12); piece((from + to) / 2 - .05, (from + to) / 2 + .05, H - sill, 'trim', sill, .2) }
      if (kind === 'door') piece(from, to, H, '#6e2f1e', 0, .2); if (kind === 'white') piece(from, to, H, '#f3eee4', 0, .2)
    }
    whole(at, long + THICK / 2)
  }
  const DRAW = {
    floor: (stuff, points, y) => add(new T.ShapeGeometry(outline(points)).rotateX(-Math.PI / 2).translate(0, y, 0), stuff, { flat: true }), wall, box: (stuff, [x, d], [w, deep, h], y, turn) => box(stuff, x, d, w, deep, h, y, turn, { line: w * deep * h > 9 }), post: (stuff, [x, d], r, h, y, top) => post(stuff, x, d, r, h, y, top),
    block: (stuff, points, h, y) => block(stuff, points, h, y, { line: h > 1 }), mat: (stuff, [x, d], [w, deep], y, circle) => add((circle ? new T.CircleGeometry(w / 2, 48) : new T.PlaneGeometry(w, deep)).rotateX(-Math.PI / 2).translate(x, y, -d), stuff, { flat: true, own: true }),
    rail: (stuff, [ax, ad, ay], [bx, bd, by], r) => { const a = new T.Vector3(ax, ay, -ad), b = new T.Vector3(bx, by, -bd), g = new T.BoxGeometry(r, a.distanceTo(b), r); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((ax + bx) / 2, (ay + by) / 2, -(ad + bd) / 2); add(g, stuff) },
  }
  for (const [kind, ...values] of house.parts) DRAW[kind]?.(...values)
  if (look.towers) for (const [x, d] of house.corners) {
    const [body, roof] = look.towers
    if (look.teeth) { post(body, x, d, 1.35, 6.4); post(body, x, d, 1.35, .7, 6.4, 1.65); add(new T.ConeGeometry(1.95, 3.6, 20).translate(x, 8.9, -d), roof); post('#dcb558', x, d, .06, 1, 10.6) }
    else { post(body, x, d, 1, 4.6, 0, .8, 8); post(roof, x, d, .86, .3, 4.6, .86, 8); post('#9aa4ab', x, d, .07, 3.4, 4.9); post('glass', x, d, .2, .4, 8.2) }
  }
  for (const [key, { at, up, uv, color }] of piles) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (color.length) g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    const stuff = key === 'glass' ? new T.MeshBasicMaterial({ color: look.glass, transparent: true, opacity: .7 }) : color.length ? new T.MeshLambertMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ map: surface(key), color: look.floors ? '#3fb4de' : '#ffffff' }), shape = new T.Mesh(g, stuff)
    shape.castShadow = key !== 'glass' && key !== 'flat'; shape.receiveShadow = key !== 'glass'; scene.add(shape)
  }
  if (edges.length) { const all = new Float32Array(edges.reduce((s, e) => s + e.length, 0)); let i = 0; for (const e of edges) { all.set(e, i); i += e.length } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(all, 3)); scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: look.lines, transparent: true, opacity: .55 }))) }
  // A lamp for each place, lit while a light is on there.
  const lamps = house.rooms.map(r => { const l = new T.PointLight(look.glow[0], 0, r.size * 2.2, 1.3); l.position.set(r.at[0], 5.5, -r.at[1]); scene.add(l); return l })

  const cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, far * 6); let W = 1, V = 1
  return {
    canvas: paper.domElement,
    size(w, h) { W = w; V = h; paper.setSize(w, h) },
    lamp(place, on) { lamps[place].intensity = on ? look.glow[1] : 0 },
    // `az` turns around the home, `el` is the tilt, both in degrees, and `span` is how many feet across a place to fill the view with, or 0 for the whole home.
    look({ az, el, x, d, zoom }) {
      const a = az * D, e = Math.min(el, 89.9) * D, to = new T.Vector3(x, 1, -d), sin = Math.abs(Math.sin(a)), cos = Math.abs(Math.cos(a))
      cam.position.copy(to).add(v.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(far * 2.5)); cam.up.set(-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)); cam.lookAt(to)
      const across = (wide + 3) * cos + (deep + 3) * sin, down = ((wide + 3) * sin + (deep + 3) * cos) * Math.sin(e) + (look.towers ? 12 : 7) * Math.cos(e), low = Math.min(64, V * .12), feet = Math.max(across / W, down / (V - low)) * 1.02 / zoom, up = (look.towers ? 3 : 1) * Math.cos(e) - low / 2 * feet
      cam.left = -W / 2 * feet; cam.right = W / 2 * feet; cam.top = V / 2 * feet + up; cam.bottom = -V / 2 * feet + up; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    },
    draw() { paper.render(scene, cam) },
    spot([x, d, y]) { v.set(x, y, -d).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * V] },
    // Where a point of the picture is in the home, at a height above the floor.
    under(px, py, y = 0) { const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(px / W * 2 - 1, 1 - py / V * 2), cam); const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3()); return hit && [hit.x, -hit.z] },
    close() { scene.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.() }); paper.dispose(); paper.forceContextLoss() },
  }
}
