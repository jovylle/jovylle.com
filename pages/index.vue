<!--
  Home page: one scrollable chat page. Idle (empty thread): hero, icon row, ask box and chips. After the first message the
  hero stays at the top of the page exactly as it was (title, role, description, icon row, plus New chat and the theme toggle;
  scroll up to reach the buttons), the conversation grows below it as normal document scroll (no overlay, no scroll lock) and the
  ask box becomes a composer fixed to the bottom of the viewport (position: fixed, not sticky: the layout root has
  overflow-hidden, which would stop sticky from working). The thread has bottom padding so the last reply is never hidden.
  State and sending live in composables/useHomeChat.js. Replies are typed blocks drawn by components/home/ChatBlocks.vue.
  This is a different component from the floating widget (public/widget/embed-inline.js), which the layout hides on "/"
  and shows on every other page. The two do not share a conversation.
  Every icon button, chip and the ask box send a message; slash commands (/projects, /agents, /solutions, /contact, /help)
  are answered from site data with no model call. Without JavaScript the icon buttons are normal links to the real pages.
  Each reply starts with a flat "Worked for Ns >" row (chevron, no box) that opens to the tools that ran, shown as
  <site_data /> / <model /> / <explain /> tags with a one-line note each. There is no
  "From site data" label: the tags already say where an answer came from.
  Waiting for a reply shows an outline sparkle icon (pulses, turns slowly; still when reduced motion is on) with "Thinking…".
  The layout footer is hidden while a thread is shown (html.jv-thread), so it does not sit next to the fixed composer.
  Idle balance: the idle block (hero, icon row, ask box, chips, 'free daily questions' note) is one flex column centred
  vertically in the space above the layout footer (min-height = viewport minus the footer, see `.home:not(.home--started)`
  in the style block). It grows with its content, so short laptops and phones (390px) still fit and the page scrolls. The
  layout does not render its footer dark-mode button on "/" (layouts/default.vue), so the hero corner toggle is the only one
  on the idle page. None of this applies once a thread has started: the `.home--started` rules keep the normal top-down flow.
  Look: the same tokens as the rest of the site. 3px dashed borders in --divider (dark: --divider-dark), white cards (dark:
  ternary-dark), 8px radius on cards and the composer, 4px on buttons and chips. The fixed composer has a page-coloured
  16px ring (box-shadow) so thread text never shows around it.
  Colours come from --jv-* variables on .home (light, and dark under an ancestor .dark set by layouts/default.vue).
  Layout numbers (column 720, composer 64, gaps 16/24) are in docs/home-thread-design.md.
  Theme toggle (sun/moon, in the idle hero and in the compact bar): it does not change the theme itself. It dispatches the
  window event 'jovylle-home-toggle-theme', and layouts/default.vue runs its toggleDarkMode() (the same path as the footer
  button). The icon follows the layout's `.dark` class and the 'jovylle-widget-theme' event.
  Jump to latest: a 40px round button above the composer, just outside the right edge of the column on wide screens (at the column edge on phones), so it does not cover text. It shows once the thread has started and the bottom of the latest
  reply is below the viewport's bottom 120px, so the visitor has scrolled up. It is updated by window scroll and resize
  listeners (passive) and by thread changes. Clicking it scrolls so the last assistant message's bottom sits above the
  composer. It uses 'auto' scrolling when prefers-reduced-motion is set.
-->
<template>
  <div ref="homeEl" class="home" :class="{ 'home--started': started }">
    <section class="home-hero">
      <button type="button" class="theme-btn theme-btn--corner" :aria-label="themeLabel" :title="themeLabel" @click="toggleTheme">
        <svg v-if="!dark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
      </button>
      <button v-if="started" type="button" class="home-bar__new home-bar__new--corner" @click="newChat">New chat</button>
      <h1 class="home-hero__title">It's me, Jovylle</h1>
      <p class="home-hero__role">Full-stack web developer and software engineer in Cebu, Philippines</p>
      <p class="home-hero__sub">PHP, Laravel, Python, Ruby, Go, Rust and JavaScript for web apps and APIs. I also build AI agents and MCP servers. This page talks back, so try it.</p>
      <HomeIconLinks class="home-hero__icons" />
    </section>

    <section v-if="started" ref="threadEl" class="thread" aria-live="polite">
      <template v-for="m in messages" :key="m.id">
        <div v-if="m.role === 'user'" :id="'m' + m.id" class="msg-user"><span>{{ m.text }}</span></div>
        <div v-else class="msg-ai">
          <div v-if="m.state === 'pending'" class="typing" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3Z" /></svg><span>Thinking…</span></div>
          <details v-if="m.steps.length && m.ms" class="work" @toggle="updateJump">
            <summary>Worked for {{ secs(m.ms) }} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></summary>
            <ul>
              <li v-for="(s, i) in m.steps" :key="i"><code>&lt;{{ toolTag(s) }} /&gt;</code> <span>{{ toolNote(s) }}</span></li>
            </ul>
          </details>
          <ChatBlocks v-if="m.blocks.length" :blocks="m.blocks" />
          <button v-if="m.state === 'error'" type="button" class="chip" @click="retry(m)">Try again</button>
          <div v-if="m.chips.length && m.id === lastId" class="next">
            <span class="next__label">Suggested next</span>
            <div class="next__row"><button v-for="c in m.chips" :key="c" type="button" class="chip" :disabled="busy" @click="send(c)">{{ c }}</button></div>
          </div>
        </div>
      </template>
    </section>

    <button v-if="showJump" type="button" class="jump" aria-label="Jump to latest" @click="jumpToLatest">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14" /><path d="m19 12-7 7-7-7" /></svg>
    </button>

    <form class="composer" @submit.prevent="submit">
      <input v-model="q" class="composer__input" type="text" maxlength="300" :placeholder="started ? 'Message…' : 'Ask anything, or type /help'" aria-label="Ask this site anything" autocomplete="off" />
      <button class="composer__send" type="submit" :disabled="!q.trim() || busy">Ask</button>
    </form>

    <section v-if="!started" class="home-chips"><AskChips /></section>
    <p class="home-note">free daily questions · AI can be wrong</p>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, watch, onMounted, onBeforeUnmount } from 'vue'
import ChatBlocks from '~/components/home/ChatBlocks.vue'
import { useHomeChat } from '~/composables/useHomeChat'

const { messages, busy, started, send, reset } = useHomeChat()
const q = ref('')
const lastId = computed(() => messages.value[messages.value.length - 1]?.id)
const threadEl = ref(null)
const homeEl = ref(null)
// Steps are shown as tool tags, for example <site_data /> or <explain />. Real steps only (see composables/useHomeChat.js).
const TAGS = { 'Checked site data': 'site_data', '1 model call': 'model', 'AI unavailable': 'ai_unavailable', 'AI limit reached': 'ai_limit_reached' }
const NOTES = {
  site_data: "Looked the question up in this site's own data. Free, no AI model.",
  model: 'Asked the AI model. Counts toward the daily limit.',
  explain: 'Drew an explainer card (steps, comparison or flow).',
  show_projects: 'Picked project cards from the site catalog.',
  show_media: 'Picked demo images or videos from the site catalog.',
  ai_unavailable: 'The AI model could not be reached, so the closest site-data answer is shown.',
  ai_limit_reached: 'The daily AI limit is used up, so the closest site-data answer is shown.',
}
const toolNote = (s) => NOTES[toolTag(s)] || ''
const secs = (ms) => (ms >= 1000 ? Math.round(ms / 1000) : 1) + 's'
const toolTag = (s) => TAGS[s] || String(s).replace(/^Used /, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

// Theme: the layout owns the theme (toggleDarkMode). This page only asks for a toggle and mirrors the result for the icon.
const dark = ref(false)
const themeLabel = computed(() => (dark.value ? 'Switch to light theme' : 'Switch to dark theme'))
function onWidgetTheme(e) {
  dark.value = e?.detail?.theme === 'dark'
}
async function toggleTheme() {
  window.dispatchEvent(new CustomEvent('jovylle-home-toggle-theme'))
  await nextTick()
  dark.value = !!homeEl.value?.closest('.dark')
}

// Jump to latest. JUMP_CLEARANCE is the strip at the bottom of the viewport that the composer covers (plus room for the button).
const JUMP_CLEARANCE = 120
const showJump = ref(false)
function updateJump() {
  const thread = threadEl.value
  if (!started.value || !thread) {
    showJump.value = false
    return
  }
  // The thread box ends with reserved padding (see .thread). Take that off to get the bottom of the last reply.
  const reserved = parseFloat(getComputedStyle(thread).paddingBottom) || 0
  const replyBottom = thread.getBoundingClientRect().bottom - reserved
  showJump.value = replyBottom > window.innerHeight - JUMP_CLEARANCE
}
function jumpToLatest() {
  const replies = threadEl.value?.querySelectorAll('.msg-ai')
  const last = replies?.[replies.length - 1]
  if (!last) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const top = Math.max(0, window.scrollY + last.getBoundingClientRect().bottom - (window.innerHeight - JUMP_CLEARANCE))
  window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' })
}

watch(started, (on) => document.documentElement.classList.toggle('jv-thread', on), { immediate: false })
onMounted(() => {
  document.documentElement.classList.toggle('jv-thread', started.value)
  dark.value = !!homeEl.value?.closest('.dark')
  window.addEventListener('jovylle-widget-theme', onWidgetTheme)
  window.addEventListener('scroll', updateJump, { passive: true })
  window.addEventListener('resize', updateJump, { passive: true })
  updateJump()
})
onBeforeUnmount(() => {
  document.documentElement.classList.remove('jv-thread')
  window.removeEventListener('jovylle-widget-theme', onWidgetTheme)
  window.removeEventListener('scroll', updateJump)
  window.removeEventListener('resize', updateJump)
})
// Streaming and new messages grow the thread without scrolling, so re-check after each change.
watch(messages, updateJump, { deep: true, flush: 'post' })
watch(started, () => nextTick(updateJump))

function submit() {
  const text = q.value.trim()
  if (!text || busy.value) return
  q.value = ''
  send(text)
}
function newChat() {
  reset()
  window.scrollTo({ top: 0 })
}
function retry(m) {
  const i = messages.value.findIndex((x) => x.id === m.id)
  const text = m.retry
  if (i < 1 || !text) return
  messages.value.splice(i - 1, 2)
  send(text)
}

// A new question scrolls so the question sits near the top of the viewport and its answer fills the space below (the page
// reserves bottom padding for that). Later, longer answers do not move the view; the visitor scrolls.
watch(() => messages.value.length, async (n, old) => {
  if (!n || n <= old || n <= 2) return
  const last = messages.value[n - 1]
  const user = last.role === 'user' ? last : messages.value[n - 2]
  if (!user) return
  await nextTick()
  const el = document.getElementById('m' + user.id)
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: 'smooth' })
})
</script>

<style>
html.jv-thread .footer-section { display: none; }
/* The site's global `p` style adds 16px bottom padding and a 28px line height; the home thread resets both. */
.home p { padding: 0; line-height: 1.5; }
</style>
<style scoped>
.home {
  --jv-border: var(--jvd-border, #e9ecef); --jv-card: var(--jvd-card, #fff); --jv-bubble: var(--jvd-bubble, #fff); --jv-accent: var(--jvd-accent, #0d2438); --jv-on-accent: var(--jvd-on-accent, #fff); --jv-page: var(--jvd-page, #f6f7f8); --jv-hover: var(--jvd-hover, rgba(0, 0, 0, 0.05));
  position: relative; max-width: 1280px; margin: 0 auto; padding-bottom: 3rem;
}
/* Dark values live on the .dark ancestor (layouts/default.vue); `:global(.dark) .x` (a descendant after :global) is compiled to a bare `.dark` rule by the scoped-CSS pass and would restyle the whole layout root, so only use `:global(.dark) { --vars }` and read the variables. */
/* Same tokens as the rest of the site: dashed 3px --divider borders, white cards (dark: ternary-dark), 8px card radius, 4px button radius. */
:global(.dark) { --jvd-border: #404040; --jvd-card: #1e3851; --jvd-bubble: #1e3851; --jvd-accent: #7395ae; --jvd-on-accent: #0d2438; --jvd-page: #1e3851; --jvd-hover: rgba(255, 255, 255, 0.05); }

/* Theme toggle: outline icon button, same border and radius as .home-bar__new */
.theme-btn { width: 2.25rem; height: 2.25rem; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 3px dashed var(--jv-border); border-radius: 4px; background: transparent; color: inherit; cursor: pointer; }
.theme-btn:hover, .home-bar__new:hover, .chip:hover:not(:disabled) { background: var(--jv-hover); }
.theme-btn svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.theme-btn--corner { position: absolute; top: 1rem; right: max(1rem, calc(50% - 360px)); }
.theme-btn:focus-visible, .jump:focus-visible { outline: 2px solid var(--jv-accent); outline-offset: 2px; }

/* Idle: the hero, ask box, chips and note are one column centred in the space above the layout footer. The footer is
   7.25rem tall (pt-12 + pb-10 + one text-lg line), so the block ends where the footer starts. Only while there is no thread. */
.home:not(.home--started) { display: flex; flex-direction: column; justify-content: center; min-height: calc(100vh - 7.25rem); min-height: calc(100svh - 7.25rem); padding-bottom: 0; }
.home-hero { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.75rem; padding: 3.5rem 1.25rem 0.5rem; }
.home-hero__title { margin: 0; font-size: 2rem; font-weight: 600; text-transform: uppercase; }
@media (min-width: 640px) { .home-hero__title { font-size: 2.25rem; } }
.home-hero__role { margin: 0.5rem 0 0; font-size: 1.25rem; max-width: 460px; }
.home-hero__sub { margin: 0; font-size: 0.875rem; max-width: 400px; opacity: 0.7; letter-spacing: 0.02em; }
.home-hero__icons { margin-top: 1.25rem; }
.home-chips { margin-top: 1.5rem; }
.home--started .home-note { margin: 0 0 6rem; }
.home-note { text-align: center; font-size: 0.7rem; opacity: 0.5; margin: 3rem 0 0; letter-spacing: 0.04em; }

/* Composer: idle = pill under the hero; started = bar fixed to the bottom */
.composer { display: flex; gap: 0.5rem; width: min(40rem, calc(100% - 2rem)); margin: 1.25rem auto 0; padding: 0.4rem; border: 3px dashed var(--jv-border); border-radius: 8px; background: var(--jv-page); }
.composer:focus-within { border-color: var(--jv-accent); }
.composer__input { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; padding: 0.4rem 0.9rem; font-size: 1rem; color: inherit; letter-spacing: 0.01em; }
.composer__send { border: 0; border-radius: 4px; padding: 0.4rem 1.1rem; font-size: 0.85rem; background: var(--jv-accent); color: var(--jv-on-accent); cursor: pointer; }
.composer__send:disabled { opacity: 0.45; cursor: default; }
.home--started .composer {
  position: fixed; left: 0; right: 0; bottom: max(16px, env(safe-area-inset-bottom)); z-index: 20; margin: 0 auto;
  width: min(720px, calc(100% - 2rem)); height: 64px; padding: 0.5rem; border-radius: 8px; align-items: center;
  background: var(--jv-page); box-shadow: 0 0 0 16px var(--jv-page); /* the ring hides thread text in the gap around the bar */
}
.home--started .composer__input { font-size: 1rem; }

/* Jump to latest: 40px round, 16px above the 64px composer (composer bottom is max(16px, safe area)) */
.jump {
  position: fixed; left: 50%; margin-left: calc(min(360px, 50% - 1rem) - 40px); bottom: calc(max(16px, env(safe-area-inset-bottom)) + 64px + 16px); z-index: 20;
  width: 40px; height: 40px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  border: 3px dashed var(--jv-border); border-radius: 999px; background: var(--jv-page); color: inherit; cursor: pointer;
}
@media (min-width: 860px) { .jump { margin-left: calc(360px + 12px); } }
.jump svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

/* Compact bar */
.home-bar { display: flex; justify-content: space-between; align-items: center; height: 56px; width: min(720px, calc(100% - 2rem)); margin: 0 auto; border-bottom: 2px dashed var(--jv-border); }
@media (max-width: 560px) { .home-bar { height: 48px; } }
.home-bar__name { font-weight: 600; font-size: 0.95rem; letter-spacing: 0.02em; }
.home-bar__tools { display: flex; align-items: center; gap: 0.5rem; }
.home-bar__new--corner { position: absolute; top: 1rem; right: max(3.75rem, calc(50% - 360px + 2.75rem)); height: 36px; padding: 0 0.8rem; }
.home-bar__new { border: 3px dashed var(--jv-border); background: transparent; color: inherit; border-radius: 4px; padding: 0.25rem 0.8rem; font-size: 0.8rem; cursor: pointer; }

/* Thread */
.thread { width: min(720px, calc(100% - 2rem)); margin: 24px auto 0; border-top: 2px dashed var(--jv-border); padding: 24px 0 calc(64px + 16px + 48px); display: grid; gap: 24px; letter-spacing: 0; }
.msg-user { justify-self: end; max-width: 80%; background: var(--jv-card); border: 3px dashed var(--jv-border); border-radius: 8px; padding: 8px 16px; font-size: 1rem; line-height: 1.5; overflow-wrap: anywhere; }
.msg-ai { display: grid; gap: 16px; }
/* "Worked for Ns >" row: flat text with a chevron, no box. Opens to the list of tools that ran. */
.work summary { list-style: none; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; font-size: 0.85rem; opacity: 0.65; user-select: none; }
.work summary::-webkit-details-marker { display: none; }
.work summary:hover { opacity: 1; }
.work summary svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform 0.15s; }
.work[open] summary svg { transform: rotate(90deg); }
.work ul { list-style: none; margin: 8px 0 0; padding: 0 0 0 4px; display: grid; gap: 6px; font-size: 0.8rem; }
.work li span { opacity: 0.65; }
.work code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: transparent; border: 0; padding: 0; color: var(--jv-accent); }
@media (prefers-reduced-motion: reduce) { .work summary svg { transition: none; } }
.next { display: grid; gap: 6px; }
.next__label { font-size: 0.7rem; opacity: 0.55; }
.next__row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { height: 40px; padding: 0 14px; border: 3px dashed var(--jv-border); border-radius: 4px; background: transparent; color: inherit; font-size: 0.85rem; cursor: pointer; }
.chip:disabled { opacity: 0.5; cursor: default; }
/* Waiting for the reply: an outline sparkle (same stroke style as the other icons) that pulses and turns slowly, plus a label. */
.typing { display: flex; align-items: center; gap: 8px; padding: 6px 0; font-size: 0.85rem; opacity: 0.7; }
.typing svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; animation: jv-spark 1.6s infinite ease-in-out; }
@keyframes jv-spark { 0% { transform: rotate(0) scale(0.85); opacity: 0.5; } 50% { transform: rotate(45deg) scale(1.1); opacity: 1; } 100% { transform: rotate(90deg) scale(0.85); opacity: 0.5; } }
@media (prefers-reduced-motion: reduce) { .typing svg { animation: none; } }
</style>
