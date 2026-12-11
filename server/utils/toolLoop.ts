// Tool-calling loop for the site chat model (used by server/api/chatbot.js).
// The model may ask for read-only site tools (server/utils/siteTools.ts). Each round: call the model,
// run the tools it asked for, feed the results back. At most MAX_TOOL_ROUNDS rounds of tools, then one
// last call with no tools so the model must answer. So one visitor question costs at most
// MAX_TOOL_ROUNDS + 1 model calls. The final response is returned unchanged, in OpenAI chat-completion
// shape, because the widget reads choices[0].message.content.
// Gotchas: tool results are capped (MAX_RESULT_CHARS) and at most MAX_CALLS_PER_ROUND run per round; extra
// calls get a "skipped" result so every tool_call id is answered. Unknown tool names and bad JSON
// arguments become error text for the model, never exceptions.
// Rich tools are offered only when the caller passes `richTools: true` (streaming home-chat requests).
// Rich tools (server/utils/richTools.ts: show_projects, show_media, explain) push visual blocks into a per-request
// list. The returned data gets two extra top-level fields: `blocks` (those blocks) and `steps` (names of the
// tools that ran, like 'Used show_projects'). The model only ever sees a short text note, never HTML.
// Streaming: with `onEvent`, text deltas go out as { t: 'delta', text } while the model writes, { t: 'reset' } clears text that
// came before a tool call, { t: 'tool', name } says a tool is about to run, and { t: 'blocks', blocks } sends visual blocks as soon
// as their tool finishes. The caller sends the final { t: 'done' } (server/api/chatbot.js). Without `onEvent` nothing changes.
import { callTool, TOOLS } from './siteTools'
import { RICH_TOOLS, RICH_TOOL_NAMES, runRichTool } from './richTools'
import type { Block } from './answer'

export const MAX_TOOL_ROUNDS = 3
const MAX_CALLS_PER_ROUND = 4
const MAX_RESULT_CHARS = 6000

// The model gets every MCP tool except `ask`: it is the fallback for questions `ask` could not answer.
const MODEL_TOOLS = TOOLS.filter((t) => t.name !== 'ask')
const ALLOWED = new Set([...MODEL_TOOLS, ...RICH_TOOLS].map((t) => t.name))

const toOpenAi = (t: { name: string; description: string; inputSchema: unknown }) => ({
  type: 'function',
  function: { name: t.name, description: t.description, parameters: t.inputSchema },
})
export const openAiTools = [...MODEL_TOOLS, ...RICH_TOOLS].map(toOpenAi)
// Clients that cannot draw blocks (the old widget) get the site-data tools only.
const textOnlyTools = MODEL_TOOLS.map(toOpenAi)

async function runTool(name: string, rawArgs: unknown, blocks: Block[], allowed: Set<string>): Promise<string> {
  if (!allowed.has(name)) return `Unknown tool: ${name}`
  let args: Record<string, any> = {}
  try {
    const parsed = typeof rawArgs === 'string' && rawArgs ? JSON.parse(rawArgs) : {}
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) args = parsed
  } catch {
    return 'Tool arguments were not valid JSON.'
  }
  try {
    if (RICH_TOOL_NAMES.has(name)) return await runRichTool(name, args, blocks)
    const result: any = await callTool(name, args)
    const out = (result?.content || []).map((c: any) => c.text).join('\n') || 'No result.'
    return out.length > MAX_RESULT_CHARS ? out.slice(0, MAX_RESULT_CHARS) + '\n[truncated]' : out
  } catch {
    return 'The tool failed.'
  }
}

type Msg = Record<string, any>
export async function runToolLoop(opts: {
  messages: Msg[]
  callModel: (messages: Msg[], tools: unknown[] | undefined, onDelta?: (text: string) => void) => Promise<any>
  maxRounds?: number
  onEvent?: (event: Record<string, unknown>) => void
  richTools?: boolean // offer show_projects / show_media / explain (only for clients that render blocks)
}): Promise<any> {
  const maxRounds = opts.maxRounds ?? MAX_TOOL_ROUNDS
  const messages = [...opts.messages]
  const blocks: Block[] = []
  const used: string[] = []
  const allowed = opts.richTools ? ALLOWED : new Set(MODEL_TOOLS.map((t) => t.name))
  const finish = (data: any) => {
    if (data && typeof data === 'object') {
      data.blocks = blocks.filter((b) => ['project', 'media', 'explain', 'links'].includes(b.type))
      data.steps = used.map((n) => `Used ${n}`)
    }
    return data
  }
  for (let round = 0; ; round++) {
    const withTools = round < maxRounds
    let streamed = ''
    const onDelta = opts.onEvent ? (text: string) => { streamed += text; opts.onEvent!({ t: 'delta', text }) } : undefined
    const data = await opts.callModel(messages, withTools ? (opts.richTools ? openAiTools : textOnlyTools) : undefined, onDelta)
    const msg = data?.choices?.[0]?.message
    const calls: any[] = Array.isArray(msg?.tool_calls) ? msg.tool_calls : []
    if (!withTools || !calls.length) return finish(data)
    if (streamed) opts.onEvent?.({ t: 'reset' })
    messages.push({ role: 'assistant', content: msg.content ?? null, tool_calls: calls })
    for (let i = 0; i < calls.length; i++) {
      const c = calls[i]
      const name = String(c?.function?.name)
      if (i < MAX_CALLS_PER_ROUND && allowed.has(name) && !used.includes(name)) {
        used.push(name)
        opts.onEvent?.({ t: 'tool', name })
      }
      const before = blocks.length
      const content = i < MAX_CALLS_PER_ROUND ? await runTool(name, c?.function?.arguments, blocks, allowed) : 'Skipped: too many tool calls in one step.'
      if (blocks.length > before) opts.onEvent?.({ t: 'blocks', blocks: blocks.filter((b) => ['project', 'media', 'explain', 'links'].includes(b.type)) })
      messages.push({ role: 'tool', tool_call_id: c?.id, content })
    }
  }
}
