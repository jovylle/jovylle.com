<!--
  Floating, expandable web AI interface (bottom-right on every page that uses the default layout).
  Posts to /api/ask through useAsk(), which answers from site data only (no model call).
  Replies are blocks: plain text, or project cards that play a video demo and link to the live app.
  Video types come from public/data/project-demos.json: 'mp4' plays inline, 'youtube' loads the
  youtube-nocookie player only after the visitor presses play.
  The home page prompt chips (AskChips.vue) call ask(), which opens this widget.
-->
<template>
  <div class="ask-root">
    <Transition name="ask-pop">
      <section v-if="open" class="ask-panel" role="dialog" aria-label="Ask about my work">
        <header class="ask-head">
          <div>
            <strong>Ask about my work</strong>
            <span class="ask-sub">Answers from my site data. No AI model runs here.</span>
          </div>
          <button type="button" class="ask-x" aria-label="Close chat" @click="open = false">×</button>
        </header>

        <div ref="thread" class="ask-thread" aria-live="polite">
          <p v-if="!messages.length" class="ask-hint">Pick a question below, or type your own. I can show project demos and give you the links.</p>

          <div v-for="(m, i) in messages" :key="i" class="ask-msg">
            <div v-if="m.role === 'user'" class="flex justify-end">
              <p class="bubble bubble--user">{{ m.text }}</p>
            </div>
            <div v-else class="space-y-2">
              <template v-for="(b, j) in m.blocks" :key="j">
                <p v-if="b.type === 'text'" class="bubble whitespace-pre-line">{{ b.text }}</p>

                <article v-else-if="b.type === 'project'" class="card">
                  <div v-if="b.demo?.video" class="media">
                    <video
                      v-if="b.demo.video.type === 'mp4'"
                      :src="b.demo.video.src"
                      :poster="b.demo.video.poster || b.thumbnail"
                      controls
                      playsinline
                      preload="metadata"
                      class="w-full rounded"
                    ></video>
                    <div v-else-if="b.demo.video.type === 'youtube'" class="aspect-video">
                      <iframe
                        v-if="playing[m.id + b.slug]"
                        :src="`https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.demo.video.src)}?autoplay=1`"
                        class="w-full h-full rounded"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowfullscreen
                        title="Project demo"
                      ></iframe>
                      <button v-else type="button" class="play-btn" @click="playing[m.id + b.slug] = true">Play demo</button>
                    </div>
                    <p v-if="b.demo.placeholder" class="badge">Placeholder clip{{ b.demo.caption ? ': ' + b.demo.caption : '' }}</p>
                  </div>
                  <img
                    v-else-if="b.thumbnail && !broken[b.slug]"
                    :src="b.thumbnail"
                    :alt="b.title"
                    loading="lazy"
                    class="w-full rounded max-h-32 object-cover"
                    @error="broken[b.slug] = true"
                  />
                  <h4 class="font-semibold mt-2 text-base">{{ b.title }}</h4>
                  <p class="text-sm opacity-80 mt-1">{{ b.description }}</p>
                  <p v-if="b.tech.length" class="text-xs opacity-60 mt-1">{{ b.tech.join(' · ') }}</p>
                  <div class="flex flex-wrap gap-2 mt-2">
                    <a v-for="l in b.links" :key="l.url" :href="l.url" target="_blank" rel="noopener" class="link-btn">{{ l.label }} ↗</a>
                  </div>
                </article>
              </template>
              <ul v-if="m.sources?.length && !hasCards(m)" class="list-none text-xs space-y-1 pl-1">
                <li v-for="s in m.sources" :key="s.title">
                  <a v-if="s.url" :href="s.url" class="underline">{{ s.title }}</a>
                  <span v-else>{{ s.title }}</span>
                </li>
              </ul>
            </div>
          </div>
          <p v-if="asking" class="text-sm opacity-60">Looking through my site…</p>
        </div>

        <div class="ask-foot">
          <div class="ask-chips mb-2">
            <button v-for="c in chips" :key="c" type="button" class="chip" :disabled="asking" @click="ask(c)">{{ c }}</button>
          </div>
          <form class="flex gap-2" @submit.prevent="submit">
            <input v-model="input" maxlength="300" placeholder="Ask about projects, skills, agents" class="ask-input" aria-label="Question" />
            <button type="submit" :disabled="asking" class="ask-send">Ask</button>
          </form>
        </div>
      </section>
    </Transition>

    <button v-if="!open" type="button" class="ask-launcher" aria-label="Ask about my work" @click="open = true">
      <span aria-hidden="true">💬</span>
      <span class="ask-launcher__label">Ask me</span>
    </button>
  </div>
</template>

<script setup>
const chips = ['Show me a sample project', 'What do you build with AI agents?', 'Which technologies do you use?', 'How can I contact you?']
const { open, messages, asking, ask } = useAsk()
const input = ref('')
const playing = reactive({})
const broken = reactive({})
const thread = ref(null)

const hasCards = (m) => m.blocks.some((b) => b.type === 'project')

function submit() {
  const q = input.value
  input.value = ''
  ask(q)
}

// Keep the newest message in view.
watch(
  () => [messages.value.length, asking.value, open.value],
  async () => {
    await nextTick()
    const el = thread.value
    if (el) el.scrollTop = el.scrollHeight
  },
)

onMounted(() => {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') open.value = false
  })
})
</script>

<style scoped>
.ask-root { position: fixed; right: 1rem; bottom: 1rem; z-index: 60; font-size: 1rem; }
.ask-launcher {
  display: flex; align-items: center; gap: 0.5rem;
  padding: 0.7rem 1rem; border-radius: 999px;
  background: #111827; color: #fff; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25);
}
.ask-launcher:hover { background: #1f2937; }
.ask-launcher__label { font-size: 0.9rem; }
.ask-panel {
  width: min(400px, calc(100vw - 2rem)); height: min(620px, calc(100vh - 2rem));
  display: flex; flex-direction: column;
  background: #f8f9fb; color: #111827; border: 1px solid #d1d5db; border-radius: 1rem;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.28); overflow: hidden;
}
.dark .ask-panel { background: #1f2937; color: #f3f4f6; border-color: #374151; }
.ask-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; padding: 0.8rem 1rem; border-bottom: 1px solid #d1d5db; }
.ask-sub { display: block; font-size: 0.7rem; opacity: 0.65; }
.ask-x { font-size: 1.5rem; line-height: 1; padding: 0 0.4rem; }
.ask-thread { flex: 1; overflow-y: auto; padding: 0.8rem 1rem; display: flex; flex-direction: column; gap: 0.75rem; }
.ask-hint { font-size: 0.85rem; opacity: 0.7; }
.ask-foot { padding: 0.7rem 1rem; border-top: 1px solid #d1d5db; }
.ask-input { flex: 1; min-width: 0; padding: 0.5rem 0.7rem; border: 1px solid #9ca3af; border-radius: 0.5rem; background: transparent; font-size: 0.95rem; }
.ask-send { padding: 0.5rem 0.9rem; border: 2px dashed #6b7280; border-radius: 0.5rem; }
.bubble { padding: 0.6rem 0.8rem; border-radius: 0.75rem; border: 1px solid #d1d5db; font-size: 0.9rem; line-height: 1.45; }
.bubble--user { background: rgba(156, 163, 175, 0.2); max-width: 88%; }
.card { padding: 0.7rem; border: 2px dashed #9ca3af; border-radius: 0.5rem; }
.badge { font-size: 0.65rem; color: #92400e; background: #fef3c7; border-radius: 0.25rem; padding: 0.15rem 0.4rem; margin-top: 0.3rem; display: inline-block; }
.play-btn { width: 100%; height: 100%; background: #111827; color: #fff; border-radius: 0.25rem; }
.ask-chips { display: flex; gap: 0.5rem; overflow-x: auto; padding-bottom: 0.25rem; }
.chip { flex: none; font-size: 0.75rem; padding: 0.25rem 0.6rem; border-radius: 999px; border: 1px solid #9ca3af; }
.chip:hover:not(:disabled) { background: rgba(156, 163, 175, 0.2); }
.link-btn { font-size: 0.75rem; padding: 0.25rem 0.6rem; border: 2px dashed #9ca3af; border-radius: 0.375rem; }
.ask-pop-enter-active, .ask-pop-leave-active { transition: opacity 0.18s ease, transform 0.18s ease; transform-origin: bottom right; }
.ask-pop-enter-from, .ask-pop-leave-to { opacity: 0; transform: scale(0.92) translateY(8px); }
@media (max-width: 480px) {
  .ask-root { right: 0.5rem; bottom: 0.5rem; }
  .ask-panel { width: calc(100vw - 1rem); height: calc(100vh - 1rem); }
}
</style>
