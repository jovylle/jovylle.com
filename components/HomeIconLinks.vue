<!--
  Home page navigation as icons. The site header is hidden on the home page, so this row is the way to the rest of the
  site. One solid icon (contact) and five outlined icons, each with a small caption so the icon alone is never the only
  clue. Icons are inline SVG (Feather style, 24x24 stroke icons), so there is no icon font or network request.
  To add a link, add an entry to `links`. `external: true` opens a new tab.
  Internal links also carry a `prompt` (a slash command answered from site data, no model call). Clicking one sends the
  prompt to the home thread (composables/useHomeChat.js) instead of navigating. Without JavaScript the click is a normal link,
  so the page still works.
-->
<template>
  <nav class="icons" aria-label="Explore">
    <component
      :is="l.external ? 'a' : NuxtLink"
      v-for="l in links"
      :key="l.label"
      v-bind="l.external ? { href: l.to, target: '_blank', rel: 'noopener noreferrer' } : { to: l.to }"
      class="icon-link"
      :class="{ solid: l.solid }"
      @click.capture="onClick($event, l)"
    >
      <span class="icon-circle" data-magnetic>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-html="l.svg" />
      </span>
      <span class="icon-label">{{ l.label }}<span v-if="l.external" aria-hidden="true" class="ext"> ↗</span></span>
    </component>
  </nav>
</template>

<script setup>
import { resolveComponent } from 'vue'
import { useHomeChat } from '~/composables/useHomeChat'
const NuxtLink = resolveComponent('NuxtLink')
const { send } = useHomeChat()

function onClick(e, l) {
  if (l.external || !l.prompt) return
  e.preventDefault()
  send(l.prompt)
}

const links = [
  {
    label: 'Get in touch',
    to: '/contact/',
    prompt: '/contact',
    solid: true,
    svg: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  },
  {
    label: 'AI & Solutions',
    to: '/highlights/',
    prompt: '/solutions',
    svg: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  },
  {
    label: 'Projects',
    to: '/personal-projects/',
    prompt: '/projects',
    svg: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  },
  {
    label: 'Agents',
    to: '/agents/',
    prompt: '/agents',
    svg: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>',
  },
  {
    label: 'Blog & Hub',
    to: 'https://hub.jovylle.com',
    external: true,
    svg: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  },
  {
    label: 'GitHub',
    to: 'https://github.com/jovylle',
    external: true,
    svg: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
  },
]
</script>

<style scoped>
.icons { display: flex; flex-wrap: wrap; justify-content: center; gap: 1rem 0.75rem; width: min(42rem, calc(100vw - 3rem)); }
.icon-link { display: flex; flex-direction: column; align-items: center; gap: 0.4rem; width: 5.5rem; text-decoration: none; color: inherit; }
.icon-circle {
  display: inline-flex; align-items: center; justify-content: center; width: 3rem; height: 3rem; border-radius: 999px;
  border: 1px solid #cbd2da; background: transparent; transition: background-color .15s ease, border-color .15s ease, transform .15s ease;
}
.icon-circle { position: relative; will-change: transform; }
/* A dashed ring around the circle spins on hover */
.icon-circle::before { content: ""; position: absolute; inset: -6px; border-radius: 50%; border: 2px dashed #379683; opacity: 0; transform: scale(0.85); transition: opacity 0.25s, transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1); }
.icon-link:hover .icon-circle::before, .icon-link:focus-visible .icon-circle::before { opacity: 1; transform: scale(1); animation: jv-spin 9s linear infinite; }
@keyframes jv-spin { to { transform: rotate(360deg); } }
.icon-link:hover .icon-circle { background: #eef0f3; border-color: #379683; color: #379683; }
.icon-link:hover .icon-label { opacity: 1; }
.icon-link:focus-visible { outline: none; }
.icon-link:focus-visible .icon-circle { outline: none; }
.solid .icon-circle { background: #0d2438; border-color: #0d2438; color: #fff; }
.solid:hover .icon-circle { background: #16344d; border-color: #16344d; color: #fff; }
.icon-label { font-size: 0.75rem; line-height: 1.2; text-align: center; white-space: nowrap; opacity: .8; letter-spacing: .01em; }
.ext { opacity: .6; }
.dark .icon-circle { border-color: #3c5a76; }
.dark .icon-link:hover .icon-circle { background: #1e3851; border-color: #379683; color: #fff; }
.dark .solid .icon-circle { background: #7395ae; border-color: #7395ae; color: #0d2438; }
.dark .solid:hover .icon-circle { background: #86a5bd; border-color: #86a5bd; }
@media (prefers-reduced-motion: reduce) { .icon-circle, .icon-circle::before { transition: none; animation: none !important; } }
</style>
