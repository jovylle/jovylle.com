<!--
  Prompt chips on the home page: three questions in an even two-column grid (an odd last chip centers on its own row) (one column on phones). The copy invites
  visitors to test the chat, not to browse a showcase. Contact is left out on purpose: the "Get in touch" button covers it.
  Every question here must keep matching an answer in server/utils/answer.ts or public/data/faq.json; check after editing.
  No random placement, tilt or animation.
  Clicking one sends the question to the home thread (composables/useHomeChat.js). The chips sit in normal flow right under the nav buttons, so they never overlap other content and
  stay above the fold on a laptop.
-->
<template>
  <div class="ask" aria-label="Questions you can ask">
    <p class="ask-label">Go on, try it. Ask this site anything.</p>
    <div class="ask-row">
      <button v-for="c in prompts" :key="c" type="button" class="ask-chip" @click="ask(c)">{{ c }}</button>
    </div>
  </div>
</template>

<script setup>
import { useHomeChat } from '~/composables/useHomeChat'
const prompts = [
  'Show me something cool',
  'How does this chat work?',
  'Can an AI agent use this site?',
]
const { send } = useHomeChat()
const ask = (question) => send(question)
</script>

<style scoped>
.ask { max-width: 42rem; margin: 0 auto; padding: 0 1rem; text-align: center; }
.ask-label { font-size: 0.8rem; opacity: 0.6; margin: 0 0 0.75rem; letter-spacing: 0.02em; }
.ask-row { display: grid; grid-template-columns: 1fr; gap: 0.5rem; }
@media (min-width: 560px) {
  .ask-row { grid-template-columns: 1fr 1fr; }
  .ask-chip:last-child:nth-child(odd) { grid-column: 1 / -1; justify-self: center; min-width: calc(50% - 0.25rem); }
}
.ask-chip {
  font-size: 0.85rem; line-height: 1.2; padding: 0.55rem 0.9rem; letter-spacing: 0.01em; border-radius: 4px;
  border: 3px dashed #e9ecef; background: transparent; color: inherit; cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.ask-chip { transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.2s, box-shadow 0.2s, background-color 0.15s; }
.ask-chip:hover { background: rgba(0, 0, 0, 0.03); border-style: solid; border-color: #379683; transform: translateY(-2px); box-shadow: 4px 4px 0 -1px rgba(55, 150, 131, 0.25); }
.ask-chip:focus-visible { outline: 2px dashed #379683; outline-offset: 3px; }
.dark .ask-chip { border-color: #404040; }
.dark .ask-chip:hover { background: rgba(255, 255, 255, 0.05); }
</style>
