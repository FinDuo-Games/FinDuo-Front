<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource-variable/geist/wght.css'
import '@fontsource-variable/geist-mono/wght.css'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-vue-next'
import { createHero3D, type Hero3D } from './hero3d'
import { createShaderBg } from './shaderbg'
import CardDeck from './CardDeck.vue'
import GamePills from './GamePills.vue'
import HangingBadges from './HangingBadges.vue'
import HoloCard from './HoloCard.vue'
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
const MANIFESTO = 'Bora jogar junto?'
const isJunto = (i: number) => i >= 11 && i <= 15
const CHAR_COLORS = ['#7c3aed', '#b9a3f5', '#121115', '#8a857c', '#5b21b6']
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
      gsap.to(el, { duration: 1.2, scrambleText: { text, chars: '01FINDUO/·', speed: 0.6 }, scrollTrigger: { trigger: el, start: 'top 92%', once: true } })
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
      { x: 0, y: 0, z: 0, rotateX: 0, rotateY: 0, rotate: 0, scale: 1, color: (i: number) => (isJunto(i) ? '#7c3aed' : '#121115'), ease: 'power3.inOut', duration: 1, stagger: { each: 0.012, from: 'random' } },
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
        <p class="mono loader-meta"><span>FinDuo</span><span>Lobby</span></p>
        <p class="loader-mask"><span class="loader-title">Montando o <em>lobby</em>.</span></p>
        <div class="loader-bar"><span :style="{ width: `${progress}%` }" /></div>
        <p class="mono loader-meta"><span>Procurando seu duo</span><span>{{ String(progress).padStart(3, '0') }} / 100</span></p>
      </div>
    </div>

    <!-- topo -->
    <header class="nav" :class="{ 'nav--solid': scrolled }">
      <a href="#topo" class="brand" @click.prevent="goTo('topo')">
        <span class="mark" aria-hidden="true"><i /><i /></span>
        FinDuo
      </a>
      <nav class="nav-links" aria-label="Seções">
        <a href="#como" @click.prevent="goTo('como')"><span class="mono">01</span>Como funciona</a>
        <a href="#jogos" @click.prevent="goTo('jogos')"><span class="mono">02</span>Jogos</a>
        <a href="#recursos" @click.prevent="goTo('recursos')"><span class="mono">03</span>Recursos</a>
        <a href="#squad" @click.prevent="goTo('squad')"><span class="mono">04</span>Squad</a>
      </nav>
      <div class="nav-cta">
        <RouterLink to="/entrar" class="link">Entrar</RouterLink>
        <RouterLink :to="SIGNUP" class="pill-btn pill-btn--sm" data-magnetic>Criar conta</RouterLink>
      </div>
    </header>

    <main>
      <!-- hero: fica preso enquanto a câmera mergulha no anel -->
      <section id="topo" class="hero-wrap">
        <div class="hero">
          <canvas ref="canvas" class="hero-canvas" aria-hidden="true" />
          <div class="hero-shade" aria-hidden="true" />
          <div class="frame" aria-hidden="true"><i /><i /><i /><i /></div>

          <div class="hero-meta mono" data-in>
            <span>Matchmaking social pra quem joga em grupo</span>
            <span class="hero-clock"><i aria-hidden="true" />Lobby aberto · {{ clock }}</span>
          </div>

          <h1 class="hero-title" aria-label="Ache seu duo, trio, squad ou time.">
            <span class="hero-line" aria-hidden="true"><span v-for="(c, i) in split('Ache seu')" :key="i" class="ch">{{ c === ' ' ? ' ' : c }}</span></span>
            <span ref="word" class="hero-line hero-word" aria-hidden="true">
              <span v-for="(c, i) in split(SIZES[sizeIndex])" :key="`${sizeIndex}-${i}`" class="ch">{{ c }}</span><span class="ch hero-dot">.</span>
            </span>
          </h1>

          <p class="hero-dive" aria-hidden="true">Tem gente do seu nível<br /><em>on agora.</em></p>

          <div class="hero-bottom">
            <p class="hero-sub" data-in>
              Um deck de jogadores do seu jogo, do seu rank e do seu horário. Deu match, chama no chat e bora pra partida.
            </p>
            <div class="hero-actions" data-in>
              <RouterLink :to="SIGNUP" class="pill-btn" data-magnetic>Criar conta grátis <span class="pill-btn-ico"><ArrowUpRight :size="16" aria-hidden="true" /></span></RouterLink>
              <button type="button" class="link" @click="goTo('como')">Ver como funciona</button>
            </div>
          </div>

          <div class="hero-foot mono" data-in>
            <span class="hero-games">{{ GAMES_LINE }}</span>
            <span class="hero-hint"><span class="mouse-only">Passa o mouse nos cards · </span>Rolar <ArrowDown :size="13" aria-hidden="true" /></span>
          </div>
        </div>
      </section>

      <!-- manifesto -->
      <section id="manifesto" class="manifesto" aria-label="Manifesto">
        <div class="manifesto-sticky">
          <p class="chapter mono" data-scramble><span>—</span><b>Manifesto</b></p>
          <p class="manifesto-kicker">Solo queue cansa.</p>
          <h2 class="manifesto-word" :aria-label="MANIFESTO">
            <span v-for="(c, i) in split(MANIFESTO)" :key="i" class="ch" :class="{ 'ch--it': isJunto(i) }" aria-hidden="true">{{ c === ' ' ? ' ' : c }}</span>
          </h2>
          <p class="manifesto-sub">Gente do seu nível, no seu horário, com a mesma vibe. Sem rolar Discord atrás de time.</p>
        </div>
      </section>

      <!-- como funciona: trilho horizontal -->
      <section id="como" class="how-wrap">
        <div class="how-sticky">
          <div class="how-track">
            <article class="panel panel--intro">
              <p class="chapter mono" data-scramble><span>01</span><b>Como funciona</b></p>
              <h2 class="title" data-lines>
                <span class="ln"><span>Seu card,</span></span>
                <span class="ln"><span>o deck,</span></span>
                <span class="ln"><span><em>e o match.</em></span></span>
              </h2>
              <p class="panel-text">Três passos. Continua rolando que a gente mostra <ArrowRight :size="15" aria-hidden="true" /></p>
            </article>

            <article class="panel panel--build">
              <div class="panel-copy">
                <span class="panel-big" aria-hidden="true">i.</span>
                <h3>Monta seu card</h3>
                <p>Jogo, rank, função, horários e se joga com mic. Leva poucos toques.</p>
              </div>
              <div class="panel-visual build-stage">
                <div class="build-card"><HoloCard :player="PLAYERS[0]" tilt /></div>
              </div>
            </article>

            <article class="panel panel--deck">
              <div class="panel-copy">
                <span class="panel-big" aria-hidden="true">ii.</span>
                <h3>Passa pelo deck</h3>
                <p>Jogadores e grupos que combinam com você, com o porquê da compatibilidade. Arrasta pro lado.</p>
              </div>
              <div class="panel-visual" data-cursor="arrasta"><CardDeck /></div>
            </article>

            <article class="panel panel--match">
              <div class="panel-copy">
                <span class="panel-big" aria-hidden="true">iii.</span>
                <h3>Deu match, bora</h3>
                <p>Abre o chat, marca a partida e entra na call. O resto é jogar.</p>
              </div>
              <div class="panel-visual match-stage">
                <div class="match-card match-card--a"><HoloCard :player="PLAYERS[2]" /></div>
                <div class="match-card match-card--b"><HoloCard :player="PLAYERS[3]" /></div>
                <p class="match-word" aria-label="Deu match."><span v-for="(c, i) in split('Deu match.')" :key="i" class="ch" aria-hidden="true">{{ c === ' ' ? ' ' : c }}</span></p>
              </div>
            </article>
          </div>
          <div class="how-progress" aria-hidden="true"><span /></div>
        </div>
      </section>

      <!-- marquee -->
      <section class="marquee" aria-hidden="true">
        <div class="marquee-row marquee-row--serif">
          <span v-for="k in 2" :key="k" class="marquee-set"><template v-for="g in MARQUEE_A" :key="g + k">{{ g }}<i>✦</i></template></span>
        </div>
        <div class="marquee-row marquee-row--mono">
          <span v-for="k in 2" :key="k" class="marquee-set"><template v-for="g in MARQUEE_B" :key="g + k">{{ g }}<i>/</i></template></span>
        </div>
      </section>

      <!-- jogos -->
      <section id="jogos" class="games">
        <div class="games-head">
          <p class="chapter mono" data-scramble><span>02</span><b>Jogos</b></p>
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
          <p class="chapter mono" data-scramble><span>03</span><b>Recursos</b></p>
          <h2 class="title" data-lines>
            <span class="ln"><span>Tudo que o grupo precisa,</span></span>
            <span class="ln"><span><em>num app só.</em></span></span>
          </h2>
        </div>
        <ul class="index">
          <li v-for="f in FEATURES" :key="f.n" class="index-row" data-reveal>
            <span class="mono index-n">{{ f.n }}</span>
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
            <p class="chapter mono" data-scramble><span>04</span><b>Squad</b></p>
            <h2 class="title" data-lines>
              <span class="ln"><span>Monta sua squad.</span></span>
              <span class="ln"><span><em>Pendura no fio.</em></span></span>
            </h2>
          </div>
          <p class="squad-text" data-reveal>Cada um tem seu crachá.<span class="mouse-only"> Passa o mouse pra balançar.</span> Toca num crachá pra ver o convite.</p>
        </div>
        <div data-cursor="vira"><HangingBadges /></div>
      </section>

      <!-- chamada final -->
      <section class="cta">
        <canvas ref="ctaCanvas" class="cta-canvas" aria-hidden="true" />
        <p class="chapter mono" data-scramble><span>—</span><b>Fim da fila</b></p>
        <p class="cta-word" aria-hidden="true"><span v-for="(c, i) in split('Bora')" :key="i" class="ch">{{ c }}</span><em class="ch">?</em></p>
        <h2 class="visually-hidden">Bora jogar?</h2>
        <p class="cta-sub">Monta seu card e acha seu duo hoje. É grátis pra começar.</p>
        <div class="hero-actions">
          <RouterLink :to="SIGNUP" class="pill-btn" data-magnetic>Criar minha conta <span class="pill-btn-ico"><ArrowUpRight :size="16" aria-hidden="true" /></span></RouterLink>
          <RouterLink to="/entrar" class="link">Já tenho conta</RouterLink>
        </div>
      </section>
    </main>

    <footer class="foot mono">
      <span class="brand"><span class="mark" aria-hidden="true"><i /><i /></span>FinDuo</span>
      <p>Jogadores desta página são de demonstração. {{ Object.values(GAME_NAMES).join(', ') }} são marcas das respectivas empresas.</p>
      <p>© {{ year }}</p>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  --bg: #0c0b0e;
  --fg: #ecebe6;
  --fg-2: #a9a7a1;
  --fg-3: #6f6d68;
  --rule: rgb(236 235 230 / 0.12);
  --purple: #7c3aed;
  --lilac: #b9a3f5;
  --paper: #e9e6df;
  --paper-ink: #121115;
  --serif: 'Instrument Serif', 'Times New Roman', serif;
  --sans: 'Geist Variable', ui-sans-serif, system-ui, sans-serif;
  --mono: 'Geist Mono Variable', ui-monospace, monospace;
  --edge: clamp(1.25rem, 4vw, 3.5rem);

  position: relative;
  width: 100%;
  background: var(--bg);
  color: var(--fg);
  font-family: var(--sans);
  font-size: 1rem;
  letter-spacing: -0.005em;
  overflow-x: clip;
}
.landing ::selection { background: var(--purple); color: #fff; }
.mono { font-family: var(--mono); font-size: 0.72rem; letter-spacing: 0; font-weight: 400; }
em { font-style: italic; }

/* ---------- peças reutilizadas ---------- */
.chapter { display: flex; align-items: center; gap: 0.9rem; color: var(--fg-3); margin-bottom: 1.6rem; }
.chapter span { color: var(--purple); }
.chapter b { font-weight: 400; }
.chapter::after { content: ""; flex: 0 0 3rem; height: 1px; background: currentColor; opacity: 0.5; }
.title {
  font-family: var(--serif);
  font-weight: 400;
  font-size: clamp(2.6rem, 6vw, 5.4rem);
  line-height: 0.98;
  letter-spacing: -0.02em;
  color: inherit;
}
.title em { color: var(--lilac); }
.ln { display: block; overflow: hidden; padding-bottom: 0.08em; margin-bottom: -0.08em; }
.ln > span { display: inline-block; transform-origin: 0 100%; }

.pill-btn {
  display: inline-flex; align-items: center; gap: 0.8rem;
  height: 3.1rem;
  padding: 0 0.4rem 0 1.4rem;
  border-radius: var(--radius-full);
  background: var(--purple);
  color: #fff;
  font-weight: 500;
  font-size: 0.95rem;
  text-decoration: none;
  transition: background-color 250ms;
}
.pill-btn:hover { background: #6d28d9; }
.pill-btn-ico {
  display: grid; place-items: center;
  width: 2.3rem; height: 2.3rem;
  border-radius: 50%;
  background: #fff; color: var(--purple);
  transition: rotate 350ms var(--ease-out);
}
.pill-btn:hover .pill-btn-ico { rotate: 45deg; }
.pill-btn--sm { height: 2.4rem; padding: 0 1.1rem; font-size: 0.875rem; }
.link {
  position: relative;
  padding: 0.3rem 0;
  border: 0; background: none;
  color: var(--fg);
  font: inherit; font-size: 0.95rem;
  text-decoration: none;
  cursor: pointer;
}
.link::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px;
  background: currentColor; opacity: 0.4;
}
.link:hover::after { opacity: 1; animation: underline 600ms var(--ease-out); }
@keyframes underline { 0% { transform: scaleX(1); transform-origin: right; } 49% { transform: scaleX(0); transform-origin: right; } 50% { transform: scaleX(0); transform-origin: left; } 100% { transform: scaleX(1); transform-origin: left; } }

/* ---------- loader ---------- */
.loader { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; background: var(--bg); clip-path: inset(0 0 0 0); }
.loader-inner { display: grid; gap: 0.9rem; width: min(30rem, 84vw); }
.loader-meta { display: flex; justify-content: space-between; color: var(--fg-3); font-variant-numeric: tabular-nums; }
.loader-mask { overflow: hidden; }
.loader-title { display: block; font-family: var(--serif); font-size: clamp(2.6rem, 7vw, 4.4rem); line-height: 1; letter-spacing: -0.02em; }
.loader-title em { color: var(--lilac); }
.loader-bar { height: 1px; background: var(--rule); }
.loader-bar span { display: block; height: 100%; background: var(--fg); }

/* ---------- topo ---------- */
.nav {
  position: fixed; z-index: 50; top: 0; left: 0; right: 0;
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 1rem;
  padding: 1.1rem var(--edge);
  transition: background-color 400ms, backdrop-filter 400ms, padding 400ms;
}
.nav--solid { background: rgb(12 11 14 / 0.72); backdrop-filter: blur(16px); padding-block: 0.75rem; box-shadow: 0 1px 0 var(--rule); }
.brand { display: inline-flex; align-items: center; gap: 0.6rem; font-weight: 600; font-size: 1.05rem; letter-spacing: -0.02em; text-decoration: none; color: var(--fg); }
.mark { position: relative; width: 20px; height: 20px; }
.mark i { position: absolute; width: 12px; height: 16px; border-radius: 3px; }
.mark i:first-child { left: 0; top: 2px; background: #3b1a7a; rotate: -10deg; }
.mark i:last-child { right: 0; top: 0; background: var(--purple); rotate: 8deg; }
.nav-links { display: flex; gap: 1.9rem; }
.nav-links a { display: inline-flex; align-items: baseline; gap: 0.4rem; color: var(--fg-2); text-decoration: none; font-size: 0.875rem; transition: color 200ms; }
.nav-links a .mono { color: var(--fg-3); font-size: 0.65rem; }
.nav-links a:hover { color: var(--fg); }
.nav-cta { display: flex; justify-content: flex-end; align-items: center; gap: 1.3rem; }
.nav-cta .link { font-size: 0.875rem; }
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
}
.hero-canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -2; }
/* sombra à esquerda pro texto ler bem por cima dos cards */
.hero-shade {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background:
    linear-gradient(90deg, rgb(12 11 14 / 0.75) 0%, rgb(12 11 14 / 0.25) 45%, transparent 70%),
    linear-gradient(to top, var(--bg) 0%, transparent 28%);
}
.frame { position: absolute; inset: 5.2rem calc(var(--edge) - 0.6rem) 4.2rem; pointer-events: none; }
.frame i { position: absolute; width: 14px; height: 14px; border: 1px solid var(--fg-3); }
.frame i:nth-child(1) { top: 0; left: 0; border-width: 1px 0 0 1px; }
.frame i:nth-child(2) { top: 0; right: 0; border-width: 1px 1px 0 0; }
.frame i:nth-child(3) { bottom: 0; left: 0; border-width: 0 0 1px 1px; }
.frame i:nth-child(4) { bottom: 0; right: 0; border-width: 0 1px 1px 0; }
.hero-meta { display: flex; justify-content: space-between; gap: 1rem; color: var(--fg-2); }
.hero-clock { display: inline-flex; align-items: center; gap: 0.5rem; font-variant-numeric: tabular-nums; }
.hero-clock i { width: 6px; height: 6px; border-radius: 50%; background: var(--lilac); animation: blink 2.4s ease-in-out infinite; }
@keyframes blink { 50% { opacity: 0.25; } }
.hero-title {
  align-self: center;
  justify-self: start;
  display: grid;
  font-family: var(--serif);
  font-weight: 400;
  font-size: clamp(4.2rem, 13vw, 12.5rem);
  line-height: 0.86;
  letter-spacing: -0.035em;
  pointer-events: none;
}
.hero-line { display: block; overflow: hidden; padding-bottom: 0.1em; margin-bottom: -0.1em; perspective: 800px; }
.ch { display: inline-block; will-change: transform; transform-origin: 50% 100%; }
.hero-word { font-style: italic; color: var(--lilac); padding-left: 0.04em; }
.hero-dot { color: var(--purple); font-style: normal; }
.hero-dive {
  position: absolute; left: 50%; top: 50%; translate: -50% -50%;
  width: max-content; max-width: 90vw;
  text-align: center;
  font-family: var(--serif);
  font-size: clamp(2.6rem, 7vw, 6.5rem);
  line-height: 0.95;
  letter-spacing: -0.02em;
  opacity: 0;
  pointer-events: none;
  text-shadow: 0 0 60px rgb(12 11 14 / 0.9);
}
.hero-dive em { color: var(--lilac); }
.hero-bottom { display: flex; justify-content: space-between; align-items: end; gap: 2rem; flex-wrap: wrap; }
.hero-sub { max-width: 26rem; color: var(--fg-2); font-size: 1.02rem; line-height: 1.55; }
.hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 1.6rem; }
.hero-foot { display: flex; justify-content: space-between; gap: 1rem; padding-top: 1.1rem; border-top: 1px solid var(--rule); color: var(--fg-3); }
.hero-games { min-width: 0; white-space: pre; overflow: hidden; text-overflow: ellipsis; }
.hero-hint { display: inline-flex; align-items: center; gap: 0.4rem; flex: none; }
.hero-hint svg { animation: bob 2s ease-in-out infinite; }
@keyframes bob { 50% { translate: 0 3px; } }
@media (max-width: 40rem) {
  .hero { padding-top: 5.5rem; }
  .hero-meta span:first-child { display: none; }
  .hero-title { align-self: end; }
  .frame { display: none; }
  .hero-shade { background: linear-gradient(to top, var(--bg) 0%, rgb(12 11 14 / 0.6) 45%, transparent 75%); }
}

/* ---------- manifesto ---------- */
.manifesto { position: relative; height: 260vh; background: var(--paper); color: var(--paper-ink); }
.manifesto-sticky {
  position: sticky; top: 0;
  height: 100svh;
  display: grid; place-content: center; justify-items: center; gap: 1.4rem;
  padding: 0 var(--edge);
  overflow: hidden;
  text-align: center;
  perspective: 900px;
}
.manifesto .chapter { position: absolute; top: 5.5rem; left: var(--edge); margin: 0; color: #8a857c; }
.manifesto-kicker { font-size: 1.05rem; color: #57534e; }
.manifesto-word { font-family: var(--serif); font-weight: 400; font-size: clamp(3.6rem, 12.5vw, 12rem); line-height: 0.95; letter-spacing: -0.035em; transform-style: preserve-3d; }
.ch--it { font-style: italic; }
.manifesto-sub { max-width: 28rem; color: #57534e; }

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
.panel--intro .title { font-size: clamp(3.4rem, 9vw, 8.5rem); }
.panel-text { display: inline-flex; align-items: center; gap: 0.5rem; margin-top: 2rem; color: var(--fg-2); }
.panel-copy { display: grid; gap: 1rem; max-width: 28rem; }
.panel-big {
  font-family: var(--serif);
  font-style: italic;
  font-size: clamp(6rem, 16vw, 15rem);
  line-height: 0.8;
  color: transparent;
  -webkit-text-stroke: 1px var(--lilac);
}
.panel-copy h3 { font-family: var(--serif); font-weight: 400; font-size: clamp(2.2rem, 4vw, 3.6rem); line-height: 1; letter-spacing: -0.02em; }
.panel-copy p { color: var(--fg-2); }
.panel-visual { display: grid; place-items: center; height: 100%; min-height: 0; }
.build-stage, .match-stage { perspective: 1200px; }
.build-card { width: min(18rem, 60vw); transform-style: preserve-3d; }
.match-stage { position: relative; }
.match-card { position: absolute; width: min(13rem, 30vw); transform-style: preserve-3d; }
.match-card--a { translate: -48% 0; }
.match-card--b { translate: 48% 0; }
.match-word {
  position: relative; z-index: 2;
  font-family: var(--serif); font-style: italic;
  font-size: clamp(3.5rem, 8vw, 7.5rem);
  line-height: 1;
  color: #fff;
  text-shadow: 0 10px 40px rgb(124 58 237 / 0.8);
  perspective: 600px;
  pointer-events: none;
}
.how-progress { position: absolute; left: var(--edge); right: var(--edge); bottom: 1.6rem; height: 1px; background: var(--rule); }
.how-progress span { display: block; height: 100%; background: var(--lilac); transform: scaleX(0); transform-origin: left; }
@media (max-width: 48rem) {
  .panel { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); gap: 1rem; padding-top: 5rem; }
  .panel--intro { width: 100vw; }
  .panel-big { font-size: 4.5rem; }
  .panel-copy { gap: 0.5rem; }
  .build-card { width: 13rem; }
  .match-card { width: 10rem; }
}

/* ---------- marquee ---------- */
.marquee { padding: clamp(3rem, 7vw, 5rem) 0; overflow: hidden; border-block: 1px solid var(--rule); }
.marquee-row { display: flex; width: max-content; white-space: nowrap; will-change: transform; }
.marquee-set { display: inline-flex; align-items: center; }
.marquee-row--serif { font-family: var(--serif); font-style: italic; font-size: clamp(3.5rem, 9vw, 8rem); line-height: 1.05; color: var(--fg); }
.marquee-row--serif i { font-style: normal; font-size: 0.35em; color: var(--purple); margin: 0 0.6em; }
.marquee-row--mono { font-family: var(--mono); font-size: clamp(0.9rem, 1.6vw, 1.25rem); color: var(--fg-3); margin-top: 1rem; }
.marquee-row--mono i { font-style: normal; color: var(--purple); margin: 0 1.2em; }

/* ---------- jogos ---------- */
.games { padding: clamp(5rem, 10vw, 8rem) var(--edge) var(--edge); background: var(--purple); color: #fff; }
.games .chapter, .games .chapter span { color: rgb(255 255 255 / 0.7); }
.games .title em { color: #ddd6fe; }
.games-head { display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 1rem 3rem; margin-bottom: 3rem; }
.games-head .chapter { grid-column: 1 / -1; margin: 0; }
.games-text { max-width: 19rem; color: rgb(255 255 255 / 0.8); font-size: 0.95rem; }
@media (max-width: 48rem) { .games-head { grid-template-columns: 1fr; } }

/* ---------- recursos ---------- */
.features { padding: clamp(6rem, 13vw, 10rem) var(--edge); max-width: 86rem; margin: 0 auto; }
.features-head { margin-bottom: 3.5rem; }
.index { list-style: none; margin: 0; padding: 0; }
.index-row {
  --line: 1;
  position: relative;
  display: grid;
  grid-template-columns: 3rem minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 15rem);
  align-items: center;
  gap: 1.5rem;
  padding: 1.6rem 0;
}
.index-row::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: var(--rule); transform: scaleX(var(--line)); transform-origin: left; }
.index-row:last-child::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: var(--rule); }
.index-n { color: var(--fg-3); }
.index-title { font-family: var(--serif); font-weight: 400; font-size: clamp(1.7rem, 3vw, 2.5rem); line-height: 1.05; letter-spacing: -0.015em; transition: color 300ms, transform 500ms var(--ease-out); }
.index-text { color: var(--fg-2); font-size: 0.95rem; max-width: 24rem; }
.index-row:hover .index-title { color: var(--lilac); font-style: italic; transform: translateX(0.4rem); }
.index-row:hover .index-n { color: var(--purple); }
.index-visual { display: flex; flex-wrap: wrap; gap: 0.35rem; justify-content: flex-end; font-size: 0.8rem; color: var(--fg-2); }
.now { display: flex; align-items: center; gap: 0.5rem; width: 100%; justify-content: flex-end; }
.now img { width: 1.3rem; height: 1.3rem; border-radius: 50%; object-fit: cover; filter: grayscale(1); }
.now b { font-weight: 500; color: var(--fg); }
.now em { font-family: var(--mono); font-style: normal; font-size: 0.68rem; color: var(--lilac); min-width: 5.6rem; text-align: right; }
.now em.busy { color: #d6a35c; }
.week { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; width: 11rem; }
.week i { height: 0.8rem; background: rgb(236 235 230 / 0.07); }
.week i.a { background: rgb(124 58 237 / 0.55); }
.week i.b { background: rgb(185 163 245 / 0.3); }
.week i.a.b { background: var(--fg); }
.emojis { display: flex; gap: 0.3rem; }
.emojis span { display: grid; place-items: center; width: 2.1rem; height: 2.1rem; border: 1px solid var(--rule); border-radius: 50%; font-size: 1rem; }
.rep { display: flex; align-items: baseline; gap: 0.6rem; }
.rep b { font-family: var(--serif); font-weight: 400; font-size: 2rem; color: var(--fg); line-height: 1; }
.rep span { font-family: var(--mono); font-size: 0.68rem; max-width: 9rem; }
.bubbles { display: grid; gap: 0.3rem; justify-items: end; }
.bubbles span { padding: 0.3rem 0.7rem; border: 1px solid var(--rule); border-radius: 999px; }
.bubbles .me { background: var(--purple); border-color: var(--purple); color: #fff; }
.toggles { display: grid; gap: 0.4rem; }
.toggles span { display: flex; align-items: center; justify-content: flex-end; gap: 0.6rem; }
.toggles i { position: relative; width: 1.9rem; height: 1.05rem; border-radius: 999px; border: 1px solid var(--rule); }
.toggles i::after { content: ""; position: absolute; top: 2px; left: 2px; width: calc(1.05rem - 6px); aspect-ratio: 1; border-radius: 50%; background: var(--fg-3); }
.toggles i.on { background: var(--purple); border-color: var(--purple); }
.toggles i.on::after { left: auto; right: 2px; background: #fff; }
@media (max-width: 60rem) {
  .index-row { grid-template-columns: 2.5rem 1fr; gap: 0.5rem 1rem; }
  .index-text, .index-visual { grid-column: 2; justify-content: flex-start; }
  .now, .toggles span { justify-content: flex-start; }
  .bubbles { justify-items: start; }
  .index-visual { margin-top: 0.6rem; }
}

/* ---------- squad ---------- */
.squad { padding: clamp(5rem, 10vw, 8rem) var(--edge) 2rem; background: var(--paper); color: var(--paper-ink); overflow: hidden; }
.squad .chapter { color: #8a857c; }
.squad .title em { color: var(--purple); }
.squad-head { display: flex; justify-content: space-between; align-items: end; gap: 2rem; flex-wrap: wrap; margin-bottom: 2.5rem; }
.squad-text { max-width: 19rem; color: #57534e; font-size: 0.95rem; }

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
.cta .chapter { margin: 0; color: rgb(236 235 230 / 0.7); }
.cta .chapter::after { display: none; }
.cta-word { font-family: var(--serif); font-size: clamp(7rem, 28vw, 24rem); line-height: 0.82; letter-spacing: -0.04em; overflow: hidden; padding: 0 0.14em 0.08em; perspective: 900px; }
.cta-word em { color: var(--lilac); }
.cta-sub { font-size: 1.05rem; color: var(--fg); }
.cta .hero-actions { justify-content: center; }

.foot { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 2rem; padding: 1.6rem var(--edge) 2rem; border-top: 1px solid var(--rule); color: var(--fg-3); }
.foot .brand { font-family: var(--sans); font-size: 0.95rem; }
@media (max-width: 48rem) { .foot { grid-template-columns: 1fr; gap: 0.8rem; } }

@media (pointer: coarse) { .mouse-only { display: none; } }

@media (prefers-reduced-motion: reduce) {
  .hero-wrap { height: auto; }
  .hero { position: relative; }
  .hero-dive { display: none; }
  .manifesto { height: auto; }
  .manifesto-sticky { position: static; height: auto; padding-block: 8rem; }
  .manifesto-word .ch--it { color: var(--purple); }
  .how-wrap { height: auto; }
  .how-sticky { position: static; height: auto; overflow: visible; }
  .how-track { flex-direction: column; width: 100%; }
  .panel { width: 100%; height: auto; min-height: 80svh; border-right: 0; border-bottom: 1px solid var(--rule); }
  .hero-clock i, .hero-hint svg { animation: none; }
}
</style>
