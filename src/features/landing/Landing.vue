<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from 'gsap'
import '@fontsource-variable/geist/wght.css'
import {
  ArrowRight, Ban, CalendarClock, Check, Flag, Headphones, MessageCircle, Mic, ShieldCheck, Star, Swords, Trophy, UsersRound,
} from 'lucide-vue-next'
import CardDeck from './CardDeck.vue'
import GamePills from './GamePills.vue'
import HoloCard from './HoloCard.vue'
import { GAME_COVERS, GAME_NAMES, PLAYERS } from './data'

const SIGNUP = { name: 'entrar', query: { modo: 'criar' } }
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* o que todo mundo já viveu na solo queue, no formato do killfeed: entra uma linha nova, a mais velha sai */
const KILLFEED = [
  { who: 'random_7721', what: 'abandonou a partida', icon: Ban },
  { who: 'seu duo', what: 'foi dormir no meio da MD3', icon: CalendarClock },
  { who: 'xX_Tilt_Xx', what: 'xingou geral no chat', icon: Flag },
  { who: 'você', what: 'caiu com 4 sem mic', icon: Mic },
  { who: 'mid_ou_feed', what: 'pegou mid e deu feed', icon: Swords },
  { who: 'afk_lucas', what: 'tá AFK desde o round 3', icon: Ban },
  { who: 'o tryhard', what: 'te culpou pela derrota', icon: Flag },
  { who: 'seu time', what: 'deu surrender aos 15', icon: Flag },
] as const
let feedSeq = 0
const nextKill = () => ({ ...KILLFEED[feedSeq % KILLFEED.length], id: feedSeq++ })
const feed = ref(Array.from({ length: 4 }, nextKill))
let feedTimer: number | undefined
function startFeed() {
  if (reduced || feedTimer) return
  feedTimer = window.setInterval(() => (feed.value = [...feed.value.slice(1), nextKill()]), 2200)
}

/* XP: cada passo visto vale 100 */
const xp = ref(0)
/* contadores que sobem quando aparecem */
const compat = ref(0)
const rep = ref(0)
function countTo(target: { value: number }, to: number, duration = 1.4) {
  if (reduced) return void (target.value = to)
  gsap.to(target, { value: to, duration, ease: 'power3.out' })
}

/* botão Recusar da tela final: faz charme antes de deixar sair */
const declined = ref(false)
function decline() {
  if (declined.value) return void document.getElementById('topo')?.scrollIntoView({ behavior: 'smooth' })
  declined.value = true
}

const FIXES = [
  { icon: Star, title: 'Reputação depois da partida', text: 'Quem some ou trolla perde nota e aparece menos no deck.' },
  { icon: Headphones, title: 'Filtro de mic, elo e horário', text: 'Só aparece quem joga do seu jeito e na sua hora.' },
  { icon: ShieldCheck, title: 'Bloqueia e denuncia em dois toques', text: 'Viu alguém tóxico? Some do seu deck na hora.' },
]

const FEATURES = [
  { icon: Swords, title: 'Bora jogar agora', text: 'Marca que tá on e vê quem também tá procurando partida neste minuto.' },
  { icon: CalendarClock, title: 'Agenda que bate', text: 'Cruza seus horários com os do grupo e mostra quando todo mundo pode.' },
  { icon: UsersRound, title: 'Times e clãs', text: 'Monta o time fixo, abre vaga e organiza os treinos.' },
  { icon: Trophy, title: 'Duo pra subir', text: 'Filtra por elo e função. Achou o parça certo, fixa o duo.' },
  { icon: MessageCircle, title: 'Chat e convite', text: 'Conversa no match, chama pro squad e manda o convite da partida.' },
  { icon: ShieldCheck, title: 'Você no controle', text: 'Escolhe quem vê seu perfil, seu elo e quando você tá on.' },
]

const FAQ = [
  { q: 'É de graça?', a: 'É. Dá pra criar o card, dar swipe, conversar e entrar em partida sem pagar. O Plus é opcional e libera filtros avançados e tira os anúncios.' },
  { q: 'Precisa de Discord?', a: 'Não. O chat é no próprio FinDuo. Se quiser, coloca seu Discord no perfil e chama a galera pra call.' },
  { q: 'Tem pra celular?', a: 'Tem. Abre no navegador e dá pra instalar como app na tela inicial.' },
  { q: 'E se o cara for tóxico?', a: 'Bloqueia e denuncia em dois toques. Avaliação ruim derruba a reputação dele, e quem tem nota baixa aparece menos.' },
  { q: 'Meu jogo não tá na lista. E aí?', a: 'Digita o nome que ele entra no seu perfil. A lista é só um atalho.' },
]

const open = ref<number | null>(0)
const page = ref<HTMLElement>()
const scrolled = ref(false)
const onScroll = () => (scrolled.value = window.scrollY > 24)

let io: IntersectionObserver | undefined
onMounted(() => {
  window.scrollTo(0, 0)
  window.addEventListener('scroll', onScroll, { passive: true })
  /* blocos aparecem uma vez, quando entram na tela */
  io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return
      reveal(e.target as HTMLElement)
      io?.unobserve(e.target)
    }),
    { threshold: 0.3 },
  )
  page.value?.querySelectorAll<HTMLElement>('[data-in]').forEach((el) => (reduced ? reveal(el) : io?.observe(el)))
})
function reveal(el: HTMLElement) {
  el.classList.add('in')
  if (el.hasAttribute('data-xp')) xp.value += 100
  if (el.querySelector('.why')) countTo(compat, 94)
  if (el.classList.contains('rep-card')) countTo(rep, 4.9)
  if (el.classList.contains('pain')) startFeed()
}
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  io?.disconnect()
  clearInterval(feedTimer)
})

const year = new Date().getFullYear()
</script>

<template>
  <div ref="page" class="landing">
    <!-- topo -->
    <header class="nav" :class="{ 'nav--solid': scrolled }">
      <a href="#topo" class="brand" aria-label="FinDuo, início">
        <span class="logo" aria-hidden="true">F<span>D</span></span>
        FinDuo
      </a>
      <nav class="nav-links" aria-label="Seções">
        <a href="#como">Como funciona</a>
        <a href="#jogos">Jogos</a>
        <a href="#respeito">Sem toxicidade</a>
        <a href="#perguntas">Perguntas</a>
      </nav>
      <div class="nav-cta">
        <RouterLink to="/entrar" class="nav-login">Entrar</RouterLink>
        <RouterLink :to="SIGNUP" class="btn-brand btn-brand--sm">Criar conta</RouterLink>
      </div>
    </header>

    <main>
      <!-- hero -->
      <section id="topo" class="hero">
        <div class="arena" aria-hidden="true"><div class="arena-grid" /><div class="arena-glow" /></div>
        <div class="hero-copy">
          <p class="tag"><span class="dot" aria-hidden="true" /> Lobby aberto · grátis pra começar</p>
          <h1>Para de carregar <span class="hl glitch" data-text="random">random</span>.</h1>
          <p class="lead">
            Acha duo, trio ou squad do seu jogo, do seu elo e do seu horário.
            Deu match, chama no chat e bora pra partida.
          </p>
          <div class="actions">
            <RouterLink :to="SIGNUP" class="btn-brand">Criar conta grátis <ArrowRight :size="18" aria-hidden="true" /></RouterLink>
            <a href="#como" class="btn-line">Ver como funciona</a>
          </div>
          <div class="games-row">
            <span class="covers" aria-hidden="true">
              <img v-for="g in GAME_COVERS.slice(0, 6)" :key="g" :src="`/games/${g}.jpg`" alt="" width="36" height="36" />
            </span>
            <span>{{ GAME_NAMES.valorant }}, {{ GAME_NAMES.cs2 }}, LoL, Fortnite e mais. Ou digita o seu.</span>
          </div>
        </div>

        <div class="hero-deck">
          <span class="sticker" aria-hidden="true">sem tilt<br />garantido*</span>
          <CardDeck />
        </div>
      </section>

      <!-- problema: killfeed -->
      <section class="pain" data-in>
        <div class="pain-head">
          <h2>Solo queue é isso aí.</h2>
          <p>Você conhece cada linha desse killfeed.</p>
        </div>
        <TransitionGroup tag="ol" name="kf" class="killfeed" aria-label="Situações comuns na solo queue">
          <li v-for="k in feed" :key="k.id">
            <b>{{ k.who }}</b>
            <component :is="k.icon" :size="16" aria-hidden="true" />
            <span>{{ k.what }}</span>
          </li>
        </TransitionGroup>
        <div class="fixes">
          <h3>No FinDuo, não.</h3>
          <ul>
            <li v-for="f in FIXES" :key="f.title">
              <span class="ico"><component :is="f.icon" :size="20" aria-hidden="true" /></span>
              <div>
                <strong>{{ f.title }}</strong>
                <p>{{ f.text }}</p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <!-- como funciona -->
      <section id="como" class="how">
        <h2 class="section-title" data-in>Três passos e você tá no lobby.</h2>
        <div class="xp" :class="{ 'xp--up': xp >= 300 }" aria-hidden="true">
          <span class="xp-lvl">{{ xp >= 300 ? 'LV 2' : 'LV 1' }}</span>
          <span class="xp-bar"><span :style="{ width: `${Math.min(xp, 300) / 3}%` }" /></span>
          <span class="xp-num">{{ xp >= 300 ? 'Level up!' : `${xp} / 300 XP` }}</span>
        </div>
        <ol class="steps">
          <li class="step" data-in data-xp>
            <div class="step-visual step-visual--card">
              <HoloCard :player="PLAYERS[1]" tilt />
            </div>
            <p class="step-n">Passo 1</p>
            <h3>Monta seu card</h3>
            <p>Jogo, elo, função, horário e se joga com mic. Leva menos que uma fila de ranqueada.</p>
          </li>
          <li class="step" data-in data-xp>
            <div class="step-visual">
              <div class="why">
                <p class="why-title">Por que vocês combinam</p>
                <span><Check :size="14" aria-hidden="true" /> Mesmo elo: Diamante</span>
                <span><Check :size="14" aria-hidden="true" /> Os dois jogam de noite</span>
                <span><Check :size="14" aria-hidden="true" /> Os dois têm mic</span>
                <span class="why-score">{{ compat }}% compatível</span>
              </div>
            </div>
            <p class="step-n">Passo 2</p>
            <h3>Dá swipe</h3>
            <p>O deck mostra quem combina com você e o porquê. Curtiu, manda pra direita.</p>
          </li>
          <li class="step" data-in data-xp>
            <div class="step-visual">
              <div class="chat">
                <p class="chat-match">Deu match com <b>kaiozin</b></p>
                <span class="bubble" style="--d: 0">bora uma ranqueada?</span>
                <span class="bubble bubble--me" style="--d: 1">bora. 21h? eu vou de jungle</span>
                <span class="typing" aria-hidden="true"><i /><i /><i /></span>
                <span class="bubble" style="--d: 2">fechou, chama que eu tô on</span>
              </div>
            </div>
            <p class="step-n">Passo 3</p>
            <h3>Deu match, bora</h3>
            <p>Abre o chat, marca a partida e entra na call. O resto é jogar.</p>
          </li>
        </ol>
      </section>

      <!-- jogos -->
      <section id="jogos" class="games">
        <div class="games-head" data-in>
          <h2 class="section-title">Do Valorant ao Rocket.</h2>
          <p>Filtra por elo, função, modo e vibe. <span class="mouse-only">Pega uma pílula e joga pro lado.</span></p>
        </div>
        <GamePills />
      </section>

      <!-- sem toxicidade -->
      <section id="respeito" class="respect">
        <div class="respect-copy" data-in>
          <h2 class="section-title">Aqui tóxico fica no banco.</h2>
          <p>
            Depois de cada partida, um avalia o outro. Comunicou bem, foi pontual e não tiltou? A nota sobe.
            Sumiu no meio do jogo ou xingou geral? A nota cai, e quem tem nota baixa aparece menos no deck.
          </p>
          <p class="small">Bloquear e denunciar leva dois toques. A pessoa some do seu deck e do seu chat.</p>
        </div>
        <div class="rep-card" data-in>
          <div class="rep-head">
            <img :src="PLAYERS[0].photo" alt="" width="56" height="56" />
            <div>
              <strong>{{ PLAYERS[0].tag }}</strong>
              <span>{{ PLAYERS[0].gameName }} · {{ PLAYERS[0].rank }}</span>
            </div>
            <span class="rep-score"><Star :size="16" aria-hidden="true" /> {{ rep.toFixed(1).replace('.', ',') }}</span>
          </div>
          <div class="rep-tags">
            <span>Comunica bem</span><span>Sem tilt</span><span>Pontual</span><span>Joga em equipe</span>
          </div>
          <p class="rep-quote">“Callou tudo, segurou o B sozinho e ainda pediu desculpa pelo clutch perdido.”</p>
          <p class="rep-meta">Avaliação de demonstração</p>
        </div>
      </section>

      <!-- recursos -->
      <section class="features">
        <h2 class="section-title" data-in>Tudo que o seu squad precisa.</h2>
        <ul class="feature-grid">
          <li v-for="f in FEATURES" :key="f.title" data-in>
            <span class="ico"><component :is="f.icon" :size="22" aria-hidden="true" /></span>
            <h3>{{ f.title }}</h3>
            <p>{{ f.text }}</p>
          </li>
        </ul>
      </section>

      <!-- perguntas -->
      <section id="perguntas" class="faq">
        <h2 class="section-title" data-in>Perguntas que o seu duo faria.</h2>
        <div class="faq-list">
          <div v-for="(f, i) in FAQ" :key="f.q" class="faq-item" :class="{ 'faq-item--open': open === i }">
            <button type="button" :aria-expanded="open === i" :aria-controls="`faq-${i}`" @click="open = open === i ? null : i">
              {{ f.q }}<span class="faq-plus" aria-hidden="true" />
            </button>
            <p v-show="open === i" :id="`faq-${i}`">{{ f.a }}</p>
          </div>
        </div>
      </section>

      <!-- chamada final -->
      <section class="cta" data-in>
        <p class="cta-found"><span class="dot dot--dark" aria-hidden="true" /> Partida encontrada</p>
        <h2>Bora?</h2>
        <p>Seu próximo duo pode estar on agora.</p>
        <div class="accept-timer" aria-hidden="true"><span /></div>
        <div class="cta-actions">
          <RouterLink :to="SIGNUP" class="btn-dark btn-accept">Aceitar <ArrowRight :size="18" aria-hidden="true" /></RouterLink>
          <button type="button" class="btn-decline" :class="{ 'btn-decline--shake': declined }" @click="decline">
            {{ declined ? 'Tem certeza? Seu duo tá esperando.' : 'Recusar' }}
          </button>
        </div>
        <RouterLink to="/entrar" class="cta-login">Já tenho conta</RouterLink>
      </section>
    </main>

    <footer class="foot">
      <span class="brand"><span class="logo" aria-hidden="true">F<span>D</span></span>FinDuo</span>
      <p>
        * A gente tenta. Jogadores e avaliações desta página são de demonstração.
        {{ Object.values(GAME_NAMES).join(', ') }} são marcas das respectivas empresas.
      </p>
      <p>© {{ year }}</p>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  --bg: #05060a;
  --bg-2: #0c1017;
  --bg-3: #141a24;
  --line: rgb(255 255 255 / 0.08);
  --fg: #f2f5f8;
  --fg-2: #b9c2cf;
  --fg-3: #7d8796;
  --green: #39ff88;
  --green-deep: #1fd46a;
  --ink: #05060a;
  --edge: clamp(1.25rem, 5vw, 4rem);
  --max: 72rem;

  width: 100%;
  background: var(--bg);
  color: var(--fg);
  font-family: 'Geist Variable', 'Inter', ui-sans-serif, system-ui, sans-serif;
  overflow-x: clip;
}
.landing ::selection { background: var(--green); color: var(--ink); }
.landing section { scroll-margin-top: 5rem; }
h1, h2, h3 { margin: 0; letter-spacing: -0.035em; }
p { margin: 0; }

/* ---------- peças ---------- */
.btn-brand, .btn-line, .btn-dark {
  display: inline-flex; align-items: center; gap: 0.5rem;
  height: 3.25rem; padding: 0 1.5rem;
  border-radius: 14px;
  font-weight: 700; font-size: 1rem;
  text-decoration: none;
  transition: transform 150ms, background-color 150ms, box-shadow 150ms;
}
.btn-brand { background: var(--green); color: var(--ink); box-shadow: 0 6px 0 var(--green-deep), 0 14px 30px -10px rgb(57 255 136 / 0.5); }
.btn-brand:hover { transform: translateY(-2px); box-shadow: 0 8px 0 var(--green-deep), 0 18px 34px -10px rgb(57 255 136 / 0.6); }
.btn-brand:active { transform: translateY(4px); box-shadow: 0 2px 0 var(--green-deep); }
.btn-brand--sm { height: 2.5rem; padding: 0 1.1rem; font-size: 0.9rem; border-radius: 12px; box-shadow: 0 4px 0 var(--green-deep); }
.btn-line { color: var(--fg); box-shadow: inset 0 0 0 1.5px var(--line), inset 0 0 0 1.5px rgb(255 255 255 / 0.18); }
.btn-line:hover { box-shadow: inset 0 0 0 1.5px var(--fg); }
.btn-dark { background: var(--ink); color: var(--green); }
.btn-dark:hover { transform: translateY(-2px); }

.section-title { font-size: clamp(2rem, 4.5vw, 3.4rem); font-weight: 800; line-height: 1.02; }
.ico { display: grid; place-items: center; flex: none; width: 2.75rem; height: 2.75rem; border-radius: 12px; background: rgb(57 255 136 / 0.12); color: var(--green); }

/* aparece ao rolar */
[data-in] { opacity: 0; translate: 0 24px; transition: opacity 600ms ease, translate 600ms cubic-bezier(0.2, 0.8, 0.2, 1); }
[data-in].in { opacity: 1; translate: 0 0; }

/* ---------- topo ---------- */
.nav {
  position: fixed; z-index: 50; top: 0; left: 0; right: 0;
  display: flex; align-items: center; gap: 2rem;
  padding: 1rem var(--edge);
  transition: background-color 250ms, box-shadow 250ms;
}
.nav--solid { background: rgb(5 6 10 / 0.85); backdrop-filter: blur(14px); box-shadow: 0 1px 0 var(--line); }
.brand { display: inline-flex; align-items: center; gap: 0.6rem; color: var(--fg); font-weight: 800; font-size: 1.15rem; letter-spacing: -0.03em; text-decoration: none; }
.logo { display: inline-flex; align-items: center; justify-content: center; width: 2.1rem; height: 2.1rem; border-radius: 10px; background: var(--green); color: var(--ink); font-weight: 900; font-size: 0.95rem; letter-spacing: -0.06em; rotate: -6deg; }
.logo span { color: #0b5a2c; }
.nav-links { display: flex; gap: 1.75rem; margin-left: auto; }
.nav-links a { color: var(--fg-2); text-decoration: none; font-size: 0.92rem; font-weight: 500; }
.nav-links a:hover { color: var(--fg); }
.nav-cta { display: flex; align-items: center; gap: 1.1rem; }
.nav-login { color: var(--fg); text-decoration: none; font-weight: 600; font-size: 0.92rem; }

/* ---------- hero ---------- */
.hero {
  max-width: var(--max); margin: 0 auto;
  min-height: 100svh;
  display: grid; grid-template-columns: 1.15fr 1fr; align-items: center; gap: 3rem;
  padding: 7rem var(--edge) 4rem;
}
.tag { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.8rem; border-radius: 999px; background: var(--bg-3); color: var(--fg-2); font-size: 0.85rem; font-weight: 500; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--green); box-shadow: 0 0 10px var(--green); }
.hero h1 { margin-top: 1.25rem; font-size: clamp(3rem, 7.5vw, 6rem); font-weight: 900; line-height: 0.92; }
.hl { position: relative; color: var(--ink); padding: 0 0.12em; white-space: nowrap; background: var(--green); border-radius: 8px; rotate: -2deg; box-shadow: 0 0 40px rgb(57 255 136 / 0.35); }
.hero h1 { position: relative; z-index: 0; }
.lead { margin-top: 1.5rem; max-width: 30rem; color: var(--fg-2); font-size: 1.15rem; line-height: 1.55; }
.actions { display: flex; flex-wrap: wrap; gap: 0.9rem; margin-top: 2rem; }
.games-row { display: flex; align-items: center; gap: 0.9rem; margin-top: 2.25rem; color: var(--fg-3); font-size: 0.88rem; }
.covers { display: flex; flex: none; }
.covers img { width: 2.25rem; height: 2.25rem; border-radius: 50%; object-fit: cover; border: 2px solid var(--bg); }
.covers img + img { margin-left: -0.6rem; }
.hero-deck { position: relative; display: grid; justify-items: center; }
.sticker {
  position: absolute; z-index: 5; bottom: 5rem; left: 4%;
  display: grid; place-items: center; width: 6.5rem; height: 6.5rem;
  border-radius: 50%; background: #ffd23f; color: var(--ink);
  font-weight: 900; font-size: 0.95rem; line-height: 1.05; text-align: center;
  rotate: -12deg; box-shadow: 0 10px 24px rgb(0 0 0 / 0.4);
}

/* ---------- killfeed ---------- */
.pain {
  max-width: var(--max); margin: 0 auto;
  display: grid; grid-template-columns: 1fr 1fr; gap: 2.5rem 4rem;
  padding: 5rem var(--edge);
}
.pain-head h2 { font-size: clamp(2rem, 4.5vw, 3.4rem); font-weight: 800; }
.pain-head p { margin-top: 0.75rem; color: var(--fg-2); font-size: 1.1rem; }
.killfeed { grid-row: span 2; align-self: center; list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.killfeed li {
  display: flex; align-items: center; gap: 0.6rem;
  padding: 0.7rem 1rem;
  background: linear-gradient(90deg, rgb(255 61 110 / 0.18), rgb(255 255 255 / 0.03) 70%);
  border-left: 3px solid #ff3d6e;
  border-radius: 6px;
  font-size: 1rem;
}
.killfeed li svg { color: #ff3d6e; flex: none; }
.killfeed li b { color: #ff8aa8; }
.killfeed li span { color: var(--fg); }
/* entra pela direita piscando, como no jogo; a mais velha sai pra cima */
.killfeed li:last-child { animation: kf-flash 900ms ease-out; }
.kf-enter-from { opacity: 0; translate: 40px 0; }
.kf-leave-to { opacity: 0; translate: 0 -14px; }
.kf-enter-active, .kf-leave-active { transition: opacity 350ms, translate 350ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.kf-leave-active { position: absolute; width: 100%; }
.kf-move { transition: translate 350ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.killfeed { position: relative; }
@keyframes kf-flash { 0%, 30% { background-color: rgb(255 61 110 / 0.45); } 100% { background-color: transparent; } }
.fixes h3 { font-size: 1.5rem; font-weight: 800; color: var(--green); }
.fixes ul { list-style: none; margin: 1rem 0 0; padding: 0; display: grid; gap: 1rem; }
.fixes li { display: flex; gap: 0.9rem; align-items: flex-start; }
.fixes strong { display: block; font-size: 1.05rem; }
.fixes p { margin-top: 0.2rem; color: var(--fg-2); font-size: 0.95rem; }

/* ---------- como funciona ---------- */
.how { max-width: var(--max); margin: 0 auto; padding: 5rem var(--edge); }
.steps { list-style: none; margin: 2.5rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem; }
.step { display: flex; flex-direction: column; gap: 0.5rem; padding: 1.25rem; border-radius: 22px; background: var(--bg-2); border: 1px solid var(--line); }
.step:nth-child(2) { transition-delay: 100ms; }
.step:nth-child(3) { transition-delay: 200ms; }
.step-visual { display: grid; place-items: center; height: 19rem; margin-bottom: 0.75rem; border-radius: 16px; background: var(--bg-3); overflow: hidden; }
.step-visual--card { padding: 1rem 0; }
.step-visual--card :deep(.holo-wrap) { width: 11.5rem; }
.step-n { color: var(--green); font-weight: 700; font-size: 0.85rem; }
.step h3 { font-size: 1.5rem; font-weight: 800; }
.step p:last-child { color: var(--fg-2); font-size: 0.98rem; line-height: 1.5; }
.why { display: grid; gap: 0.5rem; width: 82%; padding: 1rem; border-radius: 14px; background: var(--bg); }
.why-title { color: var(--fg-3); font-size: 0.8rem; font-weight: 600; }
.why span { display: flex; align-items: center; gap: 0.45rem; padding: 0.45rem 0.6rem; border-radius: 10px; background: var(--bg-3); font-size: 0.88rem; }
.why span svg { color: var(--green); }
.why .why-score { justify-content: center; background: var(--green); color: var(--ink); font-weight: 800; }
.chat { display: grid; gap: 0.45rem; width: 84%; }
.chat-match { margin-bottom: 0.3rem; text-align: center; color: var(--fg-3); font-size: 0.8rem; }
.chat-match b { color: var(--green); }
.bubble { justify-self: start; max-width: 85%; padding: 0.55rem 0.85rem; border-radius: 16px 16px 16px 4px; background: var(--bg); font-size: 0.9rem; }
.bubble--me { justify-self: end; border-radius: 16px 16px 4px 16px; background: var(--green); color: var(--ink); font-weight: 500; }

/* ---------- jogos ---------- */
.games { padding: 5rem var(--edge) 2rem; background: var(--bg-2); border-block: 1px solid var(--line); }
.games-head { max-width: var(--max); margin: 0 auto 1.5rem; display: flex; justify-content: space-between; align-items: end; gap: 1rem 3rem; flex-wrap: wrap; }
.games-head p { max-width: 22rem; color: var(--fg-2); }

/* ---------- respeito ---------- */
.respect { max-width: var(--max); margin: 0 auto; display: grid; grid-template-columns: 1.1fr 1fr; align-items: center; gap: 4rem; padding: 6rem var(--edge); }
.respect-copy p { margin-top: 1.25rem; color: var(--fg-2); font-size: 1.1rem; line-height: 1.6; }
.respect-copy .small { font-size: 0.98rem; color: var(--fg-3); }
.rep-card { display: grid; gap: 1rem; padding: 1.5rem; border-radius: 22px; background: var(--bg-2); border: 1px solid var(--line); rotate: 2deg; box-shadow: 0 30px 60px -30px rgb(0 0 0 / 0.8); }
.rep-head { display: flex; align-items: center; gap: 0.8rem; }
.rep-head img { width: 3.5rem; height: 3.5rem; border-radius: 14px; object-fit: cover; }
.rep-head div { display: grid; }
.rep-head strong { font-size: 1.15rem; }
.rep-head span { color: var(--fg-3); font-size: 0.88rem; }
.rep-score { margin-left: auto; display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.35rem 0.7rem; border-radius: 999px; background: rgb(255 210 63 / 0.15); color: #ffd23f; font-weight: 800; }
.rep-tags { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.rep-tags span { padding: 0.35rem 0.75rem; border-radius: 999px; background: rgb(57 255 136 / 0.12); color: var(--green); font-size: 0.85rem; font-weight: 600; }
.rep-quote { color: var(--fg); font-size: 1.05rem; line-height: 1.5; }
.rep-meta { color: var(--fg-3); font-size: 0.78rem; }

/* ---------- recursos ---------- */
.features { max-width: var(--max); margin: 0 auto; padding: 4rem var(--edge) 5rem; }
.feature-grid { list-style: none; margin: 2.5rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
.feature-grid li { display: grid; gap: 0.6rem; align-content: start; padding: 1.4rem; border-radius: 20px; background: var(--bg-2); border: 1px solid var(--line); transition: border-color 200ms, translate 200ms; }
.feature-grid li:hover { border-color: rgb(57 255 136 / 0.4); }
.feature-grid h3 { margin-top: 0.4rem; font-size: 1.2rem; font-weight: 800; }
.feature-grid p { color: var(--fg-2); font-size: 0.95rem; line-height: 1.5; }

/* ---------- perguntas ---------- */
.faq { max-width: 52rem; margin: 0 auto; padding: 4rem var(--edge) 6rem; }
.faq-list { margin-top: 2rem; display: grid; gap: 0.6rem; }
.faq-item { border-radius: 16px; background: var(--bg-2); border: 1px solid var(--line); }
.faq-item--open { border-color: rgb(57 255 136 / 0.35); }
.faq-item button { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1.1rem 1.25rem; background: none; border: 0; color: var(--fg); font: inherit; font-size: 1.08rem; font-weight: 700; text-align: left; cursor: pointer; }
.faq-plus { position: relative; flex: none; width: 1rem; height: 1rem; }
.faq-plus::before, .faq-plus::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; border-radius: 2px; background: var(--green); transition: rotate 200ms; }
.faq-plus::after { rotate: 90deg; }
.faq-item--open .faq-plus::after { rotate: 0deg; }
.faq-item p { padding: 0 1.25rem 1.2rem; color: var(--fg-2); line-height: 1.6; }

/* ---------- final ---------- */
.cta {
  margin: 0 var(--edge) 4rem; padding: clamp(3rem, 8vw, 6rem) var(--edge);
  display: grid; justify-items: center; gap: 1rem; text-align: center;
  border-radius: 32px; background: var(--green); color: var(--ink);
}
.cta h2 { font-size: clamp(5rem, 18vw, 13rem); font-weight: 900; line-height: 0.85; letter-spacing: -0.06em; }
.cta p { font-size: 1.25rem; font-weight: 600; }
.cta .btn-dark { margin-top: 1rem; }
.cta-login { color: var(--ink); font-weight: 600; }

.foot { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 2rem; padding: 1.75rem var(--edge) 2.5rem; border-top: 1px solid var(--line); color: var(--fg-3); font-size: 0.82rem; }
.foot .logo { width: 1.75rem; height: 1.75rem; font-size: 0.8rem; border-radius: 8px; }

/* ===================== animações gamer ===================== */

/* arena: chão em grade com perspectiva, andando pra frente */
.hero { position: relative; isolation: isolate; }
.arena { position: absolute; inset: 0 calc(-1 * var(--edge)); z-index: -1; overflow: hidden; pointer-events: none; }
.arena-grid {
  position: absolute; left: -50%; right: -50%; bottom: -10%; height: 70%;
  background-image:
    linear-gradient(rgb(57 255 136 / 0.22) 1px, transparent 1px),
    linear-gradient(90deg, rgb(57 255 136 / 0.22) 1px, transparent 1px);
  background-size: 64px 64px;
  transform: perspective(500px) rotateX(62deg);
  transform-origin: center top;
  mask-image: linear-gradient(to top, #000 10%, transparent 85%);
  animation: arena-run 3s linear infinite;
}
@keyframes arena-run { to { background-position: 0 64px; } }
.arena-glow { position: absolute; left: 10%; right: 10%; top: 42%; height: 2px; background: var(--green); box-shadow: 0 0 40px 12px rgb(57 255 136 / 0.25); opacity: 0.6; }

/* "random" com falha de sinal de vez em quando */
.glitch::before, .glitch::after {
  content: attr(data-text);
  position: absolute; inset: 0; padding: 0 0.12em;
  opacity: 0; pointer-events: none;
}
.glitch::before { color: #ff3d6e; animation: glitch-a 4s steps(1) infinite; }
.glitch::after { color: #4cc9ff; animation: glitch-b 4s steps(1) infinite; }
@keyframes glitch-a {
  0%, 88%, 100% { opacity: 0; translate: 0 0; clip-path: inset(0 0 0 0); }
  89% { opacity: 0.9; translate: -4px 1px; clip-path: inset(10% 0 55% 0); }
  91% { opacity: 0.9; translate: 3px -2px; clip-path: inset(60% 0 8% 0); }
  93% { opacity: 0.9; translate: -2px 0; clip-path: inset(30% 0 40% 0); }
}
@keyframes glitch-b {
  0%, 89%, 100% { opacity: 0; translate: 0 0; clip-path: inset(0 0 0 0); }
  90% { opacity: 0.9; translate: 4px -1px; clip-path: inset(50% 0 20% 0); }
  92% { opacity: 0.9; translate: -3px 2px; clip-path: inset(5% 0 70% 0); }
}
.hl.glitch { display: inline-block; }
.hl.glitch::before, .hl.glitch::after { z-index: 1; }

/* luz do status pulsando como "online" */
.dot { animation: online 1.6s ease-in-out infinite; }
@keyframes online { 50% { box-shadow: 0 0 0 6px rgb(57 255 136 / 0); opacity: 0.6; } 0% { box-shadow: 0 0 0 0 rgb(57 255 136 / 0.6); } }

/* adesivo balançando */
.sticker { animation: wobble 3.5s ease-in-out infinite; }
@keyframes wobble { 50% { rotate: -4deg; scale: 1.06; } }

/* brilho que passa no botão */
.btn-brand { position: relative; overflow: hidden; }
.btn-brand::after {
  content: ''; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%;
  background: linear-gradient(100deg, transparent, rgb(255 255 255 / 0.65), transparent);
  skew: -20deg;
  animation: shine 3.2s ease-in-out infinite;
}
@keyframes shine { 0%, 60% { left: -60%; } 100% { left: 130%; } }

/* títulos entram com falha rápida */
.section-title.in, [data-in].in > .section-title { animation: title-in 600ms steps(6, end) both; }
@keyframes title-in {
  0% { clip-path: inset(0 100% 0 0); }
  40% { clip-path: inset(0 30% 0 0); translate: 3px 0; }
  60% { translate: -2px 0; }
  100% { clip-path: inset(0 0 0 0); translate: 0 0; }
}

/* barra de XP dos passos */
.xp { display: flex; align-items: center; gap: 0.9rem; margin-top: 1.5rem; max-width: 34rem; font-weight: 800; font-size: 0.9rem; }
.xp-lvl { padding: 0.25rem 0.6rem; border-radius: 8px; background: var(--bg-3); color: var(--green); }
.xp-bar { flex: 1; height: 12px; border-radius: 999px; background: var(--bg-3); overflow: hidden; box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.6); }
.xp-bar span { display: block; height: 100%; border-radius: inherit; background: repeating-linear-gradient(-45deg, var(--green) 0 10px, var(--green-deep) 10px 20px); box-shadow: 0 0 14px rgb(57 255 136 / 0.6); transition: width 900ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.xp-num { min-width: 7.5rem; color: var(--fg-2); font-variant-numeric: tabular-nums; }
.xp--up .xp-num { color: #ffd23f; animation: level-up 700ms cubic-bezier(0.2, 1.6, 0.4, 1); }
.xp--up .xp-lvl { background: #ffd23f; color: var(--ink); }
@keyframes level-up { 0% { scale: 0.6; } 60% { scale: 1.25; } 100% { scale: 1; } }

/* passos: sobem com o mouse */
.step { transition: opacity 600ms ease, translate 600ms cubic-bezier(0.2, 0.8, 0.2, 1), border-color 200ms, box-shadow 200ms; }
.step:hover { border-color: rgb(57 255 136 / 0.45); box-shadow: 0 0 0 1px rgb(57 255 136 / 0.2), 0 20px 40px -20px rgb(57 255 136 / 0.35); }

/* chat: mensagens chegam uma por vez, com "digitando" antes da última */
.chat .bubble { opacity: 0; translate: 0 10px; }
.step.in .chat .bubble { animation: msg 400ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards; animation-delay: calc(var(--d) * 900ms + 400ms); }
.step.in .chat .bubble[style*="--d: 2"] { animation-delay: 3000ms; }
@keyframes msg { to { opacity: 1; translate: 0 0; } }
.typing { justify-self: start; display: none; gap: 4px; padding: 0.6rem 0.8rem; border-radius: 16px 16px 16px 4px; background: var(--bg); }
.step.in .typing { display: inline-flex; animation: typing-life 3000ms steps(1) forwards; }
@keyframes typing-life { 0%, 70% { opacity: 0; position: static; } 71%, 99% { opacity: 1; } 100% { opacity: 0; position: absolute; } }
.typing i { width: 6px; height: 6px; border-radius: 50%; background: var(--fg-3); animation: blink-dot 1s infinite; }
.typing i:nth-child(2) { animation-delay: 150ms; }
.typing i:nth-child(3) { animation-delay: 300ms; }
@keyframes blink-dot { 50% { translate: 0 -3px; background: var(--fg); } }

/* recursos: ícone pula no hover */
.feature-grid li:hover { translate: 0 -4px; }
.feature-grid li:hover .ico { animation: hop 500ms cubic-bezier(0.2, 1.6, 0.4, 1); background: var(--green); color: var(--ink); }
@keyframes hop { 40% { translate: 0 -8px; rotate: -8deg; } }

/* tela final: "partida encontrada" com tempo pra aceitar */
.cta-found { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.35rem 0.9rem; border-radius: 999px; background: var(--ink); color: var(--green); font-weight: 800; font-size: 0.95rem !important; }
.dot--dark { background: var(--green); }
.accept-timer { width: min(22rem, 80%); height: 8px; margin-top: 0.75rem; border-radius: 999px; background: rgb(5 6 10 / 0.2); overflow: hidden; }
.accept-timer span { display: block; height: 100%; background: var(--ink); transform-origin: left; }
.cta.in .accept-timer span { animation: accept 10s linear infinite; }
@keyframes accept { from { scale: 1 1; } to { scale: 0 1; } }
.cta-actions { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.8rem; margin-top: 0.5rem; }
.cta-actions .btn-dark { margin: 0; }
.btn-accept { animation: pulse-accept 1.4s ease-in-out infinite; }
@keyframes pulse-accept { 50% { box-shadow: 0 0 0 10px rgb(5 6 10 / 0.12); } }
.btn-decline { height: 3.25rem; padding: 0 1.3rem; border: 0; border-radius: 14px; background: transparent; color: var(--ink); font: inherit; font-weight: 700; box-shadow: inset 0 0 0 2px rgb(5 6 10 / 0.35); cursor: pointer; }
.btn-decline--shake { animation: shake 450ms; }
@keyframes shake { 20%, 60% { translate: -6px 0; } 40%, 80% { translate: 6px 0; } }

/* ---------- telas menores ---------- */
@media (max-width: 64rem) {
  .nav-links { display: none; }
  .nav-cta { margin-left: auto; }
  .hero { grid-template-columns: 1fr; padding-top: 6.5rem; min-height: auto; }
  .hero-deck { margin-top: 1rem; }
  .pain, .respect { grid-template-columns: 1fr; gap: 2rem; }
  .killfeed { grid-row: auto; }
  .steps, .feature-grid { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 40rem) {
  .steps, .feature-grid { grid-template-columns: 1fr; }
  .sticker { width: 5.25rem; height: 5.25rem; font-size: 0.78rem; right: 0; }
  .nav-login { display: none; }
  .foot { grid-template-columns: 1fr; gap: 0.75rem; }
  .rep-card { rotate: 0deg; }
}
@media (pointer: coarse) { .mouse-only { display: none; } }
@media (prefers-reduced-motion: reduce) {
  [data-in] { opacity: 1; translate: none; transition: none; }
  .arena-grid, .glitch::before, .glitch::after, .dot, .btn-brand::after, .accept-timer span, .typing, .killfeed li:last-child, .sticker { animation: none !important; }
  .bubble { opacity: 1 !important; animation: none !important; }
  .btn-brand, .btn-dark { transition: none; }
}
</style>
