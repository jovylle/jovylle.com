<template>
  <section class="mx-auto p-6 max-w-4xl">
    <h2 class="text-3xl font-bold text-center">Agents</h2>
    <p class="text-center text-gray-600 dark:text-gray-400 mt-2">
      I build with coding agents every day. This is the work they and I shipped recently, read straight from git.
    </p>

    <div v-if="!data" class="text-center text-gray-500 mt-8">Activity is not available right now.</div>
    <template v-else>
      <div class="grid grid-cols-3 gap-4 mt-8 text-center">
        <div class="stat">
          <div class="stat__num">{{ data.totals.commits }}</div>
          <div class="stat__label">commits since {{ data.since }}</div>
        </div>
        <div class="stat">
          <div class="stat__num">{{ data.totals.repos }}</div>
          <div class="stat__label">repositories</div>
        </div>
        <div class="stat">
          <div class="stat__num">{{ data.privateSummary.repos }}</div>
          <div class="stat__label">private, counted not named</div>
        </div>
      </div>

      <div class="mt-8" aria-label="Commits per day">
        <div class="flex items-end gap-[3px] h-24">
          <div
            v-for="d in data.daily"
            :key="d.date"
            class="flex-1 bg-gray-400 dark:bg-gray-500 rounded-sm min-h-[2px]"
            :style="{ height: Math.max(4, (d.commits / maxDaily) * 100) + '%' }"
            :title="`${d.date}: ${d.commits} commits`"
          ></div>
        </div>
        <p class="text-xs text-gray-500 mt-1 text-center">Commits per day, last 90 days. Updated {{ updated }}.</p>
      </div>

      <div class="mt-6" aria-label="Commits per month">
        <div class="flex items-end gap-[3px] h-20">
          <div
            v-for="m in data.monthly"
            :key="m.month"
            class="flex-1 bg-gray-400 dark:bg-gray-500 rounded-sm min-h-[2px]"
            :style="{ height: Math.max(4, (m.commits / maxMonthly) * 100) + '%' }"
            :title="`${m.month}: ${m.commits} commits`"
          ></div>
        </div>
        <p class="text-xs text-gray-500 mt-1 text-center">Commits per month, all time.</p>
      </div>

      <h3 class="text-xl font-semibold mt-10 mb-3">Public repositories</h3>
      <ul class="list-none space-y-4">
        <li
          v-for="repo in data.publicRepos"
          :key="repo.name"
          class="bg-white dark:bg-ternary-dark rounded-lg p-5 border-[3px] border-dashed border-[color:var(--divider)] dark:border-[color:var(--divider-dark)]"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <a :href="repo.url" target="_blank" rel="noopener" class="font-semibold text-lg underline decoration-dashed underline-offset-4">{{ repo.name }}</a>
            <span class="text-sm text-gray-600 dark:text-gray-400">{{ repo.commits }} commits, last {{ repo.lastCommit }}</span>
          </div>
          <p v-if="repo.description" class="text-sm text-gray-700 dark:text-gray-300 mt-1">{{ repo.description }}</p>
          <ul class="list-none mt-3 space-y-1 text-sm">
            <li v-for="c in repo.recent" :key="c.date + c.subject">
              <span class="text-gray-500">{{ c.date.slice(0, 10) }}</span> {{ c.subject }}
            </li>
          </ul>
        </li>
      </ul>
    </template>

    <h3 class="text-xl font-semibold mt-10 mb-3">Ask my site</h3>
    <p class="text-sm text-gray-700 dark:text-gray-300">
      Use the widget icon at the top right. Answers come from the data on this site, with project demos and links. No AI model is called.
    </p>
    <button type="button" class="mt-3 px-4 py-2 rounded border-2 border-dashed border-gray-500" @click="openChat">Open the chat</button>

    <h3 class="text-xl font-semibold mt-10 mb-3">Point your agent at this site</h3>
    <p class="text-sm text-gray-700 dark:text-gray-300">
      This site has a read-only MCP server and plain-text indexes. Add it to Claude Code, Kiro or any MCP client:
    </p>
    <pre class="mt-3 p-4 rounded bg-gray-900 text-gray-100 text-sm overflow-x-auto"><code>claude mcp add --transport http jovylle https://jovylle.com/mcp</code></pre>
    <p class="text-sm mt-3">
      Tools: get_profile, list_projects, get_project, list_posts, search, ask, get_agent_activity, list_pages. Text versions:
      <a href="/llms.txt" class="underline">llms.txt</a>,
      <a href="/llms-full.txt" class="underline">llms-full.txt</a>,
      <a href="/data/agent-activity.json" class="underline">agent-activity.json</a>.
    </p>
  </section>
</template>

<script setup>
import activity from '~/public/data/agent-activity.json'

// Bundled at build time, so the page needs no runtime fetch. Refresh with `node scripts/agent-activity.mjs`.
const data = activity

const openChat = () => window.JovylleInlineWidget?.open()

const maxDaily = Math.max(1, ...(data.daily || []).map((d) => d.commits))
const maxMonthly = Math.max(1, ...(data.monthly || []).map((m) => m.commits))
const updated = data.generatedAt.slice(0, 10)

useHead({
  title: 'Agents | Jovylle Bermudez',
  meta: [
    {
      name: 'description',
      content: 'Recent work shipped with coding agents, plus a read-only MCP server and llms.txt so other agents can query this site.',
    },
  ],
})
</script>

<style scoped>
.stat {
  padding: 1rem;
  border: 3px dashed var(--divider);
  border-radius: 0.5rem;
}
.stat__num {
  font-size: 1.875rem;
  font-weight: 700;
}
.stat__label {
  font-size: 0.75rem;
  color: #6b7280;
}
</style>
