// Read-only tools over the public site data. One definition, two users:
// - server/routes/mcp.ts exposes them to MCP clients (all tools, including `ask`).
// - server/api/chatbot.js gives the model the same tools (all except `ask`: the model is already the
//   fallback for questions `ask` could not answer).
// Every tool carries MCP annotations (readOnlyHint) and every parameter a description, which the MCP Test Bench checks for.
// Rules: every tool must stay read-only and public. Never add a tool that writes, sends or spends.
import { answerQuestion } from './answer'
import { getRoster, getHighlights, getPosts, getProfile, getTimeline, PAGES, SITE_BASE } from './agentSite'

export const MAX_QUERY = 200

// Every tool only reads public data, so MCP clients are told so (readOnlyHint) and need not ask for confirmation on each call.
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const

const TOOL_DEFS = [
  { name: 'get_profile', description: 'Who Jovylle is: title, location, summary, skills, education.', inputSchema: { type: 'object', properties: {} } },
  { name: 'list_projects', description: 'List project highlights (title, tag, year, short description).', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'get_project',
    description: 'Get one project highlight in full by title (case-insensitive substring match).',
    inputSchema: { type: 'object', properties: { title: { type: 'string', description: 'Project title or part of it, case-insensitive. Use list_projects to see the titles.' } }, required: ['title'] },
  },
  { name: 'list_posts', description: 'List published blog posts with excerpt and URL.', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'search',
    description: 'Keyword search across profile, work timeline, projects and posts.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Keyword or short phrase to look for.' } }, required: ['query'] },
  },
  {
    name: 'list_agents',
    description: 'The AI agents Jovylle works with (orchestrator, coders, reviewers, researchers) and what each one does.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ask',
    description: 'Ask a plain-English question about Jovylle. Answers come from site data only, with source links. No model is called.',
    inputSchema: { type: 'object', properties: { question: { type: 'string', description: 'A plain-English question about Jovylle, for example: what does he build?' } }, required: ['question'] },
  },
  { name: 'list_pages', description: 'List the pages of jovylle.com.', inputSchema: { type: 'object', properties: {} } },
]

export const TOOLS = TOOL_DEFS.map((t) => ({ ...t, annotations: READ_ONLY }))

const text = (value: unknown) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] })

export async function callTool(name: string, args: Record<string, any>) {
  switch (name) {
    case 'get_profile':
      return text(await getProfile())
    case 'list_projects': {
      const items = await getHighlights()
      return text(items.map((h) => ({ title: h.title, tag: h.tag, year: h.year, description: h.description })))
    }
    case 'get_project': {
      const q = String(args.title || '').slice(0, MAX_QUERY).toLowerCase()
      const hit = (await getHighlights()).find((h) => String(h.title).toLowerCase().includes(q))
      return hit ? text(hit) : { ...text(`No project matches "${q}". Use list_projects.`), isError: true }
    }
    case 'list_posts':
      return text(await getPosts())
    case 'search': {
      const q = String(args.query || '').slice(0, MAX_QUERY).toLowerCase().trim()
      if (!q) return { ...text('query is required'), isError: true }
      const [highlights, posts] = await Promise.all([getHighlights(), getPosts()])
      const has = (v: unknown) => JSON.stringify(v).toLowerCase().includes(q)
      const [profile, timeline] = await Promise.all([getProfile(), getTimeline()])
      return text({
        profile: has(profile) ? profile.summary : [],
        timeline: timeline.filter(has),
        projects: highlights.filter(has).map((h) => ({ title: h.title, tag: h.tag, description: h.description })),
        posts: posts.filter(has),
      })
    }
    case 'list_agents': {
      const { _readme, ...roster } = getRoster() as Record<string, unknown> // _readme is a note for whoever edits the JSON
      return text(roster)
    }
    case 'ask': {
      const r = await answerQuestion(String(args.question || ''))
      return { ...text(`${r.answer}\n\nSources: ${r.sources.map((x) => x.url).filter(Boolean).join(', ') || 'none'}`), isError: !r.matched }
    }
    case 'list_pages':
      return text(PAGES.map((p) => ({ ...p, url: `${SITE_BASE}${p.path}` })))
    default:
      return null
  }
}
