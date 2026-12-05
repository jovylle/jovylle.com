<!--
  Web AI interface for the site. Posts to /api/ask, which answers from site data only (no model call).
  Replies are blocks: plain text, or project cards that can play a video demo and link to the live app.
  Video types come from public/data/project-demos.json: 'mp4' plays inline, 'youtube' loads the
  youtube-nocookie player only after the visitor presses play.
  Used on the home page and /agents.
-->
<template>
  <section class="ask-panel mx-auto w-full max-w-2xl text-left" aria-label="Ask about my work">
    <div ref="thread" class="ask-thread space-y-4" aria-live="polite">
      <div v-if="!messages.length" class="text-sm text-gray-600 dark:text-gray-400">
        Ask about my work. I answer from my own site data and can play project demos. No AI model runs here.
      </div>

      <div v-for="(m, i) in messages" :key="i">
        <div v-if="m.role === 'user'" class="flex justify-end">
          <p class="bubble bubble--user">{{ m.text }}</p>
        </div>
        <div v-else class="space-y-3">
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
              <img v-else-if="b.thumbnail" :src="b.thumbnail" :alt="b.title" loading="lazy" class="w-full rounded max-h-40 object-cover" />

              <h4 class="font-semibold mt-2">{{ b.title }}</h4>
              <p class="text-sm text-gray-700 dark:text-gray-300 mt-1">{{ b.description }}</p>
              <p v-if="b.tech.length" class="text-xs text-gray-500 mt-1">{{ b.tech.join(' · ') }}</p>
              <div class="flex flex-wrap gap-2 mt-3">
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
      <p v-if="asking" class="text-sm text-gray-500">Looking through my site…</p>
    </div>

    <div class="flex flex-wrap gap-2 mt-4">
      <button v-for="c in chips" :key="c" type="button" class="chip" :disabled="asking" @click="send(c)">{{ c }}</button>
    </div>

    <form class="mt-3 flex gap-2" @submit.prevent="send(input)">
      <input
        v-model="input"
        maxlength="300"
        placeholder="Ask about my projects, skills or agents"
        class="flex-1 px-3 py-2 rounded border border-gray-400 bg-transparent text-base"
        aria-label="Question"
      />
      <button type="submit" :disabled="asking" class="px-4 py-2 rounded border-2 border-dashed border-gray-500">Ask</button>
    </form>
  </section>
</template>

<script setup>
const chips = ['Show me a sample project', 'What do you build with AI agents?', 'Which technologies do you use?', 'How can I contact you?']

const messages = ref([])
const input = ref('')
const asking = ref(false)
const playing = reactive({})
const thread = ref(null)
let nextId = 0

const hasCards = (m) => m.blocks.some((b) => b.type === 'project')

async function send(text) {
  const q = String(text || '').trim()
  if (!q || asking.value) return
  input.value = ''
  asking.value = true
  messages.value.push({ role: 'user', text: q })
  try {
    const r = await $fetch('/api/ask', { method: 'POST', body: { question: q } })
    messages.value.push({ role: 'bot', id: `m${nextId++}`, blocks: r.blocks?.length ? r.blocks : [{ type: 'text', text: r.answer }], sources: r.sources })
  } catch (e) {
    messages.value.push({ role: 'bot', id: `m${nextId++}`, blocks: [{ type: 'text', text: e?.statusMessage || 'Could not get an answer. Try again in a moment.' }], sources: [] })
  } finally {
    asking.value = false
    await nextTick()
    thread.value?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
}
</script>

<style scoped>
.bubble {
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  border: 1px solid var(--divider);
  font-size: 1rem;
  line-height: 1.5;
}
.bubble--user {
  background: rgba(156, 163, 175, 0.18);
  max-width: 85%;
}
.card {
  padding: 1rem;
  border: 3px dashed var(--divider);
  border-radius: 0.5rem;
}
.media { position: relative; }
.badge {
  font-size: 0.7rem;
  color: #92400e;
  background: #fef3c7;
  border-radius: 0.25rem;
  padding: 0.15rem 0.4rem;
  margin-top: 0.35rem;
  display: inline-block;
}
.play-btn {
  width: 100%;
  height: 100%;
  background: #111827;
  color: #fff;
  border-radius: 0.25rem;
}
.chip {
  font-size: 0.8rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  border: 1px solid #9ca3af;
}
.chip:hover:not(:disabled) { background: rgba(156, 163, 175, 0.2); }
.link-btn {
  font-size: 0.8rem;
  padding: 0.3rem 0.7rem;
  border: 2px dashed #9ca3af;
  border-radius: 0.375rem;
}
</style>
