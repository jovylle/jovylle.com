// /mcp: read-only Model Context Protocol server over stateless Streamable HTTP (POST, JSON-RPC 2.0).
// Gotchas:
// - No sessions, no SSE, no auth. Every tool returns public data from server/utils/agentSite.ts only.
// - Hand-rolled on purpose (no SDK dependency). Supports initialize, ping, tools/list, tools/call.
// - Adding a tool: it must stay read-only and public. Do not add tools that send, write or spend.
// - CORS is open because the data is public. Responses are small; query length is capped.
import { defineEventHandler, getMethod, readBody, setHeader, setResponseStatus } from 'h3'
import { answerQuestion } from '../utils/answer'
import { getActivity, getHighlights, getPosts, getProfile, getTimeline, PAGES, SITE_BASE } from '../utils/agentSite'

const PROTOCOL_VERSION = '2025-03-26'
const MAX_QUERY = 200

const TOOLS = [
  { name: 'get_profile', description: 'Who Jovylle is: title, location, summary, skills, education.', inputSchema: { type: 'object', properties: {} } },
  { name: 'list_projects', description: 'List project highlights (title, tag, year, short description).', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'get_project',
    description: 'Get one project highlight in full by title (case-insensitive substring match).',
    inputSchema: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] },
  },
  { name: 'list_posts', description: 'List published blog posts with excerpt and URL.', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'search',
    description: 'Keyword search across profile, work timeline, projects and posts.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  {
    name: 'get_agent_activity',
    description: 'Recent commit activity across the repos Jovylle builds with coding agents. Public repos show subjects; private repos are counted only.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ask',
    description: 'Ask a plain-English question about Jovylle. Answers come from site data only, with source links. No model is called.',
    inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] },
  },
  { name: 'list_pages', description: 'List the pages of jovylle.com.', inputSchema: { type: 'object', properties: {} } },
]

const text = (value: unknown) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] })

async function callTool(name: string, args: Record<string, any>) {
  switch (name) {
    case 'get_profile':
      return text(getProfile())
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
      return text({
        profile: has(getProfile()) ? getProfile().summary : [],
        timeline: getTimeline().filter(has),
        projects: highlights.filter(has).map((h) => ({ title: h.title, tag: h.tag, description: h.description })),
        posts: posts.filter(has),
      })
    }
    case 'get_agent_activity':
      return text(getActivity())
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

async function handle(msg: any) {
  const id = msg?.id
  const isNotification = id === undefined || id === null
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result })
  const fail = (code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } })

  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(-32600, 'Invalid request')
  if (isNotification) return null // notifications get no response

  switch (msg.method) {
    case 'initialize':
      return ok({
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: 'jovylle-com', version: '1.0.0' },
        instructions: 'Read-only access to the public portfolio of Jovylle Bermudez. Start with get_profile or list_projects.',
      })
    case 'ping':
      return ok({})
    case 'tools/list':
      return ok({ tools: TOOLS })
    case 'tools/call': {
      const result = await callTool(String(msg.params?.name), msg.params?.arguments || {})
      return result ? ok(result) : fail(-32602, `Unknown tool: ${msg.params?.name}`)
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`)
  }
}

export default defineEventHandler(async (event) => {
  setHeader(event, 'Access-Control-Allow-Origin', '*')
  setHeader(event, 'Access-Control-Allow-Methods', 'POST, OPTIONS')
  setHeader(event, 'Access-Control-Allow-Headers', 'content-type, accept, mcp-protocol-version, mcp-session-id')

  const method = getMethod(event)
  if (method === 'OPTIONS') {
    setResponseStatus(event, 204)
    return ''
  }
  if (method !== 'POST') {
    setResponseStatus(event, 405)
    setHeader(event, 'Allow', 'POST, OPTIONS')
    return { error: 'Send JSON-RPC 2.0 requests with POST. See /llms.txt.' }
  }

  let body: any
  try {
    body = await readBody(event)
  } catch {
    setResponseStatus(event, 400)
    return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }
  }

  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map(handle))).filter(Boolean)
    if (!out.length) {
      setResponseStatus(event, 202)
      return ''
    }
    return out
  }
  const res = await handle(body)
  if (!res) {
    setResponseStatus(event, 202)
    return ''
  }
  return res
})
