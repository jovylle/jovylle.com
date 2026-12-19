<!--
  /agents: the crew of AI agents I work with (who plans, writes, reviews and researches), not a commit feed.
  Content comes from public/data/agents-roster.json, bundled at build time. Edit that file to change the page.
  The same roster feeds the MCP tool list_agents, /llms-full.txt and the chat. Commit activity is no longer published.
  The MCP section has a button that opens the MCP Test Bench with this site's /mcp URL prefilled (see testerUrl in the script),
  plus plain links to the official MCP Inspector and to mcptest.io (no prefill: the visitor pastes the URL shown above).
-->
<template>
  <section class="mx-auto p-6 max-w-5xl">
    <h2 class="text-3xl font-bold text-center">Agents</h2>
    <p class="text-center text-gray-600 dark:text-gray-400 mt-2 max-w-xl mx-auto">{{ roster.intro }}</p>

    <ul class="agent-grid list-none mt-9">
      <li v-for="a in agents" :key="a.name" class="agent-card">
        <div class="agent-role">{{ a.role }}</div>
        <div class="font-semibold mt-1">{{ a.name }}</div>
        <div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{{ a.model }}</div>
        <p class="text-sm text-gray-700 dark:text-gray-300 mt-2">{{ a.does }}</p>
      </li>
    </ul>

    <h3 class="text-lg font-semibold mt-12 mb-3 !my-0 pt-12">Try the chat</h3>
    <p class="text-sm text-gray-700 dark:text-gray-300">
      The icon at the top right opens it. Ask it how it works, or ask for something cool.
    </p>
    <button type="button" class="mt-3 px-4 py-2 rounded border border-gray-400 text-sm" @click="openChat">Open the chat</button>

    <h3 class="text-lg font-semibold mt-12 mb-3 !my-0 pt-12">Point your agent at this site</h3>
    <p class="text-sm text-gray-700 dark:text-gray-300">
      This site has a read-only MCP server and plain-text indexes. Add this URL to any MCP client that supports HTTP servers. No sign-in needed:
    </p>
    <pre class="mt-3 p-4 rounded bg-gray-900 text-gray-100 text-sm overflow-x-auto"><code>https://jovylle.com/mcp</code></pre>
    <div class="mt-3 flex flex-wrap items-center gap-3">
      <a :href="testerUrl" target="_blank" rel="noopener">
        <UiButton variant="outline-dashed">Try this in the MCP Test Bench ↗</UiButton>
      </a>
      <a
        href="https://modelcontextprotocol.io/docs/tools/inspector"
        target="_blank"
        rel="noopener"
        class="text-sm text-gray-800 dark:text-gray-200 underline decoration-dashed decoration-1 underline-offset-4"
      >
        or use the official MCP Inspector
      </a>
      <a
        href="https://mcptest.io"
        target="_blank"
        rel="noopener"
        class="text-sm text-gray-800 dark:text-gray-200 underline decoration-dashed decoration-1 underline-offset-4"
      >
        or mcptest.io (paste the URL above)
      </a>
    </div>
    <p class="text-xs text-gray-500 dark:text-gray-400 mt-2">
      The Test Bench opens with this URL filled in. Press Connect to list the tools and try them. It runs in your browser with no backend.
    </p>
    <p class="text-sm mt-3">
      Tools: get_profile, list_projects, get_project, list_posts, search, list_agents, ask, list_pages. Text versions:
      <a href="/llms.txt" class="underline">llms.txt</a>,
      <a href="/llms-full.txt" class="underline">llms-full.txt</a>.
    </p>
  </section>
</template>

<script setup>
import roster from '~/public/data/agents-roster.json'

// One flat grid. The group title from the JSON becomes a small role label on each card.
const agents = roster.groups.flatMap((g) => g.agents.map((a) => ({ ...a, role: g.title })))

// open() runs on the next tick: the widget's document click handler closes the panel for any click outside it, so opening
// synchronously made this button do nothing (same reason JovylleInlineWidget.ask() defers it).
const openChat = () => setTimeout(() => window.JovylleInlineWidget?.open(), 0)

// The MCP Test Bench (github.com/jovylle/mcp-test-bench, hosted at mcp-test.uft1.com) fills in the server URL from ?url= and never
// connects on its own. This site's /mcp sends CORS headers (allow-origin *), so the Test Bench can call it from the browser.
const testerUrl = 'https://mcp-test.uft1.com/?url=' + encodeURIComponent('https://jovylle.com/mcp')

useHead({
  title: 'Agents | Jovylle Bermudez',
  meta: [
    {
      name: 'description',
      content: 'The AI agents I work with to plan, write, review and research, plus a read-only MCP server so your agent can read this site.',
    },
  ],
})
</script>

<style scoped>
.agent-grid { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.75rem; }
.agent-grid > li { flex: 0 0 100%; }
@media (min-width: 640px) { .agent-grid > li { flex-basis: calc((100% - 0.75rem) / 2); } }
@media (min-width: 1024px) { .agent-grid > li { flex-basis: calc((100% - 1.5rem) / 3); } }
.agent-card {
  position: relative;
  height: 100%;
  padding: 1.1rem 1.1rem 1.2rem;
  border: 3px dashed var(--jv-line);
  border-radius: 8px;
  transition: transform 0.3s var(--jv-ease), border-color 0.2s, box-shadow 0.3s var(--jv-ease);
}
.agent-card:hover { transform: translateY(-4px); border-color: var(--jv-teal); box-shadow: 7px 7px 0 -3px color-mix(in srgb, var(--jv-teal) 28%, transparent); }
.agent-role { color: var(--jv-teal) !important; font-family: var(--jv-mono); font-weight: 600; letter-spacing: 0.14em !important; }
.agent-role { font-size: 0.7rem; letter-spacing: 0.04em; text-transform: uppercase; color: #6b7280; }
.dark .agent-role { color: #9fb1c2; }
@media (prefers-reduced-motion: reduce) { .agent-card { transition: none; } }
</style>
