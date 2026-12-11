<!--
  Renders the list of blocks of one assistant reply in the home thread. Block types (server/utils/answer.ts, type Block):
  text, project, media, links, explain. Unknown types render nothing, so the server can add a type before this file knows it.
  Text goes through a tiny markdown subset (bold, italic, inline code, links, line breaks) after HTML is escaped. Links accept
  only http(s) and site-relative URLs. Media sources are checked the same way; YouTube loads only after the visitor presses Play.
  Images load eagerly and the card media box has a fixed 16:10 ratio, so a card never shows an empty column while its image loads.
  Block data is JSON only and is never rendered as HTML except through renderMd below.
-->
<template>
  <div class="blocks">
    <template v-for="(b, i) in blocks" :key="i">
      <div v-if="b.type === 'text'" class="blk-text" v-html="renderMd(b.text)" />

      <article v-else-if="b.type === 'project'" class="blk-card">
        <div v-if="firstMedia(b.media)" class="blk-card__media"><MediaItem :item="firstMedia(b.media)" /></div>
        <div class="blk-card__body">
          <h4>{{ b.title }}</h4>
          <p v-if="b.description">{{ b.description }}</p>
          <p v-if="b.tech?.length" class="blk-tech">{{ b.tech.join(' · ') }}</p>
          <p class="blk-links"><template v-for="l in safeLinks(b.links)" :key="l.url"><a :href="l.url" target="_blank" rel="noopener">{{ l.label }} ↗</a></template></p>
        </div>
      </article>

      <div v-else-if="b.type === 'media'" class="blk-media"><MediaItem v-for="(m, j) in usableMedia(b.items)" :key="j" :item="m" /></div>

      <p v-else-if="b.type === 'links'" class="blk-links"><template v-for="l in safeLinks(b.links)" :key="l.url"><a :href="l.url" target="_blank" rel="noopener">{{ l.label }} ↗</a></template></p>

      <ExplainCard v-else-if="b.type === 'explain'" :block="b" />
    </template>
  </div>
</template>

<script setup>
import { h, defineComponent, ref } from 'vue'
import ExplainCard from './ExplainCard.vue'

defineProps({ blocks: { type: Array, default: () => [] } })

const safeUrl = (u) => /^https?:\/\//i.test(String(u)) || String(u).startsWith('/')
const safeLinks = (links) => (Array.isArray(links) ? links.filter((l) => l && safeUrl(l.url)).map((l) => ({ label: l.label || 'Open', url: l.url })) : [])
const usableMedia = (items) => (Array.isArray(items) ? items : []).filter((m) => m && !m.placeholder && (m.kind === 'youtube' ? /^[\w-]{6,20}$/.test(m.src) : safeUrl(m.src))).slice(0, 4)
const firstMedia = (items) => usableMedia(items)[0]

function renderMd(text) {
  let s = String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/(^|[\s(])\*([^*\n]+?)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>')
  s = s.replace(/`([^`\n]+?)`/g, '<code>$1</code>')
  s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  return s.replace(/\n/g, '<br>')
}

// One media item: video (native controls), YouTube (click to load) or image.
const MediaItem = defineComponent({
  props: { item: { type: Object, required: true } },
  setup(props) {
    const playing = ref(false)
    return () => {
      const it = props.item
      if (it.kind === 'video') return h('video', { src: it.poster ? it.src : it.src + '#t=0.5', poster: it.poster && safeUrl(it.poster) ? it.poster : undefined, controls: true, preload: 'metadata', playsinline: true, class: 'blk-media__el' })
      if (it.kind === 'youtube') {
        return playing.value
          ? h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + it.src + '?autoplay=1', allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: true, title: 'Project demo', class: 'blk-media__el blk-media__yt' })
          : h('button', { type: 'button', class: 'blk-play', onClick: () => (playing.value = true) }, '▶ Play demo')
      }
      return h('img', { src: it.src, alt: it.caption || '', class: 'blk-media__el' })
    }
  },
})
</script>

<style scoped>
.blocks { display: grid; gap: 16px; }
.blk-text { font-size: 1rem; line-height: 1.65; letter-spacing: 0; overflow-wrap: anywhere; }
.blk-text :deep(a), .blk-links a { text-decoration: underline; text-underline-offset: 3px; }
.blk-text :deep(code) { font-size: 0.9em; padding: 1px 5px; border-radius: 4px; background: var(--jv-card); border: 1px solid var(--jv-border); }
.blk-card { display: grid; grid-template-columns: 1fr; gap: 14px; padding: 20px; border: 3px dashed var(--jv-border); border-radius: 8px; background: var(--jv-card); letter-spacing: 0; }
@media (min-width: 560px) { .blk-card:has(.blk-card__media) { grid-template-columns: 140px 1fr; align-items: start; } }
.blk-card h4 { margin: 0 0 4px; font-size: 1rem; }
.blk-card p { margin: 0 0 6px; font-size: 0.9rem; line-height: 1.5; opacity: 0.85; }
.blk-tech { font-size: 0.8rem !important; opacity: 0.6 !important; }
.blk-links { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 0; font-size: 0.85rem; letter-spacing: 0; }
.blk-media { display: grid; gap: 10px; }
.blk-card__media { aspect-ratio: 16 / 10; border-radius: 8px; background: var(--jv-border); overflow: hidden; }
.blk-card__media :deep(.blk-media__el) { height: 100%; object-fit: cover; object-position: top; }
.blk-card__media :deep(.blk-media__el) , .blk-media :deep(.blk-media__el) { width: 100%; border-radius: 8px; display: block; background: #000; }
.blk-media :deep(.blk-media__yt) { aspect-ratio: 16 / 9; border: 0; }
.blk-card__media :deep(.blk-media__yt) { aspect-ratio: 16 / 9; border: 0; }
.blk-card__media :deep(.blk-play), .blk-media :deep(.blk-play) { width: 100%; padding: 22px 10px; border-radius: 8px; border: 3px dashed var(--jv-border); background: transparent; color: inherit; cursor: pointer; font-size: 0.85rem; }
</style>
