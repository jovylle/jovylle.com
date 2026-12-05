// /llms.txt: short, agent-oriented index of the site (llmstxt.org format). Public, static text.
import { defineEventHandler, setHeader } from 'h3'
import { PAGES, SITE_BASE, getProfile } from '../utils/agentSite'

export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  setHeader(event, 'Access-Control-Allow-Origin', '*')

  const p = getProfile()
  return [
    `# ${p.name}`,
    '',
    `> ${p.title}, ${p.location}. ${p.summary?.[0] || ''}`,
    '',
    'Agents can read this site as text or query it over MCP. Everything listed here is public and read-only.',
    '',
    '## For agents',
    `- [Full profile, projects and agent activity as one document](${SITE_BASE}/llms-full.txt)`,
    `- [MCP server (Streamable HTTP, POST JSON-RPC)](${SITE_BASE}/mcp): tools get_profile, list_projects, get_project, list_posts, search, ask, get_agent_activity`,
    `- [Resume as JSON](${SITE_BASE}/data/resume.json)`,
    `- [Agent activity as JSON](${SITE_BASE}/data/agent-activity.json)`,
    `- [Sitemap](${SITE_BASE}/sitemap.xml)`,
    '',
    '## Pages',
    ...PAGES.map((pg) => `- [${pg.title}](${SITE_BASE}${pg.path}): ${pg.about}`),
    '',
    '## Elsewhere',
    '- [Blog and hub](https://hub.jovylle.com): engineering posts',
    '- [GitHub](https://github.com/jovylle)',
    '',
  ].join('\n')
})
