<!--
  Prompt chips scattered at random spots on the home page. Clicking one opens the site's floating widget
  (public/widget/embed-inline.js) on its chat tab and sends the question via window.JovylleInlineWidget.ask.
  That script loads after mount, so a click waits up to 4 seconds for it. Positions are chosen on the client after mount (random cell
  order, jitter and tilt), so server HTML and first client render match. On narrow screens the chips
  wrap in a normal row instead of scattering.
-->
<template>
  <div class="scatter" :class="{ 'scatter--ready': ready }" aria-label="Questions you can ask">
    <button
      v-for="(c, i) in prompts"
      :key="c"
      type="button"
      class="scatter-chip"
      :style="styles[i]"
      @click="ask(c)"
    >
      {{ c }}
    </button>
  </div>
</template>

<script setup>
const prompts = [
  'Show me a sample project',
  'What do you build with AI agents?',
  'Which technologies do you use?',
  'Do you have any demos I can watch?',
  'How can I contact you?',
  'What is your work experience?',
]
async function ask(question) {
  for (let i = 0; i < 20 && !window.JovylleInlineWidget; i++) await new Promise((r) => setTimeout(r, 200))
  window.JovylleInlineWidget?.ask(question)
}
const ready = ref(false)
const styles = ref(prompts.map(() => ({})))

onMounted(() => {
  // 2 columns x 3 rows of cells; shuffle which chip lands in which cell, then jitter a little inside it.
  // Jitter is kept small so two long chips in neighbouring cells do not overlap.
  const cells = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5)
  styles.value = prompts.map((_, i) => {
    const col = cells[i] % 2
    const row = Math.floor(cells[i] / 2)
    const left = (col ? 74 : 26) + (Math.random() - 0.5) * 8
    const top = 17 + row * 33 + (Math.random() - 0.5) * 10
    return {
      left: `${left}%`,
      top: `${top}%`,
      '--tilt': `${(Math.random() - 0.5) * 6}deg`,
      '--delay': `${(Math.random() * 2.5).toFixed(2)}s`,
    }
  })
  ready.value = true
})
</script>

<style scoped>
.scatter { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; padding: 0 1rem; }
.scatter-chip {
  font-size: 0.8rem; padding: 0.4rem 0.9rem; border-radius: 999px;
  border: 1px solid #9ca3af; background: rgba(248, 249, 251, 0.85); color: inherit;
}
.dark .scatter-chip { background: rgba(31, 41, 55, 0.85); }
.scatter-chip:hover { background: #e5e7eb; }
.dark .scatter-chip:hover { background: #374151; }
@media (min-width: 768px) {
  .scatter--ready { position: relative; display: block; height: 10rem; max-width: 56rem; margin: 0 auto; padding: 0; }
  .scatter--ready .scatter-chip {
    position: absolute; transform: translate(-50%, -50%) rotate(var(--tilt));
    animation: drift 6s ease-in-out var(--delay) infinite alternate; white-space: nowrap;
  }
}
@keyframes drift {
  from { translate: 0 -4px; }
  to { translate: 0 5px; }
}
@media (prefers-reduced-motion: reduce) {
  .scatter-chip { animation: none !important; }
}
</style>
