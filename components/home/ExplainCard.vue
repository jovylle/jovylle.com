<!--
  Visual explainer. Renders an `explain` block: { type: 'explain', template: 'steps' | 'comparison' | 'flow', title, items }.
  items: [{ icon?, title, text?, points? }]. The data is JSON only, never HTML, so a model or the server cannot inject
  markup. Colours come from the item position (fixed palette below), not from the data. Icons are a fixed outline set
  (Feather/Lucide style, drawn inline, no dependency); an unknown icon name falls back to the item number.
  Caps: 8 items, short strings. Unknown templates render as a plain list.
  The widget (public/widget/embed-inline.js) ignores `explain` blocks and shows the text block that comes before it.
-->
<template>
  <figure class="ex" :class="'ex--' + tpl">
    <figcaption v-if="title" class="ex__title">{{ title }}</figcaption>

    <ol v-if="tpl === 'steps'" class="ex__steps">
      <li v-for="(it, i) in list" :key="i">
        <span class="ex__dot" :style="{ background: color(i) }">
          <svg v-if="paths[it.icon]" viewBox="0 0 24 24" aria-hidden="true" v-html="paths[it.icon]" />
          <template v-else>{{ i + 1 }}</template>
        </span>
        <span class="ex__body"><b>{{ it.title }}</b><span v-if="it.text">{{ it.text }}</span></span>
      </li>
    </ol>

    <div v-else-if="tpl === 'comparison'" class="ex__cols">
      <div v-for="(it, i) in list.slice(0, 3)" :key="i" class="ex__col" :style="{ '--c': color(i) }">
        <b>{{ it.title }}</b>
        <span v-if="it.text">{{ it.text }}</span>
        <ul v-if="it.points.length"><li v-for="(p, j) in it.points" :key="j">{{ p }}</li></ul>
      </div>
    </div>

    <div v-else-if="tpl === 'flow'" class="ex__flow">
      <template v-for="(it, i) in list" :key="i">
        <div class="ex__node" :style="{ '--c': color(i) }">
          <span class="ex__dot" :style="{ background: color(i) }">
            <svg v-if="paths[it.icon]" viewBox="0 0 24 24" aria-hidden="true" v-html="paths[it.icon]" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          <b>{{ it.title }}</b>
          <span v-if="it.text">{{ it.text }}</span>
        </div>
        <span v-if="i < list.length - 1" class="ex__arrow" aria-hidden="true">→</span>
      </template>
    </div>

    <ul v-else class="ex__plain"><li v-for="(it, i) in list" :key="i"><b>{{ it.title }}</b> {{ it.text }}</li></ul>
  </figure>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({ block: { type: Object, required: true } })

const PALETTE = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444']
const color = (i) => PALETTE[i % PALETTE.length]
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')

// Outline icons, 24x24, stroke only. Inner SVG markup is fixed here, never taken from data.
const paths = {
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
}

const tpl = computed(() => (['steps', 'comparison', 'flow'].includes(props.block.template) ? props.block.template : 'plain'))
const title = computed(() => str(props.block.title, 80))
const list = computed(() =>
  (Array.isArray(props.block.items) ? props.block.items : []).slice(0, 8).map((it) => ({
    icon: str(it?.icon, 20),
    title: str(it?.title, 60),
    text: str(it?.text, 160),
    points: (Array.isArray(it?.points) ? it.points : []).slice(0, 5).map((p) => str(p, 80)).filter(Boolean),
  })),
)
</script>

<style scoped>
.ex { margin: 0; padding: 14px 16px; border: 1px solid var(--jv-border); border-radius: 12px; background: var(--jv-card); font-size: 0.9rem; letter-spacing: 0; }
.ex__title { font-weight: 600; margin-bottom: 10px; font-size: 0.85rem; opacity: 0.8; }
.ex__steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.ex__steps li { display: flex; gap: 10px; align-items: flex-start; }
.ex__dot { width: 26px; height: 26px; border-radius: 50%; color: #fff; font-size: 0.75rem; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; flex: none; }
.ex__dot svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ex__body { display: grid; gap: 1px; line-height: 1.45; }
.ex__body span { opacity: 0.75; font-size: 0.85rem; }
.ex__cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.ex__col { border-radius: 10px; padding: 10px 12px; display: grid; gap: 4px; align-content: start; background: color-mix(in srgb, var(--c) 14%, transparent); border: 1px solid color-mix(in srgb, var(--c) 35%, transparent); line-height: 1.4; }
.ex__col span { opacity: 0.8; font-size: 0.85rem; }
.ex__col ul { margin: 2px 0 0; padding-left: 1.1em; font-size: 0.85rem; }
.ex__flow { display: flex; flex-wrap: wrap; align-items: stretch; gap: 8px; }
.ex__node { flex: 1 1 110px; display: grid; gap: 4px; justify-items: start; padding: 10px; border-radius: 10px; background: color-mix(in srgb, var(--c) 12%, transparent); border: 1px solid color-mix(in srgb, var(--c) 30%, transparent); line-height: 1.35; }
.ex__node span:not(.ex__dot) { opacity: 0.75; font-size: 0.8rem; }
.ex__arrow { align-self: center; opacity: 0.5; }
.ex__plain { margin: 0; padding-left: 1.1em; }
</style>
