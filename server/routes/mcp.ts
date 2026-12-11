// /mcp: read-only Model Context Protocol server over stateless Streamable HTTP (POST, JSON-RPC 2.0).
// Gotchas:
// - No sessions, no SSE, no auth. Every tool returns public data from server/utils/agentSite.ts only.
// - Hand-rolled on purpose (no SDK dependency). Supports initialize, ping, tools/list, tools/call.
// - The tools live in server/utils/siteTools.ts, shared with the chat model (server/api/chatbot.js).
//   Adding a tool: it must stay read-only and public. Do not add tools that send, write or spend.
// - CORS is open because the data is public. Responses are small; query length is capped.
import { defineEventHandler, getMethod, readBody, setHeader, setResponseStatus } from 'h3'
import { TOOLS, callTool } from '../utils/siteTools'

const PROTOCOL_VERSION = '2025-03-26'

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
