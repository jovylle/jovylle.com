<!--
  One media item (video, YouTube or image) in the home thread. It shows a small preview with a play (or enlarge) button.
  Clicking it opens a modal on top of the page with a large player: native video controls with autoplay, a YouTube iframe
  (youtube-nocookie, loaded only when opened) or the full image. Close with the X button, the Escape key or a click on the
  dark backdrop. The page behind does not scroll while the modal is open. The modal is teleported to <body>, so card
  overflow and the fixed composer cannot clip it. Sources are checked by the caller (ChatBlocks.vue): http(s) or site-relative
  URLs only, and YouTube ids that match [\w-]{6,20}.
-->
<template>
  <button type="button" class="thumb" :aria-label="label" @click="open = true">
    <video v-if="item.kind === 'video'" :src="item.poster ? item.src : item.src + '#t=0.5'" :poster="item.poster || undefined" preload="metadata" muted playsinline tabindex="-1" />
    <img v-else-if="item.kind === 'image'" :src="item.src" :alt="item.caption || ''" />
    <span v-else class="thumb__yt">YouTube</span>
    <span class="thumb__icon" aria-hidden="true">
      <svg v-if="item.kind !== 'image'" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
      <svg v-else viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
    </span>
  </button>

  <Teleport to="body">
    <div v-if="open" class="mm" role="dialog" aria-modal="true" :aria-label="label" @click.self="open = false">
      <div class="mm__box">
        <button ref="closeBtn" type="button" class="mm__close" aria-label="Close" @click="open = false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <video v-if="item.kind === 'video'" class="mm__media mm__video" :src="item.src" :poster="item.poster || undefined" controls autoplay playsinline />
        <iframe v-else-if="item.kind === 'youtube'" class="mm__media mm__yt" :src="'https://www.youtube-nocookie.com/embed/' + item.src + '?autoplay=1'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Project demo" />
        <img v-else class="mm__media" :src="item.src" :alt="item.caption || ''" />
        <p v-if="item.caption" class="mm__cap">{{ item.caption }}</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'

const props = defineProps({ item: { type: Object, required: true } })
const open = ref(false)
const closeBtn = ref(null)
const label = computed(() => (props.item.kind === 'image' ? 'Enlarge image' : 'Play video') + (props.item.caption ? ': ' + props.item.caption : ''))

function onKey(e) {
  if (e.key === 'Escape') open.value = false
}
watch(open, async (on) => {
  document.documentElement.style.overflow = on ? 'hidden' : ''
  if (on) {
    window.addEventListener('keydown', onKey)
    await nextTick()
    closeBtn.value?.focus()
  } else {
    window.removeEventListener('keydown', onKey)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.documentElement.style.overflow = ''
})
</script>

<style scoped>
.thumb { position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; padding: 0; border: 0; border-radius: 8px; overflow: hidden; background: #000; cursor: pointer; color: #fff; }
.thumb video, .thumb img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; pointer-events: none; }
.thumb__yt { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; font-size: 0.85rem; letter-spacing: 0.04em; }
.thumb__icon { position: absolute; right: 8px; bottom: 8px; width: 32px; height: 32px; border-radius: 999px; background: rgba(0, 0, 0, 0.65); display: flex; align-items: center; justify-content: center; transition: transform 0.15s; }
.thumb:hover .thumb__icon { transform: scale(1.1); }
.thumb__icon svg { width: 16px; height: 16px; fill: currentColor; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.thumb:focus-visible { outline: 2px solid #7395ae; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .thumb__icon { transition: none; } }

.mm { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.82); }
.mm__box { position: relative; width: min(1000px, 100%); max-height: 100%; display: grid; gap: 10px; }
.mm__media { width: 100%; max-height: calc(100vh - 120px); border-radius: 8px; background: #000; display: block; object-fit: contain; }
.mm__yt { aspect-ratio: 16 / 9; border: 0; }
.mm__video { min-height: min(56vw, 560px); }
.mm__cap { margin: 0; color: #e5e7eb; font-size: 0.9rem; text-align: center; }
.mm__close { position: absolute; top: -44px; right: 0; width: 36px; height: 36px; padding: 0; display: flex; align-items: center; justify-content: center; border: 3px dashed #e9ecef; border-radius: 4px; background: transparent; color: #fff; cursor: pointer; }
.mm__close svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.mm__close:hover { background: rgba(255, 255, 255, 0.1); }
.mm__close:focus-visible { outline: 2px solid #7395ae; outline-offset: 2px; }
</style>
