<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/archivo/wdth.css'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-vue-next'
import { createHero3D, type Hero3D } from './hero3d'
import { createShaderBg } from './shaderbg'
import CardDeck from './CardDeck.vue'
import GamePills from './GamePills.vue'
import HangingBadges from './HangingBadges.vue'
import HoloCard from './HoloCard.vue'
import GlobeSection from './GlobeSection.vue'
import LandingCursor from './LandingCursor.vue'
import { GAME_NAMES, PLAYERS, SIZES, TAGS } from './data'

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin)

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const SIGNUP = { name: 'entrar', query: { modo: 'criar' } }

/* loader só na primeira visita da sessão */
const LOADER_KEY = 'finduo:landing-intro'
const showLoader = ref(!reduced && !sessionStorage.getItem(LOADER_KEY))
const progress = ref(0)

const canvas = ref<HTMLCanvasElement>()
const ctaCanvas = ref<HTMLCanvasElement>()
const page = ref<HTMLElement>()
const word = ref<HTMLElement>()
const sizeIndex = ref(0)
const scrolled = ref(false)

/* relógio de verdade no canto do hero */
const clock = ref('')
const tickClock = () => { clock.value = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }
tickClock()

const split = (s: string) => [...s]
/** Letras agrupadas por palavra (com o índice na frase), pra quebrar linha só entre palavras. */
const words = (s: string) => {
  let k = 0
  return s.split(' ').map((w) => { const out = [...w].map((c) => ({ c, i: k++ })); k++; return out })
}
const MANIFESTO = 'Bora jogar junto?'
const isJunto = (i: number) => i >= 11
const CHAR_COLORS = ['#ffffff', '#0a0a0a', '#a6ff00', '#71717a']
const GAMES_LINE = Object.values(GAME_NAMES).join('  /  ')
const MARQUEE_A = Object.values(GAME_NAMES)
const MARQUEE_B = TAGS.map((t) => t.label)

const FEATURES = [
  { n: '01', title: 'Bora jogar agora', text: 'Avisa que tá on e vê quem também está procurando partida neste minuto.', kind: 'now' },
  { n: '02', title: 'Agenda que bate', text: 'Cruza seus horários com os do grupo e mostra quando todo mundo pode.', kind: 'week' },
  { n: '03', title: 'Comunidades, times e clãs', text: 'Monta o time fixo, entra nas comunidades do seu jogo e organiza partidas.', kind: 'teams' },
  { n: '04', title: 'Reputação que conta', text: 'Depois da partida, cada um avalia. Quem some no meio do jogo fica pra trás.', kind: 'rep' },
  { n: '05', title: 'Chat e convite', text: 'Conversa no match, chama pra squad e manda o convite da partida.', kind: 'chat' },
  { n: '06', title: 'Você no controle', text: 'Escolhe quem vê seu perfil, bloqueia e denuncia em dois toques.', kind: 'privacy' },
] as const

let hero: Hero3D | undefined
let shader: ReturnType<typeof createShaderBg> | undefined
let lenis: Lenis | undefined
let ctx: gsap.Context | undefined
let wordTimer: number | undefined
let clockTimer: number | undefined
const raf = (t: number) => lenis?.raf(t * 1000)

function onPointer(e: PointerEvent) {
  hero?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1, e.clientX, e.clientY)
  shader?.setPointer(e.clientX, e.clientY)
}
function onScroll() { scrolled.value = window.scrollY > 40 }

function goTo(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.6 })
  else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
}

/** Troca a palavra do hero: duo → trio → squad → time. */
function cycleWord() {
  const el = word.value
  if (!el) return
  gsap.to(el.querySelectorAll('.ch'), {
    yPercent: -100, rotateX: 80, opacity: 0, duration: 0.5, ease: 'power3.in', stagger: 0.035,
    onComplete: async () => {
      sizeIndex.value = (sizeIndex.value + 1) % SIZES.length
      await nextTick()
      gsap.fromTo(el.querySelectorAll('.ch'), { yPercent: 100, rotateX: -80, opacity: 0 }, { yPercent: 0, rotateX: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: 0.045 })
    },
  })
}

function intro() {
  if (reduced) return
  gsap.timeline()
    .from('.hero-line .ch', { yPercent: 110, rotateX: -60, duration: 1.4, ease: 'expo.out', stagger: 0.03 })
    .from('.hero [data-in]', { y: 18, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.07 }, '-=1.1')
    .from('.frame i', { opacity: 0, scale: 0.3, duration: 0.8, ease: 'power3.out', stagger: 0.05 }, 0.2)
    .from('.hero-canvas', { opacity: 0, scale: 1.08, duration: 2.4, ease: 'power2.out' }, 0)
}

function runLoader() {
  return new Promise<void>((done) => {
    if (!showLoader.value) return done()
    sessionStorage.setItem(LOADER_KEY, '1')
    const counter = { v: 0 }
    gsap.timeline({ onComplete: () => { showLoader.value = false; done() } })
      .from('.loader-title', { yPercent: 100, opacity: 0, duration: 0.9, ease: 'expo.out' })
      .to(counter, { v: 100, duration: 1.6, ease: 'power2.inOut', onUpdate: () => { progress.value = Math.round(counter.v) } }, 0.1)
      .to('.loader-inner', { opacity: 0, duration: 0.4, ease: 'power2.in' })
      .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'expo.inOut' }, '-=0.1')
  })
}

function setupScroll() {
  ctx = gsap.context(() => {
    /* ---------- hero: mergulho de câmera enquanto rola ---------- */
    gsap.timeline({
      scrollTrigger: {
        trigger: '.hero-wrap', start: 'top top', end: 'bottom bottom', scrub: 0.8,
        onUpdate: (s) => hero?.setProgress(s.progress),
      },
    })
      .to('.hero-title', { yPercent: -40, opacity: 0, filter: 'blur(12px)', ease: 'power2.in', duration: 0.4 }, 0)
      .to('.hero-bottom, .hero-meta, .hero-foot', { opacity: 0, y: -30, ease: 'power2.in', duration: 0.3 }, 0)
      .to('.frame', { scale: 1.08, opacity: 0, duration: 0.5 }, 0)
      .fromTo('.hero-dive', { opacity: 0, scale: 0.85, filter: 'blur(10px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.3, ease: 'power2.out' }, 0.45)
      .to('.hero-dive', { opacity: 0, scale: 1.15, duration: 0.2, ease: 'power2.in' }, 0.85)

    /* ---------- entradas ---------- */
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 90%',
      once: true,
      onEnter: (els) => gsap.fromTo(els, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.08 }),
    })
    gsap.utils.toArray<HTMLElement>('[data-lines] .ln > span').forEach((el) => {
      gsap.from(el, { yPercent: 110, rotate: 3, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } })
    })
    /* rótulos de capítulo embaralham antes de assentar */
    gsap.utils.toArray<HTMLElement>('[data-scramble] b').forEach((el) => {
      const text = el.textContent ?? ''
      gsap.to(el, { duration: 1.2, scrambleText: { text, chars: 'FINDUO0123456789', speed: 0.6 }, scrollTrigger: { trigger: el, start: 'top 92%', once: true } })
    })

    /* ---------- manifesto ---------- */
    const chars = gsap.utils.toArray<HTMLElement>('.manifesto-word .ch')
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.manifesto', start: 'top top', end: 'bottom bottom', scrub: 1 } })
    tl.fromTo('.manifesto-kicker', { opacity: 1, y: 0 }, { opacity: 0.3, y: -24, duration: 0.3 }, 0)
    tl.fromTo(
      chars,
      {
        x: () => gsap.utils.random(-window.innerWidth * 0.42, window.innerWidth * 0.42),
        y: () => gsap.utils.random(-window.innerHeight * 0.36, window.innerHeight * 0.36),
        z: () => gsap.utils.random(-600, 400),
        rotateX: () => gsap.utils.random(-180, 180),
        rotateY: () => gsap.utils.random(-180, 180),
        rotate: () => gsap.utils.random(-70, 70),
        scale: () => gsap.utils.random(0.5, 1.6),
        color: (i: number) => CHAR_COLORS[i % CHAR_COLORS.length],
      },
      { x: 0, y: 0, z: 0, rotateX: 0, rotateY: 0, rotate: 0, scale: 1, color: (i: number) => (isJunto(i) ? '#0a0a0a' : '#71717a'), ease: 'power3.inOut', duration: 1, stagger: { each: 0.012, from: 'random' } },
      0.05,
    )
    tl.fromTo('.manifesto-sub', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.25 }, '>-0.1')

    /* ---------- como funciona: trilho horizontal ---------- */
    const track = document.querySelector<HTMLElement>('.how-track')
    if (track) {
      const slide = gsap.to(track, {
        /* offsetWidth ignora os cards absolutos que saem do painel (scrollWidth contaria) */
        x: () => -(track.offsetWidth - window.innerWidth),
        ease: 'none',
        scrollTrigger: { trigger: '.how-wrap', start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true },
      })
      gsap.to('.how-progress span', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.how-wrap', start: 'top top', end: 'bottom bottom', scrub: true } })
      /* cada painel anima conforme entra no trilho */
      gsap.utils.toArray<HTMLElement>('.panel-big').forEach((el) => {
        gsap.fromTo(el, { xPercent: 40, opacity: 0 }, { xPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: el, containerAnimation: slide, start: 'left right', end: 'left 40%', scrub: true } })
      })
      gsap.fromTo('.build-card', { rotateY: -80, rotateX: 25, rotateZ: -12, scale: 0.7 }, {
        rotateY: 0, rotateX: 0, rotateZ: -3, scale: 1, ease: 'none',
        scrollTrigger: { trigger: '.panel--build', containerAnimation: slide, start: 'left 85%', end: 'center center', scrub: true },
      })
      gsap.fromTo('.match-card--a', { xPercent: -120, rotateY: 60, rotate: -25 }, { xPercent: -8, rotateY: 0, rotate: -8, ease: 'none', scrollTrigger: { trigger: '.panel--match', containerAnimation: slide, start: 'left 90%', end: 'center 55%', scrub: true } })
      gsap.fromTo('.match-card--b', { xPercent: 120, rotateY: -60, rotate: 25 }, { xPercent: 8, rotateY: 0, rotate: 8, ease: 'none', scrollTrigger: { trigger: '.panel--match', containerAnimation: slide, start: 'left 90%', end: 'center 55%', scrub: true } })
      gsap.fromTo('.match-word .ch', { yPercent: 120, rotateX: -90, opacity: 0 }, { yPercent: 0, rotateX: 0, opacity: 1, stagger: 0.05, ease: 'none', scrollTrigger: { trigger: '.panel--match', containerAnimation: slide, start: 'left 50%', end: 'center 45%', scrub: true } })
    }

    /* ---------- marquee: anda sozinho e acelera/entorta com a velocidade do scroll ---------- */
    const rows = gsap.utils.toArray<HTMLElement>('.marquee-row')
    const pos = rows.map(() => 0)
    let boost = 0
    let skew = 0
    ScrollTrigger.create({
      trigger: '.marquee', start: 'top bottom', end: 'bottom top',
      onUpdate: (s) => { boost = gsap.utils.clamp(-30, 30, s.getVelocity() / 120) },
    })
    gsap.ticker.add(marquee)
    function marquee(_t: number, dt: number) {
      boost *= 0.92
      skew += (boost * -0.6 - skew) * 0.1
      rows.forEach((row, i) => {
        const dir = i % 2 ? 1 : -1
        pos[i] += dir * (0.04 + Math.abs(boost) * 0.05) * (dt / 16)
        if (pos[i] < -50) pos[i] += 50
        if (pos[i] > 0) pos[i] -= 50
        gsap.set(row, { xPercent: pos[i], skewX: skew })
      })
    }
    ctxCleanup.push(() => gsap.ticker.remove(marquee))

    /* ---------- seções que abrem como janela ---------- */
    for (const sel of ['.games', '.squad']) {
      gsap.fromTo(sel, { clipPath: 'inset(6% 5% 0% 5% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: sel, start: 'top bottom', end: 'top 15%', scrub: true } })
    }
    /* linhas do índice se desenham */
    gsap.utils.toArray<HTMLElement>('.index-row').forEach((row) => {
      gsap.fromTo(row, { '--line': 0 }, { '--line': 1, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: row, start: 'top 92%', once: true } })
    })

    /* ---------- final ---------- */
    gsap.fromTo('.cta-word .ch', { yPercent: 110, rotateX: -90 }, { yPercent: 0, rotateX: 0, stagger: 0.06, ease: 'expo.out', duration: 1.4, scrollTrigger: { trigger: '.cta', start: 'top 60%', once: true } })
  }, page.value)
}
const ctxCleanup: (() => void)[] = []

/** Botões que puxam pro mouse quando ele chega perto. */
function setupMagnetic() {
  if (reduced || !window.matchMedia('(pointer: fine)').matches) return
  page.value?.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' })
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      xTo((e.clientX - (r.left + r.width / 2)) * 0.35)
      yTo((e.clientY - (r.top + r.height / 2)) * 0.45)
    }
    const leave = () => { xTo(0); yTo(0) }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    ctxCleanup.push(() => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) })
  })
}

onMounted(async () => {
  window.scrollTo(0, 0)
  clockTimer = window.setInterval(tickClock, 15_000)
  if (canvas.value) hero = createHero3D(canvas.value, { reduced })
  if (ctaCanvas.value) shader = createShaderBg(ctaCanvas.value, { reduced })
  window.addEventListener('pointermove', onPointer, { passive: true })

  if (!reduced) {
    lenis = new Lenis({ lerp: 0.085 })
    lenis.on('scroll', () => { ScrollTrigger.update(); onScroll() })
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)
  } else {
    window.addEventListener('scroll', onScroll, { passive: true })
  }

  await nextTick()
  setupMagnetic()
  if (!reduced) {
    setupScroll()
    lenis?.stop()
    await runLoader()
    lenis?.start()
    intro()
    wordTimer = window.setInterval(cycleWord, 2800)
    /* as fontes mudam a largura do trilho horizontal: recalcula depois que carregam */
    void document.fonts.ready.then(() => ScrollTrigger.refresh())
  }
})

onBeforeUnmount(() => {
  clearInterval(wordTimer)
  clearInterval(clockTimer)
  window.removeEventListener('pointermove', onPointer)
  window.removeEventListener('scroll', onScroll)
  ctxCleanup.forEach((f) => f())
  ctx?.revert()
  gsap.ticker.remove(raf)
  lenis?.destroy()
  hero?.dispose()
  shader?.dispose()
})

const year = new Date().getFullYear()
</script>

<template>
  <div ref="page" class="landing">
    <LandingCursor />

    <!-- carregamento -->
    <div v-if="showLoader" class="loader" aria-hidden="true">
      <div class="loader-inner">
        <p class="loader-mask"><span class="loader-title">Montando<br />o <em>lobby</em></span></p>
        <p class="loader-count">{{ String(progress).padStart(3, '0') }}</p>
        <div class="loader-bar"><span :style="{ width: `${progress}%` }" /></div>
        <p class="label loader-meta"><span>Procurando seu duo</span><span>FinDuo</span></p>
      </div>
    </div>

    <!-- topo -->
    <header class="nav" :class="{ 'nav--solid': scrolled }">
      <a href="#topo" class="brand" @click.prevent="goTo('topo')">
        <span class="mark" aria-hidden="true"><i /><i /></span>
        FinDuo
      </a>
      <nav class="nav-links" aria-label="Seções">
        <a href="#como" @click.prevent="goTo('como')"><span class="nav-n">01</span>Como funciona</a>
        <a href="#jogos" @click.prevent="goTo('jogos')"><span class="nav-n">02</span>Jogos</a>
        <a href="#recursos" @click.prevent="goTo('recursos')"><span class="nav-n">03</span>Recursos</a>
        <a href="#squad" @click.prevent="goTo('squad')"><span class="nav-n">04</span>Squad</a>
        <a href="#mundo" @click.prevent="goTo('mundo')"><span class="nav-n">05</span>Mundo</a>
      </nav>
      <div class="nav-cta">
        <RouterLink to="/entrar" class="link">Entrar</RouterLink>
        <RouterLink :to="SIGNUP" class="btn btn--sm" data-magnetic>Criar conta</RouterLink>
      </div>
    </header>

    <main>
      <!-- hero: fica preso enquanto a câmera mergulha no anel -->
      <section id="topo" class="hero-wrap">
        <div class="hero">
          <canvas ref="canvas" class="hero-canvas" aria-hidden="true" />
          <div class="hero-shade" aria-hidden="true" />
          <div class="frame" aria-hidden="true"><i /><i /><i /><i /></div>

          <div class="hero-meta label" data-in>
            <span>Matchmaking pra quem joga em grupo</span>
            <span class="hero-clock"><i aria-hidden="true" />Lobby aberto · {{ clock }}</span>
          </div>

          <h1 class="hero-title" aria-label="Ache seu duo, trio, squad ou time.">
            <span class="hero-line" aria-hidden="true"><span v-for="(c, i) in split('Ache seu')" :key="i" class="ch">{{ c === ' ' ? ' ' : c }}</span></span>
            <span ref="word" class="hero-line hero-word" aria-hidden="true">
              <span v-for="(c, i) in split(SIZES[sizeIndex])" :key="`${sizeIndex}-${i}`" class="ch">{{ c }}</span><span class="ch hero-dot">.</span>
            </span>
          </h1>

          <p class="hero-dive" aria-hidden="true">Tem gente do<br />seu nível<br /><em>on agora</em></p>

          <div class="hero-bottom">
            <p class="hero-sub" data-in>
              Um deck de jogadores do seu jogo, do seu rank e do seu horário. Deu match, chama no chat e bora pra partida.
            </p>
            <div class="hero-actions" data-in>
              <RouterLink :to="SIGNUP" class="btn" data-magnetic>Criar conta grátis <ArrowUpRight :size="18" :stroke-width="2.4" aria-hidden="true" /></RouterLink>
              <button type="button" class="link" @click="goTo('como')">Ver como funciona</button>
            </div>
          </div>

          <div class="hero-foot label" data-in>
            <span class="hero-games">{{ GAMES_LINE }}</span>
            <span class="hero-hint"><span class="mouse-only">Passa o mouse nos cards · </span>Rolar <ArrowDown :size="13" aria-hidden="true" /></span>
          </div>
        </div>
      </section>

      <!-- manifesto -->
      <section id="manifesto" class="manifesto" aria-label="Manifesto">
        <div class="manifesto-sticky">
          <p class="chapter" data-scramble><span>—</span><b>Manifesto</b></p>
          <p class="manifesto-kicker">Solo queue cansa.</p>
          <h2 class="manifesto-word" :aria-label="MANIFESTO">
            <span v-for="(w, wi) in words(MANIFESTO)" :key="wi" class="word" aria-hidden="true"><span v-for="l in w" :key="l.i" class="ch" :class="{ 'ch--it': isJunto(l.i) }">{{ l.c }}</span></span>
          </h2>
          <p class="manifesto-sub">Gente do seu nível, no seu horário, com a mesma vibe. Sem rolar Discord atrás de time.</p>
        </div>
      </section>

      <!-- como funciona: trilho horizontal -->
      <section id="como" class="how-wrap">
        <div class="how-sticky">
          <div class="how-track">
            <article class="panel panel--intro">
              <p class="chapter" data-scramble><span>01</span><b>Como funciona</b></p>
              <h2 class="title" data-lines>
                <span class="ln"><span>Seu card,</span></span>
                <span class="ln"><span>o deck,</span></span>
                <span class="ln"><span><em>e o match.</em></span></span>
              </h2>
              <p class="panel-text">Três passos. Continua rolando que a gente mostra <ArrowRight :size="15" aria-hidden="true" /></p>
            </article>

            <article class="panel panel--build">
              <div class="panel-copy">
                <span class="panel-big" aria-hidden="true">01</span>
                <h3>Monta seu card</h3>
                <p>Jogo, rank, função, horários e se joga com mic. Leva poucos toques.</p>
              </div>
              <div class="panel-visual build-stage">
                <div class="build-card"><HoloCard :player="PLAYERS[0]" tilt /></div>
              </div>
            </article>

            <article class="panel panel--deck">
              <div class="panel-copy">
                <span class="panel-big" aria-hidden="true">02</span>
                <h3>Passa pelo deck</h3>
                <p>Jogadores e grupos que combinam com você, com o porquê da compatibilidade. Arrasta pro lado.</p>
              </div>
              <div class="panel-visual" data-cursor="arrasta"><CardDeck /></div>
            </article>

            <article class="panel panel--match">
              <div class="panel-copy">
                <span class="panel-big" aria-hidden="true">03</span>
                <h3>Deu match, bora</h3>
                <p>Abre o chat, marca a partida e entra na call. O resto é jogar.</p>
              </div>
              <div class="panel-visual match-stage">
                <div class="match-card match-card--a"><HoloCard :player="PLAYERS[2]" /></div>
                <div class="match-card match-card--b"><HoloCard :player="PLAYERS[3]" /></div>
                <p class="match-word" aria-label="Deu match"><span v-for="(w, wi) in words('Deu match')" :key="wi" class="word" aria-hidden="true"><span v-for="l in w" :key="l.i" class="ch">{{ l.c }}</span></span></p>
              </div>
            </article>
          </div>
          <div class="how-progress" aria-hidden="true"><span /></div>
        </div>
      </section>

      <!-- marquee -->
      <section class="marquee" aria-hidden="true">
        <div class="marquee-row marquee-row--big">
          <span v-for="k in 2" :key="k" class="marquee-set"><template v-for="(g, j) in MARQUEE_A" :key="g + k"><span :class="{ hollow: j % 2 }">{{ g }}</span><i /></template></span>
        </div>
        <div class="marquee-row marquee-row--small">
          <span v-for="k in 2" :key="k" class="marquee-set"><template v-for="g in MARQUEE_B" :key="g + k">{{ g }}<i>+</i></template></span>
        </div>
      </section>

      <!-- jogos -->
      <section id="jogos" class="games">
        <div class="games-head">
          <p class="chapter" data-scramble><span>02</span><b>Jogos</b></p>
          <h2 class="title" data-lines>
            <span class="ln"><span>Seu jogo, sua função,</span></span>
            <span class="ln"><span><em>seu jeito de jogar.</em></span></span>
          </h2>
          <p class="games-text" data-reveal>Filtra por rank, função, modo e vibe.<span class="mouse-only"> Pega uma pílula e joga pro lado.</span></p>
        </div>
        <div data-cursor="pega"><GamePills /></div>
      </section>

      <!-- recursos -->
      <section id="recursos" class="features">
        <div class="features-head">
          <p class="chapter" data-scramble><span>03</span><b>Recursos</b></p>
          <h2 class="title" data-lines>
            <span class="ln"><span>Tudo que o grupo precisa,</span></span>
            <span class="ln"><span><em>num app só.</em></span></span>
          </h2>
        </div>
        <ul class="index">
          <li v-for="f in FEATURES" :key="f.n" class="index-row" data-reveal>
            <span class="index-n">{{ f.n }}</span>
            <h3 class="index-title">{{ f.title }}</h3>
            <p class="index-text">{{ f.text }}</p>
            <div class="index-visual" aria-hidden="true">
              <template v-if="f.kind === 'now'">
                <span v-for="(p, i) in PLAYERS.slice(0, 3)" :key="p.id" class="now">
                  <img :src="p.photo" alt="" loading="lazy" /><b>{{ p.tag }}</b>
                  <em :class="{ busy: i === 1 }">{{ i === 1 ? 'em partida' : 'procurando' }}</em>
                </span>
              </template>
              <div v-else-if="f.kind === 'week'" class="week">
                <i v-for="k in 21" :key="k" :class="{ a: [2, 5, 9, 12, 16, 19, 20].includes(k), b: [5, 6, 12, 13, 19, 20, 3].includes(k) }" />
              </div>
              <span v-else-if="f.kind === 'teams'" class="emojis"><span>🦊</span><span>⚡</span><span>🐉</span><span>🎯</span></span>
              <span v-else-if="f.kind === 'rep'" class="rep"><b>4,9</b><span>comunica bem · sem tilt · pontual</span></span>
              <span v-else-if="f.kind === 'chat'" class="bubbles"><span>bora uma premier?</span><span class="me">bora, 21h?</span></span>
              <span v-else class="toggles"><span>Perfil visível<i class="on" /></span><span>Mostrar rank<i /></span></span>
            </div>
          </li>
        </ul>
      </section>

      <!-- squad -->
      <section id="squad" class="squad">
        <div class="squad-head">
          <div>
            <p class="chapter" data-scramble><span>04</span><b>Squad</b></p>
            <h2 class="title" data-lines>
              <span class="ln"><span>Monta sua squad.</span></span>
              <span class="ln"><span><em>Pendura no fio.</em></span></span>
            </h2>
          </div>
          <p class="squad-text" data-reveal>Cada um tem seu crachá.<span class="mouse-only"> Passa o mouse pra balançar.</span> Toca num crachá pra ver o convite.</p>
        </div>
        <div data-cursor="vira"><HangingBadges /></div>
      </section>

      <!-- globo: regiões de servidor e jogadores -->
      <section id="mundo" class="world">
        <div class="world-head">
          <p class="chapter" data-scramble><span>05</span><b>Mundo</b></p>
          <h2 class="title" data-lines>
            <span class="ln"><span>Do seu bairro</span></span>
            <span class="ln"><span><em>pro servidor.</em></span></span>
          </h2>
          <p class="world-text" data-reveal>O match leva em conta a região do servidor e o seu ping.<span class="mouse-only"> Arrasta o globo pra girar.</span></p>
        </div>
        <div data-cursor="gira"><GlobeSection /></div>
      </section>

      <!-- chamada final -->
      <section class="cta">
        <canvas ref="ctaCanvas" class="cta-canvas" aria-hidden="true" />
        <p class="chapter" data-scramble><span>—</span><b>Fim da fila</b></p>
        <p class="cta-word" aria-hidden="true"><span v-for="(c, i) in split('Bora')" :key="i" class="ch">{{ c }}</span><span class="ch cta-q">?</span></p>
        <h2 class="visually-hidden">Bora jogar?</h2>
        <p class="cta-sub">Monta seu card e acha seu duo hoje. É grátis pra começar.</p>
        <div class="hero-actions">
          <RouterLink :to="SIGNUP" class="btn" data-magnetic>Criar minha conta <ArrowUpRight :size="18" :stroke-width="2.4" aria-hidden="true" /></RouterLink>
          <RouterLink to="/entrar" class="link">Já tenho conta</RouterLink>
        </div>
      </section>
    </main>

    <footer class="foot label">
      <span class="brand"><span class="mark" aria-hidden="true"><i /><i /></span>FinDuo</span>
      <p>Jogadores desta página são de demonstração. {{ Object.values(GAME_NAMES).join(', ') }} são marcas das respectivas empresas.</p>
      <p>© {{ year }}</p>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  --bg: #0a0a0a;
  --bg-2: #141414;
  --fg: #f4f4f5;
  --fg-2: #a1a1aa;
  --fg-3: #5f5f68;
  --rule: rgb(255 255 255 / 0.1);
  --accent: #a6ff00;
  --accent-hi: #a6ff00;
  --accent-deep: #3f3f46;
  --live: #a6ff00;
  --light: #d9d9db;
  --ink: #0a0a0a;
  --display: 'Archivo Variable', ui-sans-serif, system-ui, sans-serif;
  --mono: 'JetBrains Mono Variable', ui-monospace, monospace;
  --sans: 'Archivo Variable', ui-sans-serif, system-ui, sans-serif;
  --edge: clamp(1.25rem, 4vw, 3.5rem);
  /* canto cortado: assinatura de HUD de jogo */
  --cut: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px));

  position: relative;
  width: 100%;
  background: var(--bg);
  color: var(--fg);
  font-family: var(--sans);
  font-size: 1rem;
  overflow-x: clip;
}
.landing ::selection { background: var(--accent); color: var(--ink); }
/* rótulo curto: grotesca condensada em negrito, sem espaçamento extra */
.label { font-family: var(--mono); font-weight: 600; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.04em; }
em { font-style: normal; }

/* ---------- peças reutilizadas ---------- */
.chapter { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1.6rem; font-family: var(--mono); font-weight: 600; font-size: 0.78rem; letter-spacing: 0.04em; text-transform: uppercase; color: var(--fg-2); }
.chapter span { display: inline-grid; place-items: center; min-width: 2.2rem; height: 1.6rem; padding: 0 0.4rem; background: var(--accent); color: var(--ink); font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-weight: 800; font-size: 0.95rem; }
.chapter b { font-weight: 700; }
.title {
  font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em;
  font-weight: 800;
  font-size: clamp(2.2rem, 4.6vw, 4.4rem);
  line-height: 0.95;
  text-transform: uppercase;
  color: inherit;
}
.title em { color: var(--accent-hi); }
.ln { display: block; overflow: hidden; padding-bottom: 0.04em; margin-bottom: -0.04em; }
.ln > span { display: inline-block; transform-origin: 0 100%; }

.btn {
  position: relative;
  display: inline-flex; align-items: center; gap: 0.7rem;
  height: 3.4rem;
  padding: 0 1.6rem;
  background: var(--accent);
  color: var(--ink);
  clip-path: var(--cut);
  font-family: var(--sans); font-stretch: 72%; font-weight: 800; font-size: 1.05rem; text-transform: uppercase;
  text-decoration: none;
  overflow: hidden;
  isolation: isolate;
}
/* preenchimento branco que entra da esquerda no hover */
.btn::before { content: ""; position: absolute; inset: 0; z-index: -1; background: #fff; transform: translateX(-101%); transition: transform 380ms cubic-bezier(0.7, 0, 0.2, 1); }
.btn:hover { color: var(--ink); }
.btn:hover::before { transform: none; }
.btn svg { transition: transform 380ms cubic-bezier(0.7, 0, 0.2, 1); }
.btn:hover svg { transform: rotate(45deg); }
.btn--sm { height: 2.6rem; padding: 0 1.15rem; font-size: 0.9rem; --cut: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px)); }
.link {
  position: relative;
  padding: 0.3rem 0;
  border: 0; background: none;
  color: var(--fg);
  font-family: var(--sans); font-stretch: 72%; font-weight: 700; font-size: 0.95rem; text-transform: uppercase;
  text-decoration: none;
  cursor: pointer;
}
.link::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--accent); transform: scaleX(0.3); transform-origin: left; transition: transform 350ms cubic-bezier(0.7, 0, 0.2, 1); }
.link:hover::after { transform: scaleX(1); }

/* ---------- loader ---------- */
.loader { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; background: var(--bg); clip-path: inset(0 0 0 0); }
.loader-inner { display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 1rem 2rem; width: min(40rem, 86vw); }
.loader-mask { overflow: hidden; }
.loader-title { display: block; font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-size: clamp(2rem, 5.6vw, 3.6rem); line-height: 0.92; text-transform: uppercase; }
.loader-title em { color: var(--accent-hi); }
.loader-count { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-size: clamp(2rem, 5.6vw, 3.6rem); line-height: 0.92; color: var(--accent); font-variant-numeric: tabular-nums; }
.loader-bar { grid-column: 1 / -1; height: 4px; background: var(--rule); }
.loader-bar span { display: block; height: 100%; background: var(--accent); }
.loader-meta { grid-column: 1 / -1; display: flex; justify-content: space-between; color: var(--fg-3); }

/* ---------- topo ---------- */
.nav {
  position: fixed; z-index: 50; top: 0; left: 0; right: 0;
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 1rem;
  padding: 1.1rem var(--edge);
  transition: background-color 400ms, backdrop-filter 400ms, padding 400ms;
}
.nav--solid { background: rgb(10 10 10 / 0.8); backdrop-filter: blur(14px); padding-block: 0.7rem; box-shadow: 0 1px 0 var(--rule); }
.brand { display: inline-flex; align-items: center; gap: 0.55rem; font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-size: 1.45rem; line-height: 1; text-transform: uppercase; text-decoration: none; color: var(--fg); }
.mark { position: relative; width: 22px; height: 22px; }
.mark i { position: absolute; width: 13px; height: 17px; clip-path: polygon(0 0, 70% 0, 100% 25%, 100% 100%, 0 100%); }
.mark i:first-child { left: 0; top: 3px; background: var(--accent-deep); rotate: -10deg; }
.mark i:last-child { right: 0; top: 0; background: var(--accent); rotate: 8deg; }
.nav-links { display: flex; gap: 1.8rem; }
.nav-links a { display: inline-flex; align-items: baseline; gap: 0.35rem; color: var(--fg-2); text-decoration: none; font-stretch: 72%; font-weight: 700; font-size: 0.9rem; text-transform: uppercase; transition: color 200ms; }
.nav-n { color: var(--accent-hi); font-family: var(--mono); font-size: 0.68rem; }
.nav-links a:hover { color: var(--fg); }
.nav-cta { display: flex; justify-content: flex-end; align-items: center; gap: 1.3rem; }
.nav-cta .link { font-size: 0.9rem; }
@media (max-width: 60rem) {
  .nav { grid-template-columns: 1fr auto; }
  .nav-links { display: none; }
}

/* ---------- hero ---------- */
.hero-wrap { position: relative; height: 230vh; }
.hero {
  position: sticky; top: 0;
  height: 100svh;
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  padding: 6.5rem var(--edge) 1.4rem;
  overflow: hidden;
  isolation: isolate;
  background-image:
    linear-gradient(rgb(255 255 255 / 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 0.04) 1px, transparent 1px);
  background-size: 64px 64px;
}
.hero-canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -2; }
/* escurece atrás do texto pra ler por cima dos cards */
.hero-shade {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background:
    linear-gradient(90deg, rgb(10 10 10 / 0.8) 0%, rgb(10 10 10 / 0.3) 45%, transparent 70%),
    linear-gradient(to top, var(--bg) 0%, transparent 28%);
}
.frame { position: absolute; inset: 5.2rem calc(var(--edge) - 0.6rem) 4.2rem; pointer-events: none; }
.frame i { position: absolute; width: 18px; height: 18px; border: 1px solid var(--accent); }
.frame i:nth-child(1) { top: 0; left: 0; border-width: 2px 0 0 2px; }
.frame i:nth-child(2) { top: 0; right: 0; border-width: 2px 2px 0 0; }
.frame i:nth-child(3) { bottom: 0; left: 0; border-width: 0 0 2px 2px; }
.frame i:nth-child(4) { bottom: 0; right: 0; border-width: 0 2px 2px 0; }
.hero-meta { display: flex; justify-content: space-between; gap: 1rem; color: var(--fg-2); }
.hero-clock { display: inline-flex; align-items: center; gap: 0.5rem; font-variant-numeric: tabular-nums; color: var(--fg); }
.hero-clock i { width: 8px; height: 8px; background: var(--live); box-shadow: 0 0 12px var(--live); animation: blink 1.6s steps(2, jump-none) infinite; }
@keyframes blink { 50% { opacity: 0.2; } }
.hero-title {
  align-self: center;
  justify-self: start;
  display: grid;
  font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em;
  font-weight: 800;
  font-size: clamp(3rem, 9vw, 9rem);
  line-height: 0.9;
  text-transform: uppercase;
  pointer-events: none;
}
.hero-line { display: block; overflow: hidden; padding-top: 0.04em; perspective: 800px; }
.ch { display: inline-block; will-change: transform; transform-origin: 50% 100%; }
.word { display: inline-block; white-space: nowrap; }
.word + .word { margin-left: 0.2em; }
.hero-word { color: var(--accent-hi); }
.hero-dot { color: #fff; }
.hero-dive {
  position: absolute; left: 50%; top: 50%; translate: -50% -50%;
  width: max-content; max-width: 92vw;
  text-align: center;
  font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em;
  font-size: clamp(2rem, 5.4vw, 5rem);
  line-height: 0.92;
  text-transform: uppercase;
  opacity: 0;
  pointer-events: none;
}
.hero-dive em { display: inline-block; margin-top: 0.08em; padding: 0.02em 0.18em 0; background: var(--accent); color: var(--ink); }
.hero-bottom { display: flex; justify-content: space-between; align-items: end; gap: 2rem; flex-wrap: wrap; }
.hero-sub { max-width: 26rem; color: var(--fg-2); font-size: 1.05rem; line-height: 1.5; }
.hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 1.6rem; }
.hero-foot { display: flex; justify-content: space-between; gap: 1rem; padding-top: 1rem; border-top: 1px solid var(--rule); color: var(--fg-3); }
.hero-games { min-width: 0; white-space: pre; overflow: hidden; text-overflow: ellipsis; }
.hero-hint { display: inline-flex; align-items: center; gap: 0.4rem; flex: none; color: var(--fg-2); }
.hero-hint svg { animation: bob 1.4s ease-in-out infinite; }
@keyframes bob { 50% { translate: 0 3px; } }
@media (max-width: 40rem) {
  .hero { padding-top: 5.5rem; }
  .hero-meta span:first-child { display: none; }
  .hero-title { align-self: end; }
  .frame { display: none; }
  .hero-shade { background: linear-gradient(to top, var(--bg) 0%, rgb(10 10 10 / 0.65) 45%, transparent 75%); }
}

/* ---------- manifesto ---------- */
.manifesto { position: relative; height: 260vh; background: var(--light); color: var(--ink); }
.manifesto-sticky {
  position: sticky; top: 0;
  height: 100svh;
  display: grid; place-content: center; justify-items: center; gap: 1.6rem;
  padding: 0 var(--edge);
  overflow: hidden;
  text-align: center;
  perspective: 900px;
}
.manifesto .chapter { position: absolute; top: 5.5rem; left: var(--edge); margin: 0; color: #3f3f46; }
.manifesto .chapter span { background: var(--ink); color: var(--accent); }
.manifesto-kicker { font-family: var(--mono); font-weight: 700; font-size: 0.95rem; text-transform: uppercase; color: #52525b; }
.manifesto-word { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-weight: 800; font-size: clamp(2.4rem, 8vw, 8rem); line-height: 0.9; text-transform: uppercase; transform-style: preserve-3d; }
.manifesto-sub { max-width: 28rem; color: rgb(10 10 10 / 0.8); font-size: 1.05rem; font-weight: 500; }

/* ---------- como funciona (horizontal) ---------- */
.how-wrap { position: relative; height: 420vh; }
.how-sticky { position: sticky; top: 0; height: 100svh; overflow: hidden; }
.how-track { display: flex; height: 100%; width: max-content; will-change: transform; }
.panel {
  position: relative;
  flex: none;
  width: 100vw;
  height: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 3rem;
  padding: 6rem var(--edge) 4rem;
  border-right: 1px solid var(--rule);
  overflow: hidden;
}
.panel--intro { width: 80vw; grid-template-columns: 1fr; align-content: center; }
.panel--intro .title { font-size: clamp(2.6rem, 6.6vw, 6.4rem); }
.panel-text { display: inline-flex; align-items: center; gap: 0.5rem; margin-top: 2rem; color: var(--fg-2); font-stretch: 72%; font-weight: 700; text-transform: uppercase; }
.panel-copy { display: grid; gap: 1rem; max-width: 28rem; }
.panel-big {
  font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em;
  font-size: clamp(4rem, 11vw, 10rem);
  line-height: 0.85;
  color: transparent;
  -webkit-text-stroke: 2px var(--accent-hi);
}
.panel-copy h3 { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-weight: 800; font-size: clamp(1.8rem, 3.2vw, 3rem); line-height: 0.95; text-transform: uppercase; }
.panel-copy p { color: var(--fg-2); font-size: 1.05rem; }
.panel-visual { display: grid; place-items: center; height: 100%; min-height: 0; }
.build-stage, .match-stage { perspective: 1200px; }
.build-card { width: min(18rem, 60vw); transform-style: preserve-3d; }
.match-stage { position: relative; }
.match-card { position: absolute; width: min(13rem, 30vw); transform-style: preserve-3d; }
.match-card--a { translate: -48% 0; }
.match-card--b { translate: 48% 0; }
.match-word {
  position: relative; z-index: 2;
  font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em;
  font-size: clamp(2.2rem, 4.4vw, 4.4rem);
  line-height: 0.92;
  text-align: center;
  text-transform: uppercase;
  color: #fff;
  text-shadow: 0.05em 0.05em 0 var(--ink);
  perspective: 600px;
  pointer-events: none;
}
.how-progress { position: absolute; left: var(--edge); right: var(--edge); bottom: 1.6rem; height: 3px; background: var(--rule); }
.how-progress span { display: block; height: 100%; background: var(--accent); transform: scaleX(0); transform-origin: left; }
@media (max-width: 48rem) {
  .panel { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); gap: 1rem; padding-top: 5rem; }
  .panel--intro { width: 100vw; }
  .panel-big { font-size: 3.2rem; -webkit-text-stroke-width: 1.5px; }
  .panel-copy { gap: 0.5rem; }
  .build-card { width: 13rem; }
  .match-card { width: 10rem; }
}

/* ---------- marquee ---------- */
.marquee { padding: clamp(2.5rem, 6vw, 4.5rem) 0; overflow: hidden; border-block: 1px solid var(--rule); }
.marquee-row { display: flex; width: max-content; white-space: nowrap; will-change: transform; }
.marquee-set { display: inline-flex; align-items: center; }
.marquee-row--big { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-size: clamp(2.6rem, 6vw, 5.8rem); line-height: 1.1; text-transform: uppercase; color: var(--fg); }
.marquee-row--big .hollow { color: transparent; -webkit-text-stroke: 2px var(--fg); }
.marquee-row--big i { width: 0.28em; height: 0.28em; margin: 0 0.45em; background: var(--accent); rotate: 45deg; }
.marquee-row--small { font-stretch: 72%; font-weight: 800; font-size: clamp(1rem, 1.8vw, 1.4rem); text-transform: uppercase; color: var(--fg-3); margin-top: 1rem; }
.marquee-row--small i { font-style: normal; color: var(--accent-hi); margin: 0 1em; }

/* ---------- jogos ---------- */
.games { padding: clamp(5rem, 10vw, 8rem) var(--edge) var(--edge); background: var(--accent); color: var(--ink); }
.games .chapter { color: rgb(10 10 10 / 0.75); }
.games .chapter span { background: var(--ink); color: var(--accent); }
.games .title em { color: transparent; -webkit-text-stroke: 2px var(--ink); }
.games-head { display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 1rem 3rem; margin-bottom: 3rem; }
.games-head .chapter { grid-column: 1 / -1; margin: 0; }
.games-text { max-width: 19rem; color: rgb(10 10 10 / 0.75); font-size: 1rem; }
@media (max-width: 48rem) { .games-head { grid-template-columns: 1fr; } }

/* ---------- recursos ---------- */
.features { padding: clamp(6rem, 13vw, 10rem) var(--edge); max-width: 90rem; margin: 0 auto; }
.features-head { margin-bottom: 3.5rem; }
.index { list-style: none; margin: 0; padding: 0; }
.index-row {
  --line: 1;
  position: relative;
  display: grid;
  grid-template-columns: 3.5rem minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 15rem);
  align-items: center;
  gap: 1.5rem;
  padding: 1.7rem 0;
  transition: background-color 300ms;
}
.index-row::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: var(--rule); transform: scaleX(var(--line)); transform-origin: left; }
.index-row:last-child::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: var(--rule); }
.index-n { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-size: 1.5rem; color: var(--fg-3); transition: color 300ms; }
.index-title { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-weight: 800; font-size: clamp(1.4rem, 2.4vw, 2.1rem); line-height: 1; text-transform: uppercase; transition: color 300ms, transform 500ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.index-text { color: var(--fg-2); font-size: 0.98rem; max-width: 24rem; }
.index-row:hover .index-title { color: var(--accent-hi); transform: translateX(0.5rem); }
.index-row:hover .index-n { color: var(--accent-hi); }
.index-visual { display: flex; flex-wrap: wrap; gap: 0.35rem; justify-content: flex-end; font-size: 0.82rem; color: var(--fg-2); }
.now { display: flex; align-items: center; gap: 0.5rem; width: 100%; justify-content: flex-end; }
.now img { width: 1.4rem; height: 1.4rem; object-fit: cover; filter: grayscale(1); clip-path: polygon(0 0, 70% 0, 100% 30%, 100% 100%, 0 100%); }
.now b { font-weight: 700; color: var(--fg); }
.now em { font-stretch: 72%; font-weight: 800; font-size: 0.72rem; text-transform: uppercase; color: var(--live); min-width: 5.6rem; text-align: right; }
.now em.busy { color: #ffb02e; }
.week { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; width: 11rem; }
.week i { height: 0.8rem; background: rgb(255 255 255 / 0.07); }
.week i.a { background: rgb(166 255 0 / 0.55); }
.week i.b { background: rgb(255 255 255 / 0.25); }
.week i.a.b { background: var(--live); }
.emojis { display: flex; gap: 0.3rem; }
.emojis span { display: grid; place-items: center; width: 2.2rem; height: 2.2rem; background: var(--bg-2); border: 1px solid var(--rule); font-size: 1rem; }
.rep { display: flex; align-items: center; gap: 0.7rem; }
.rep b { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-weight: 800; font-size: 2.4rem; color: var(--fg); line-height: 1; }
.rep span { font-stretch: 72%; font-weight: 700; font-size: 0.75rem; text-transform: uppercase; max-width: 9rem; }
.bubbles { display: grid; gap: 0.3rem; justify-items: end; }
.bubbles span { padding: 0.35rem 0.75rem; background: var(--bg-2); border: 1px solid var(--rule); }
.bubbles .me { background: var(--accent); border-color: var(--accent); color: var(--ink); }
.toggles { display: grid; gap: 0.4rem; }
.toggles span { display: flex; align-items: center; justify-content: flex-end; gap: 0.6rem; }
.toggles i { position: relative; width: 2rem; height: 1.1rem; border: 1px solid var(--rule); background: var(--bg-2); }
.toggles i::after { content: ""; position: absolute; top: 2px; left: 2px; width: calc(1.1rem - 6px); aspect-ratio: 1; background: var(--fg-3); }
.toggles i.on { background: var(--accent); border-color: var(--accent); }
.toggles i.on::after { left: auto; right: 2px; background: var(--ink); }
@media (max-width: 60rem) {
  .index-row { grid-template-columns: 2.8rem 1fr; gap: 0.5rem 1rem; }
  .index-text, .index-visual { grid-column: 2; justify-content: flex-start; }
  .now, .toggles span { justify-content: flex-start; }
  .bubbles { justify-items: start; }
  .index-visual { margin-top: 0.6rem; }
}

/* ---------- squad ---------- */
.squad { padding: clamp(5rem, 10vw, 8rem) var(--edge) 2rem; background: var(--light); color: var(--ink); overflow: hidden; }
.squad .chapter { color: #3f3f46; }
.squad .title em { color: transparent; -webkit-text-stroke: 2px var(--ink); }
.squad-head { display: flex; justify-content: space-between; align-items: end; gap: 2rem; flex-wrap: wrap; margin-bottom: 2.5rem; }
.squad-text { max-width: 19rem; color: #3f3f46; font-size: 1rem; }

/* ---------- mundo ---------- */
.world { padding: clamp(5rem, 10vw, 8rem) var(--edge); border-top: 1px solid var(--rule); background-image: linear-gradient(rgb(255 255 255 / 0.035) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.035) 1px, transparent 1px); background-size: 64px 64px; }
.world-head { display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 1rem 3rem; margin-bottom: 3rem; }
.world-head .chapter { grid-column: 1 / -1; margin: 0; }
.world-text { max-width: 19rem; color: var(--fg-2); font-size: 1rem; }
@media (max-width: 48rem) { .world-head { grid-template-columns: 1fr; } }

/* ---------- final ---------- */
.cta {
  position: relative;
  display: grid; justify-items: center; gap: 1.6rem;
  min-height: 100svh;
  align-content: center;
  padding: clamp(6rem, 13vw, 10rem) var(--edge) clamp(4rem, 8vw, 6rem);
  text-align: center;
  overflow: hidden;
  isolation: isolate;
}
.cta-canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; }
.cta .chapter { margin: 0; color: rgb(255 255 255 / 0.8); }
.cta-word { font-family: var(--display); font-stretch: 125%; letter-spacing: -0.03em; font-size: clamp(4.5rem, 19vw, 17rem); line-height: 0.88; text-transform: uppercase; overflow: hidden; padding: 0.04em 0.06em 0; perspective: 900px; }
.cta-q { color: var(--accent-hi); }
.cta-sub { font-size: 1.1rem; color: var(--fg); }
.cta .hero-actions { justify-content: center; }

.foot { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 2rem; padding: 1.6rem var(--edge) 2rem; border-top: 1px solid var(--rule); color: var(--fg-3); font-weight: 600; text-transform: none; font-stretch: 85%; }
@media (max-width: 48rem) { .foot { grid-template-columns: 1fr; gap: 0.8rem; } }

@media (pointer: coarse) { .mouse-only { display: none; } }

@media (prefers-reduced-motion: reduce) {
  .hero-wrap { height: auto; }
  .hero { position: relative; }
  .hero-dive { display: none; }
  .manifesto { height: auto; }
  .manifesto-sticky { position: static; height: auto; padding-block: 8rem; }
  .manifesto-word .ch--it { color: var(--ink); }
  .how-wrap { height: auto; }
  .how-sticky { position: static; height: auto; overflow: visible; }
  .how-track { flex-direction: column; width: 100%; }
  .panel { width: 100%; height: auto; min-height: 80svh; border-right: 0; border-bottom: 1px solid var(--rule); }
  .hero-clock i, .hero-hint svg { animation: none; }
  .btn::before, .btn svg { transition: none; }
}
</style>
