<!--
  /uses: what I use every day. The lists are data at the top of the script, so editing a line is a one-line change.
  Boxicons class names (bx-...) come from the icon font loaded in app.vue. Keep "updated" current when you change a list.
-->
<template>
  <div class="space-y-10 lg:space-y-32">
    <section class="mb-20 flex_center py-8">
      <div class="container mx-auto sm:flex_center flex flex-col space-y-5 sm:space-y-14">
        <div class="w-full max-w-xl px-2 sm:px-6 text-left">
          <h1 class="!my-0 text-3xl font-semibold">Uses</h1>
          <p class="mt-3 text-sm text-gray-600 dark:text-gray-400">What I use every day. Updated {{ updated }}.</p>
        </div>

        <div v-for="s in sections" :key="s.title" class="w-full max-w-xl px-2 sm:px-6 text-left">
          <h2 class="font-general-medium mb-8 mt-8 text-2xl">{{ s.title }}</h2>
          <ul class="font-general-regular space-y-3">
            <li v-for="item in s.items" :key="item.text" class="flex">
              <i :class="['bx', item.icon, 'mr-4 text-2xl text-gray-500 dark:text-m4']"></i>
              <span>
                {{ item.text }}
                <span v-if="item.links" class="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-base">
                  <a
                    v-for="l in item.links"
                    :key="l.url"
                    :href="l.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="whitespace-nowrap underline decoration-dashed underline-offset-4"
                  >{{ l.label }} <span aria-hidden="true" class="text-xs opacity-60">↗</span></a>
                </span>
              </span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
const updated = 'December 2026'

const sections = [
  {
    title: 'Tools I made for macOS',
    items: [
      {
        icon: 'bx-window-alt',
        text: 'MenubarWindows: window tabs in the menu bar\'s rarely used space. Notch-aware, or top left. A free macOS app.',
        links: [
          { label: 'Download', url: 'https://github.com/jovylle/menubar-windows/releases/latest' },
          { label: 'Source', url: 'https://github.com/jovylle/menubar-windows' },
          { label: 'Homebrew tap', url: 'https://github.com/jovylle/homebrew-tap' },
        ],
      },
      {
        icon: 'bx-bell',
        text: 'agent-ask-notify-tooling: macOS popups and banners that let an AI coding agent ask you a question outside its own window.',
        links: [{ label: 'Source', url: 'https://github.com/jovylle/agent-ask-notify-tooling' }],
      },
    ],
  },
  {
    title: 'AI agents and models',
    items: [
      { icon: 'bx-bot', text: 'An orchestrator (Claude Sonnet or Opus) that plans and reviews, with cheaper workers doing the bulk: Claude Haiku 5.5 for most jobs, DeepSeek V4.1 Flash through OpenCode Go for fast bulk edits, Gemini Flash for read-only research.' },
      { icon: 'bx-terminal', text: 'Kiro, Claude Code and OpenCode as the coding agents, with T3 Code to run and watch them side by side.' },
      { icon: 'bx-memory-card', text: 'Engram as shared memory, so every agent starts a task knowing what we decided last time.' },
      { icon: 'bx-window-alt', text: 'A browse tool that lets agents drive a real browser, so they check a page by looking at it instead of guessing.' },
      { icon: 'bx-search', text: 'Brave and Exa for web search, Context7 for current library docs.' },
    ],
  },
  {
    title: 'Editor and terminal',
    items: [
      { icon: 'bx-code-alt', text: 'Kiro and VS Code for most work. Zed when I want something light.' },
      { icon: 'bx-terminal', text: 'zsh with a starship prompt. Sufficient for me.' },
      { icon: 'bx-list-check', text: 'Notion and Airtable to-do lists. Amazingly helpful for a lazy-to-remember guy like me.' },
    ],
  },
  {
    title: 'Building and hosting',
    items: [
      { icon: 'bx-code-block', text: 'Nuxt 3, Tailwind and TypeScript for this site, plus Vue for most front ends.' },
      { icon: 'bx-cloud', text: 'Cloudflare Pages, Workers and KV to host things, deployed with wrangler.' },
      { icon: 'bx-server', text: 'A small always-on mini PC for experiments and background agents.' },
    ],
  },
  {
    title: 'Hardware',
    items: [
      { icon: 'bx-laptop', text: 'MacBook Pro 14" 2021 M1 Pro for hustle and bustle' },
      { icon: 'bx-laptop', text: 'Ryzen 5 3600, 16GB RAM, 500GB SSD for gaming and streaming' },
      { icon: 'bx-laptop', text: 'A4Tech FBX51C, a convenient wireless keyboard' },
      { icon: 'bx-mouse-alt', text: 'UGREEN Mouse4000, a wireless mouse' },
      { icon: 'bx-headphone', text: 'A4Tech HU-10, a plain and classic headset' },
      { icon: 'bx-baguette', text: 'LOTTE Xylitol sugar-free chewing gum, to manage anxiety' },
    ],
  },
]

useHead({
  title: 'Uses | Jovylle Bermudez',
  meta: [{ name: 'description', content: 'The AI agents, models, editors and gear I use every day.' }],
})
</script>
