<!--
  Home page: one scrollable chat page. Idle (empty thread): hero, icon row, ask box and chips. After the first message the
  hero shrinks to a thin bar, the conversation grows below it as normal document scroll (no overlay, no scroll lock) and the
  ask box becomes a composer fixed to the bottom of the viewport (position: fixed, not sticky: the layout root has
  overflow-hidden, which would stop sticky from working). The thread has bottom padding so the last reply is never hidden.
  State and sending live in composables/useHomeChat.js. Replies are typed blocks drawn by components/home/ChatBlocks.vue.
  This is a different component from the floating widget (public/widget/embed-inline.js), which the layout hides on "/"
  and shows on every other page. The two do not share a conversation.
  Every icon button, chip and the ask box send a message; slash commands (/projects, /agents, /solutions, /contact, /help)
  are answered from site data with no model call. Without JavaScript the icon buttons are normal links to the real pages.
  Colours come from --jv-* variables on .home (light, and dark under an ancestor .dark set by layouts/default.vue).
  Layout numbers (column 720, composer 64, gaps 16/24) are in docs/home-thread-design.md.
-->
<template>
  <div class="home" :class="{ 'home--started': started }">
    <header v-if="started" class="home-bar">
      <span class="home-bar__name">Jovylle Bermudez</span>
      <button type="button" class="home-bar__new" @click="newChat">New chat</button>
    </header>

    <section v-else class="home-hero">
      <h1 class="home-hero__title">It's me, Jovylle</h1>
      <p class="home-hero__role">I build AI agents that do real work</p>
      <p class="home-hero__sub">LLM agents, MCP servers, and the plumbing that keeps them running. This page talks back, so try it.</p>
      <HomeIconLinks class="home-hero__icons" />
    </section>

    <section v-if="started" ref="threadEl" class="thread" aria-live="polite">
      <template v-for="m in messages" :key="m.id">
        <div v-if="m.role === 'user'" :id="'m' + m.id" class="msg-user"><span>{{ m.text }}</span></div>
        <div v-else class="msg-ai">
          <div v-if="m.state === 'pending'" class="typing" aria-label="Thinking"><i /><i /><i /></div>
          <details v-if="m.steps.length && m.state !== 'pending'" class="steps">
            <summary>{{ m.steps.join(' · ') }}</summary>
            <ul><li v-for="(s, i) in m.steps" :key="i">{{ s }}</li></ul>
          </details>
          <ChatBlocks v-if="m.blocks.length" :blocks="m.blocks" />
          <p v-if="m.source" class="src">{{ srcLabel[m.source] }}</p>
          <button v-if="m.state === 'error'" type="button" class="chip" @click="retry(m)">Try again</button>
          <div v-if="m.chips.length && m.id === lastId" class="next">
            <span class="next__label">Suggested next</span>
            <div class="next__row"><button v-for="c in m.chips" :key="c" type="button" class="chip" :disabled="busy" @click="send(c)">{{ c }}</button></div>
          </div>
        </div>
      </template>
    </section>

    <form class="composer" @submit.prevent="submit">
      <input v-model="q" class="composer__input" type="text" maxlength="300" :placeholder="started ? 'Message…' : 'Ask anything, or type /help'" aria-label="Ask this site anything" autocomplete="off" />
      <button class="composer__send" type="submit" :disabled="!q.trim() || busy">Ask</button>
    </form>

    <section v-if="!started" class="home-chips"><AskChips /></section>
    <p v-if="!started" class="home-note">free daily questions · AI can be wrong</p>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, watch } from 'vue'
import ChatBlocks from '~/components/home/ChatBlocks.vue'
import { useHomeChat } from '~/composables/useHomeChat'

const { messages, busy, started, send, reset } = useHomeChat()
const q = ref('')
const lastId = computed(() => messages.value[messages.value.length - 1]?.id)
const threadEl = ref(null)
const srcLabel = { site: 'From site data', ai: 'AI answer', 'site-fallback': 'From site data (AI unavailable)' }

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
  if (!n || n <= old) return
  const last = messages.value[n - 1]
  const user = last.role === 'user' ? last : messages.value[n - 2]
  if (!user) return
  await nextTick()
  const el = document.getElementById('m' + user.id)
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: 'smooth' })
})
</script>

<style scoped>
.home {
  --jv-border: #d6dbe1; --jv-card: rgba(13, 36, 56, 0.04); --jv-bubble: #e8edf2; --jv-accent: #0d2438;
  max-width: 1280px; margin: 0 auto; padding-bottom: 3rem;
}
:global(.dark) .home { --jv-border: #2c4258; --jv-card: rgba(255, 255, 255, 0.05); --jv-bubble: #1d3247; --jv-accent: #7395ae; }

/* Idle */
.home-hero { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.75rem; padding: 3.5rem 1.25rem 0.5rem; }
.home-hero__title { margin: 0; font-size: 2rem; font-weight: 600; text-transform: uppercase; }
@media (min-width: 640px) { .home-hero__title { font-size: 2.25rem; } }
.home-hero__role { margin: 0.5rem 0 0; font-size: 1.25rem; max-width: 460px; }
.home-hero__sub { margin: 0; font-size: 0.875rem; max-width: 400px; opacity: 0.7; letter-spacing: 0.02em; }
.home-hero__icons { margin-top: 1.25rem; }
.home-chips { margin-top: 1.5rem; }
.home-note { text-align: center; font-size: 0.7rem; opacity: 0.5; margin: 3rem 0 0; letter-spacing: 0.04em; }

/* Composer: idle = pill under the hero; started = bar fixed to the bottom */
.composer { display: flex; gap: 0.5rem; width: min(40rem, calc(100% - 2rem)); margin: 1.25rem auto 0; padding: 0.4rem; border: 1px solid var(--jv-border); border-radius: 999px; background: transparent; }
.composer:focus-within { border-color: var(--jv-accent); }
.composer__input { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; padding: 0.4rem 0.9rem; font-size: 1rem; color: inherit; letter-spacing: 0.01em; }
.composer__send { border: 0; border-radius: 999px; padding: 0.4rem 1.1rem; font-size: 0.85rem; background: var(--jv-accent); color: #fff; cursor: pointer; }
:global(.dark) .composer__send { color: #0d2438; }
.composer__send:disabled { opacity: 0.45; cursor: default; }
.home--started .composer {
  position: fixed; left: 0; right: 0; bottom: max(16px, env(safe-area-inset-bottom)); z-index: 20; margin: 0 auto;
  width: min(720px, calc(100% - 2rem)); height: 64px; padding: 0.5rem; border-radius: 16px; align-items: center;
  background: var(--jv-bubble); backdrop-filter: blur(6px);
}
.home--started .composer__input { font-size: 1rem; }

/* Compact bar */
.home-bar { display: flex; justify-content: space-between; align-items: center; height: 56px; width: min(720px, calc(100% - 2rem)); margin: 0 auto; border-bottom: 1px solid var(--jv-border); }
@media (max-width: 560px) { .home-bar { height: 48px; } }
.home-bar__name { font-weight: 600; font-size: 0.95rem; letter-spacing: 0.02em; }
.home-bar__new { border: 1px solid var(--jv-border); background: transparent; color: inherit; border-radius: 999px; padding: 0.25rem 0.8rem; font-size: 0.8rem; cursor: pointer; }

/* Thread */
.thread { width: min(720px, calc(100% - 2rem)); margin: 0 auto; padding: 24px 0 calc(64px + 16px + 48px + 60vh); display: grid; gap: 24px; letter-spacing: 0; }
.msg-user { justify-self: end; max-width: 80%; background: var(--jv-bubble); border-radius: 18px; padding: 10px 16px; font-size: 1rem; line-height: 1.5; overflow-wrap: anywhere; }
.msg-ai { display: grid; gap: 16px; }
.steps { border: 1px solid var(--jv-border); border-radius: 10px; font-size: 0.8rem; opacity: 0.85; }
.steps summary { min-height: 44px; display: flex; align-items: center; padding: 0 12px; cursor: pointer; }
.steps ul { margin: 0; padding: 0 12px 12px 30px; }
.src { margin: 0; font-size: 0.7rem; opacity: 0.5; }
.next { display: grid; gap: 6px; }
.next__label { font-size: 0.7rem; opacity: 0.55; }
.next__row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { height: 36px; padding: 0 14px; border: 1px solid var(--jv-border); border-radius: 999px; background: transparent; color: inherit; font-size: 0.85rem; cursor: pointer; }
.chip:disabled { opacity: 0.5; cursor: default; }
.typing { display: flex; gap: 5px; padding: 6px 0; }
.typing i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: 0.35; animation: jv-dot 1.1s infinite ease-in-out; }
.typing i:nth-child(2) { animation-delay: 0.15s; }
.typing i:nth-child(3) { animation-delay: 0.3s; }
@keyframes jv-dot { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 0.9; } }
@media (prefers-reduced-motion: reduce) { .typing i { animation: none; } }
</style>
