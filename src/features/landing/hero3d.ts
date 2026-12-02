/**
 * Cena 3D do hero: o "lobby" (globo de pontos) no centro, um anel de cards de jogador girando em volta,
 * arcos de match entre jogadores e bloom. O scroll aproxima a câmera e gira o anel (setProgress).
 * Passar o mouse num card vira ele pro verso.
 */
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { GAME_NAMES, RING, type RingCard } from './data'

export interface Hero3D {
  setPointer(x: number, y: number, clientX: number, clientY: number): void
  setProgress(p: number): void
  dispose(): void
}

const BG = 0x0a0a0a
const BRAND = new THREE.Color('#a6ff00')
const LILAC = new THREE.Color('#d4d4d8')
const DISPLAY = '"Archivo Variable", system-ui, sans-serif'
const SANS = '"Archivo Variable", system-ui, sans-serif'

/* ---------- texturas desenhadas em canvas ---------- */

function dot(soft = false) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(soft ? 0.15 : 0.45, 'rgba(255,255,255,0.9)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

const W = 512
const H = 720
const CUT = 44

/** Retângulo com dois cantos cortados (canto de HUD). */
function cutRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(x + w - c, y)
  g.lineTo(x + w, y + c)
  g.lineTo(x + w, y + h)
  g.lineTo(x + c, y + h)
  g.lineTo(x, y + h - c)
  g.closePath()
}

/** Grotesca condensada nos rótulos (onde o navegador suporta fontStretch no canvas). */
function condensed(g: CanvasRenderingContext2D) {
  const gg = g as CanvasRenderingContext2D & { fontStretch?: string }
  if ('fontStretch' in gg) gg.fontStretch = 'condensed'
}

/** Espera as fontes da landing antes de desenhar, senão o canvas usa a fonte reserva. */
const fontsReady = () => Promise.all([`800 120px ${DISPLAY}`, `700 22px ${SANS}`].map((f) => document.fonts.load(f))).catch(() => [])

/** Encolhe o texto até caber na largura. */
function fit(g: CanvasRenderingContext2D, text: string, max: number, size: number, font: string) {
  let s = size
  g.font = `800 ${s}px ${font}`
  while (g.measureText(text).width > max && s > 20) { s -= 4; g.font = `800 ${s}px ${font}` }
}

async function cardFront(c: RingCard) {
  await fontsReady()
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  cutRect(g, 0, 0, W, H, CUT)
  g.fillStyle = '#111111'
  g.fill()
  g.save()
  g.clip()

  /* arte: capa do jogo em cinza */
  const ax = 22, ay = 22, aw = W - 44, ah = 430
  g.fillStyle = '#1c1c1c'
  g.fillRect(ax, ay, aw, ah)
  const cover = await loadImage(`/games/${c.game}.jpg`)
  if (cover) {
    g.save()
    g.beginPath()
    g.rect(ax, ay, aw, ah)
    g.clip()
    const s = Math.max(aw / cover.width, ah / cover.height)
    const iw = cover.width * s, ih = cover.height * s
    g.filter = 'grayscale(1) contrast(1.25) brightness(1.1)'
    g.drawImage(cover, ax + (aw - iw) / 2, ay + (ah - ih) / 2, iw, ih)
    g.filter = 'none'
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = '#d4d4d8'
    g.fillRect(ax, ay, aw, ah)
    g.globalCompositeOperation = 'source-over'
    g.restore()
  }
  /* selo de rank no canto da arte */
  condensed(g)
  g.font = `800 24px ${SANS}`
  const rank = c.rank.toUpperCase()
  const rw = g.measureText(rank).width + 28
  g.fillStyle = '#0a0a0a'
  g.fillRect(ax, ay, rw, 44)
  g.fillStyle = '#ffffff'
  g.textBaseline = 'middle'
  g.fillText(rank, ax + 14, ay + 23)

  /* nome gigante, condensado */
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#ffffff'
  fit(g, c.tag.toUpperCase(), W - 48, 104, DISPLAY)
  g.fillText(c.tag.toUpperCase(), 24, 560)
  condensed(g)
  g.font = `700 22px ${SANS}`
  g.fillStyle = '#d4d4d8'
  g.fillText(`${GAME_NAMES[c.game].toUpperCase()}  /  ${c.role.toUpperCase()}`, 26, 598)

  /* números */
  g.fillStyle = 'rgba(255,255,255,0.12)'
  g.fillRect(24, 620, W - 48, 2)
  const stats: [string, string][] = [[c.rep, 'REPUTAÇÃO'], [`${c.compat}%`, 'COMBINA'], ['ON', 'STATUS']]
  stats.forEach(([v, l], k) => {
    const x = 26 + k * ((W - 52) / 3)
    g.fillStyle = k === 2 ? '#a6ff00' : '#ffffff'
    g.font = `800 40px ${DISPLAY}`
    g.fillText(v, x, 674)
    condensed(g)
    g.fillStyle = '#71717a'
    g.font = `700 17px ${SANS}`
    g.fillText(l, x, 700)
  })
  g.restore()
  /* contorno roxo fino: o bloom transforma em neon */
  cutRect(g, 2, 2, W - 4, H - 4, CUT - 1)
  g.strokeStyle = '#a6ff00'
  g.lineWidth = 4
  g.stroke()
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

async function cardBack() {
  await fontsReady()
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  cutRect(g, 0, 0, W, H, CUT)
  g.fillStyle = '#d4d4d8'
  g.fill()
  g.save()
  g.clip()
  /* marca: dois cards tortos com canto cortado */
  g.translate(W / 2, H / 2 - 70)
  g.save(); g.rotate(-0.18); g.fillStyle = '#1c1c1c'; cutRect(g, -120, -120, 150, 200, 34); g.fill(); g.restore()
  g.save(); g.rotate(0.14); g.fillStyle = '#a6ff00'; cutRect(g, -30, -140, 150, 200, 34); g.fill(); g.restore()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#0a0a0a'
  g.textAlign = 'center'
  fit(g, 'BORA?', W - 60, 130, DISPLAY)
  g.fillText('BORA?', W / 2, H - 110)
  condensed(g)
  g.font = `800 24px ${SANS}`
  g.fillStyle = '#0a0a0a'
  g.fillText('FINDUO  /  CONVITE', W / 2, H - 62)
  g.restore()
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/* ---------- geometria ---------- */

function fibonacci(n: number, r: number) {
  const out = new Float32Array(n * 3)
  const phi = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const rad = Math.sqrt(1 - y * y)
    out.set([Math.cos(phi * i) * rad * r, y * r, Math.sin(phi * i) * rad * r], i * 3)
  }
  return out
}
function onSphere(r: number) {
  const u = Math.random() * 2 - 1
  const th = Math.random() * Math.PI * 2
  const s = Math.sqrt(1 - u * u)
  return new THREE.Vector3(Math.cos(th) * s * r, u * r, Math.sin(th) * s * r)
}

interface Arc { line: THREE.Line; mat: THREE.LineBasicMaterial; born: number }
interface Card { pivot: THREE.Group; flip: THREE.Group; angle: number; hover: number; target: number }

export function createHero3D(canvas: HTMLCanvasElement, opts: { reduced: boolean }): Hero3D {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.setClearColor(BG, 1)
  renderer.toneMapping = THREE.NoToneMapping

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(BG, 8, 20)
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.4, 0.86)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const trash: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(x: T) => (trash.push(x), x)
  const dotTex = keep(dot())
  const glowTex = keep(dot(true))

  const world = new THREE.Group()
  scene.add(world)

  /* globo */
  const R = 1.25
  const globe = new THREE.Group()
  world.add(globe)
  const shellGeo = keep(new THREE.BufferGeometry())
  shellGeo.setAttribute('position', new THREE.BufferAttribute(fibonacci(2600, R), 3))
  globe.add(new THREE.Points(shellGeo, keep(new THREE.PointsMaterial({ size: 0.04, map: dotTex, color: LILAC, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }))))
  const players = Array.from({ length: 36 }, () => onSphere(R * 1.012))
  globe.add(new THREE.Points(
    keep(new THREE.BufferGeometry().setFromPoints(players)),
    keep(new THREE.PointsMaterial({ size: 0.1, map: dotTex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
  ))
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTex, color: BRAND, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending })))
  halo.scale.setScalar(R * 4.4)
  world.add(halo)

  /* estrelas */
  const starPos = new Float32Array(1200 * 3)
  for (let i = 0; i < 1200; i++) { const v = onSphere(16 + Math.random() * 18); starPos.set([v.x, v.y, v.z], i * 3) }
  const starGeo = keep(new THREE.BufferGeometry())
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const stars = new THREE.Points(starGeo, keep(new THREE.PointsMaterial({ size: 0.06, map: dotTex, color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, fog: false })))
  scene.add(stars)

  /* anel de cards */
  const ring = new THREE.Group()
  ring.rotation.set(0.22, 0, -0.1)
  world.add(ring)
  const RING_R = 3.3
  const CW = 0.92
  const CH = CW * (H / W)
  const cardGeo = keep(new THREE.PlaneGeometry(CW, CH))
  const backMat = keep(new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, color: 0xd9d9d9 }))
  void cardBack().then((tex) => { keep(tex); backMat.map = tex; backMat.needsUpdate = true })
  const cards: Card[] = RING.map((c, i) => {
    const angle = (i / RING.length) * Math.PI * 2
    const pivot = new THREE.Group()
    pivot.position.set(Math.sin(angle) * RING_R, 0, Math.cos(angle) * RING_R)
    pivot.rotation.y = angle
    const flip = new THREE.Group()
    pivot.add(flip)
    const front = new THREE.Mesh(cardGeo, keep(new THREE.MeshBasicMaterial({ color: 0xdedede, transparent: true, alphaTest: 0.5 })))
    flip.add(front)
    const back = new THREE.Mesh(cardGeo, backMat)
    back.rotation.y = Math.PI
    flip.add(back)
    void cardFront(c).then((tex) => {
      keep(tex)
      ;(front.material as THREE.MeshBasicMaterial).map = tex
      ;(front.material as THREE.MeshBasicMaterial).needsUpdate = true
    })
    ring.add(pivot)
    return { pivot, flip, angle, hover: 0, target: 0 }
  })

  /* arcos de match */
  const arcs: Arc[] = []
  function spawnArc(now: number) {
    const a = players[Math.floor(Math.random() * players.length)]
    let b = players[Math.floor(Math.random() * players.length)]
    for (let k = 0; k < 8 && (a.distanceTo(b) < 0.7 || a.distanceTo(b) > 2.1); k++) b = players[Math.floor(Math.random() * players.length)]
    const mid = a.clone().add(b).normalize().multiplyScalar(R * (1.1 + a.distanceTo(b) * 0.12))
    const geo = new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(48))
    geo.setDrawRange(0, 0)
    const mat = new THREE.LineBasicMaterial({ color: LILAC, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
    const line = new THREE.Line(geo, mat)
    globe.add(line)
    arcs.push({ line, mat, born: now })
  }

  /* layout e scroll */
  const state = { progress: 0, wide: true, px: 0, py: 0, tx: 0, ty: 0 }
  const ndc = new THREE.Vector2(9, 9)
  const ray = new THREE.Raycaster()

  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    bloom.resolution.set(w / 2, h / 2)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    state.wide = w / h > 1.05
    if (opts.reduced) frame()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)

  const clock = new THREE.Clock()
  let nextArc = 0
  let spin = 0

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05)
    const now = clock.elapsedTime
    const p = state.progress
    const e = p * p * (3 - 2 * p)

    state.px += (state.tx - state.px) * 0.05
    state.py += (state.ty - state.py) * 0.05

    /* câmera: começa de longe, com a cena à direita; o scroll mergulha no anel */
    const baseZ = state.wide ? 12 : 17
    camera.position.set(state.px * 0.6, -state.py * 0.4, baseZ - e * (baseZ - 4.2))
    camera.lookAt(0, 0, 0)
    /* desloca o quadro (não a câmera): no desktop a cena vai pra direita, no celular sobe; some no mergulho */
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (w && h) camera.setViewOffset(w, h, (state.wide ? -0.2 * w : 0) * (1 - e), (state.wide ? 0 : 0.2 * h) * (1 - e), w, h)

    if (!opts.reduced) spin += dt * (0.12 + e * 0.9)
    ring.rotation.y = spin + e * Math.PI * 0.6
    ring.rotation.x = 0.22 + e * 0.35
    globe.rotation.y += opts.reduced ? 0 : dt * 0.08
    globe.scale.setScalar(1 + e * 0.5)
    halo.material.opacity = 0.22 + e * 0.15
    stars.rotation.y += dt * 0.005

    /* cards: ondinha vertical e vira o que estiver sob o mouse */
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(cards.flatMap((c) => c.flip.children), false)[0]
    for (const c of cards) {
      const isHit = !!hit && hit.object.parent === c.flip
      c.target = isHit ? Math.PI : 0
      c.hover += (c.target - c.hover) * 0.08
      c.flip.rotation.y = c.hover
      c.pivot.position.y = Math.sin(c.angle * 3 + now * 0.8) * 0.18
    }

    if (!opts.reduced && now > nextArc) {
      spawnArc(now)
      nextArc = now + 0.4 + Math.random() * 0.6
    }
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i]
      const age = now - a.born
      a.line.geometry.setDrawRange(0, Math.floor(Math.min(age / 0.8, 1) * 48) + 1)
      a.mat.opacity = age > 2.4 ? Math.max(0, (3.2 - age) / 0.8) : 1
      if (age > 3.2) {
        globe.remove(a.line)
        a.line.geometry.dispose()
        a.mat.dispose()
        arcs.splice(i, 1)
      }
    }
    composer.render()
  }

  resize()
  let running = false
  const start = () => { if (!running && !opts.reduced) { running = true; clock.getDelta(); renderer.setAnimationLoop(frame) } }
  const stop = () => { running = false; renderer.setAnimationLoop(null) }
  const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()))
  io.observe(canvas)
  if (opts.reduced) {
    for (let i = 0; i < 6; i++) spawnArc(-1)
    /* espera as fontes pros cards saírem certos */
    void document.fonts.ready.then(() => setTimeout(frame, 300))
  }

  return {
    setPointer(x, y, clientX, clientY) {
      state.tx = x
      state.ty = y
      const r = canvas.getBoundingClientRect()
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    },
    setProgress(p) {
      state.progress = Math.max(0, Math.min(1, p))
      if (opts.reduced) frame()
    },
    dispose() {
      stop()
      ro.disconnect()
      io.disconnect()
      for (const a of arcs) { a.line.geometry.dispose(); a.mat.dispose() }
      for (const t of trash) t.dispose()
      composer.dispose()
      renderer.dispose()
    },
  }
}
