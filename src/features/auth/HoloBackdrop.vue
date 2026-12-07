<script setup lang="ts">
/*
 * Fundo do tema Holo Damascus (MIT, Richard Basson) com ondulação.
 * O SVG é rasterizado uma vez numa textura e um shader WebGL faz as linhas
 * ondularem e o brilho mudar de cor. Sem WebGL ou com movimento reduzido,
 * mostra o SVG parado.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import svgUrl from '@/assets/holo-damascus.svg'
import { reduceMotion } from '@/shared/lib/motion'

const canvas = ref<HTMLCanvasElement | null>(null)
const fallback = ref(false)

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=p*0.5+0.5;uv.y=1.0-uv.y;gl_Position=vec4(p,0.0,1.0);}`
const FRAG = `precision mediump float;
varying vec2 uv;uniform sampler2D tex;uniform float t;
vec3 hue(vec3 c,float a){
  const mat3 toY=mat3(0.299,0.596,0.211,0.587,-0.274,-0.523,0.114,-0.322,0.312);
  const mat3 toR=mat3(1.0,1.0,1.0,0.956,-0.272,-1.106,0.621,-0.647,1.703);
  vec3 y=toY*c;float h=atan(y.z,y.y)+a;float ch=length(y.yz);
  return toR*vec3(y.x,ch*cos(h),ch*sin(h));
}
void main(){
  vec2 q=uv;
  q.x+=0.014*sin(q.y*8.0+t*0.9)+0.006*sin(q.y*21.0-t*1.4);
  q.y+=0.014*sin(q.x*6.0-t*0.7)+0.006*sin(q.x*17.0+t*1.2);
  vec3 c=texture2D(tex,q).rgb;
  gl_FragColor=vec4(hue(c,t*0.25+(q.x-q.y)*2.5),1.0);
}`

let raf = 0
let gl: WebGLRenderingContext | null = null
let ro: ResizeObserver | null = null
let svgText = ''
let loaded = false
const start = performance.now()

function compile(type: number, src: string) {
  const s = gl!.createShader(type)!
  gl!.shaderSource(s, src)
  gl!.compileShader(s)
  return s
}

async function rasterize(w: number, h: number) {
  const sized = svgText.replace('width="100%" height="100%"', `width="${w}" height="${h}"`)
  const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }))
  const img = new Image()
  img.src = url
  await img.decode()
  URL.revokeObjectURL(url)
  gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, img)
  loaded = true
}

function draw() {
  if (!gl || !loaded) return
  gl.uniform1f(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 't'), (performance.now() - start) / 1000)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

function loop() {
  draw()
  raf = requestAnimationFrame(loop)
}

function onVisibility() {
  cancelAnimationFrame(raf)
  if (document.visibilityState === 'visible' && !reduceMotion()) loop()
}

onMounted(async () => {
  const el = canvas.value!
  gl = el.getContext('webgl', { antialias: false, alpha: false })
  if (!gl) { fallback.value = true; return }

  const prog = gl.createProgram()!
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { fallback.value = true; return }
  gl.useProgram(prog)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

  svgText = await (await fetch(svgUrl)).text()

  let timer = 0
  ro = new ResizeObserver(() => {
    clearTimeout(timer)
    timer = window.setTimeout(async () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const w = Math.max(1, Math.round(el.clientWidth * dpr))
      const h = Math.max(1, Math.round(el.clientHeight * dpr))
      el.width = w
      el.height = h
      gl!.viewport(0, 0, w, h)
      await rasterize(w, h)
      draw()
    }, 120)
  })
  ro.observe(el)

  document.addEventListener('visibilitychange', onVisibility)
  onVisibility()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  document.removeEventListener('visibilitychange', onVisibility)
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
})
</script>

<template>
  <img v-if="fallback" class="backdrop" :src="svgUrl" alt="" aria-hidden="true" draggable="false" />
  <canvas v-else ref="canvas" class="backdrop" aria-hidden="true" />
</template>

<style scoped>
.backdrop {
  position: absolute; inset: 0; z-index: -1;
  width: 100%; height: 100%; object-fit: cover; display: block;
  pointer-events: none; user-select: none;
}
</style>
