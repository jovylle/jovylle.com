<!--
  Prompt chips on the home page: a tidy, centered, wrapping row. No random placement, tilt or animation.
  Clicking one opens the site's floating widget (public/widget/embed-inline.js) on its chat tab and sends the
  question via window.JovylleInlineWidget.ask. That script loads after mount, so a click waits up to 4 seconds
  for it. The chips sit in normal flow right under the nav buttons, so they never overlap other content and
  stay above the fold on a laptop.
-->
<template>
  <div class="ask" aria-label="Questions you can ask">
    <p class="ask-label">Ask about my work</p>
    <div class="ask-row">
      <button v-for="c in prompts" :key="c" type="button" class="ask-chip" @click="ask(c)">{{ c }}</button>
    </div>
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
</script>

<style scoped>
.ask { max-width: 40rem; margin: 0 auto; padding: 0 1rem; text-align: center; }
.ask-label { font-size: 0.8rem; opacity: 0.6; margin: 0 0 0.75rem; letter-spacing: 0.02em; }
.ask-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
.ask-chip {
  font-size: 0.85rem; line-height: 1.2; padding: 0.45rem 0.9rem; border-radius: 999px;
  border: 1px solid #d1d5db; background: transparent; color: inherit; cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.ask-chip:hover { background: #eef0f3; border-color: #9ca3af; }
.ask-chip:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
.dark .ask-chip { border-color: #4b5563; }
.dark .ask-chip:hover { background: #1f2937; border-color: #6b7280; }
</style>
