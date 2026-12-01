/**
 * Fundo do CTA final: uma "aurora" roxa feita de ruído (fbm) que reage ao mouse.
 * Um único plano em tela cheia com shader; só desenha quando está visível.
 */
import * as THREE from 'three'

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`

const frag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uRes;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  vec2 m = (uMouse - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float t = uTime * 0.06;

  /* dobra o espaço duas vezes: dá o aspecto de fumaça */
  vec2 q = vec2(fbm(p * 1.6 + t), fbm(p * 1.6 - t + 4.0));
  vec2 r = vec2(fbm(p * 2.0 + q * 2.4 + vec2(1.7, 9.2) + t * 1.4), fbm(p * 2.0 + q * 2.4 + vec2(8.3, 2.8) - t));
  float f = fbm(p * 1.4 + r * 2.0);

  /* o mouse acende a região perto dele */
  float glow = smoothstep(0.75, 0.0, length(p - m));

  vec3 bg = vec3(0.047, 0.043, 0.055);
  vec3 deep = vec3(0.18, 0.06, 0.40);
  vec3 brand = vec3(0.486, 0.227, 0.929);
  vec3 lilac = vec3(0.80, 0.74, 0.98);
  vec3 col = mix(bg, deep, smoothstep(0.25, 0.7, f));
  col = mix(col, brand, smoothstep(0.55, 0.95, f + glow * 0.25) * 0.85);
  col = mix(col, lilac, smoothstep(0.82, 1.1, f + glow * 0.3) * 0.5);

  /* escurece as bordas e embaixo, pra emendar com o resto da página */
  float vig = smoothstep(1.15, 0.25, length(p * vec2(0.8, 1.1)));
  col = mix(bg, col, vig);
  col = mix(bg, col, smoothstep(0.0, 0.35, uv.y) * smoothstep(1.0, 0.7, uv.y));
  /* grão de filme */
  col += (hash(uv * uRes + uTime) - 0.5) * 0.035;
  gl_FragColor = vec4(col, 1.0);
}
`

export function createShaderBg(canvas: HTMLCanvasElement, opts: { reduced: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false })
  renderer.setPixelRatio(1)
  const scene = new THREE.Scene()
  const camera = new THREE.Camera()
  const uniforms = {
    uTime: { value: 12 },
    uMouse: { value: new THREE.Vector2(0.5, 0.45) },
    uRes: { value: new THREE.Vector2(1, 1) },
  }
  const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms })
  const geo = new THREE.PlaneGeometry(2, 2)
  scene.add(new THREE.Mesh(geo, mat))

  const target = new THREE.Vector2(0.5, 0.45)
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    uniforms.uRes.value.set(w, h)
    renderer.render(scene, camera)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  const clock = new THREE.Clock()
  function frame() {
    uniforms.uTime.value += clock.getDelta()
    uniforms.uMouse.value.lerp(target, 0.05)
    renderer.render(scene, camera)
  }
  const io = new IntersectionObserver(([e]) => {
    if (opts.reduced) return
    if (e.isIntersecting) { clock.getDelta(); renderer.setAnimationLoop(frame) } else renderer.setAnimationLoop(null)
  })
  io.observe(canvas)

  return {
    setPointer(clientX: number, clientY: number) {
      const r = canvas.getBoundingClientRect()
      target.set((clientX - r.left) / r.width, 1 - (clientY - r.top) / r.height)
    },
    dispose() {
      renderer.setAnimationLoop(null)
      ro.disconnect()
      io.disconnect()
      geo.dispose()
      mat.dispose()
      renderer.dispose()
    },
  }
}
