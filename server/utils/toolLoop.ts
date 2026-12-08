// Tool-calling loop for the site chat model (used by server/api/chatbot.js).
// The model may ask for read-only site tools (server/utils/siteTools.ts). Each round: call the model,
// run the tools it asked for, feed the results back. At most MAX_TOOL_ROUNDS rounds of tools, then one
// last call with no tools so the model must answer. So one visitor question costs at most
// MAX_TOOL_ROUNDS + 1 model calls. The final response is returned unchanged, in OpenAI chat-completion
// shape, because the widget reads choices[0].message.content.
// Gotchas: tool results are capped (MAX_RESULT_CHARS) and at most MAX_CALLS_PER_ROUND run per round; extra
// calls get a "skipped" result so every tool_call id is answered. Unknown tool names and bad JSON
// arguments become error text for the model, never exceptions.
import { callTool, TOOLS } from './siteTools'

export const MAX_TOOL_ROUNDS = 3
const MAX_CALLS_PER_ROUND = 4
const MAX_RESULT_CHARS = 6000

// The model gets every MCP tool except `ask`: it is the fallback for questions `ask` could not answer.
const MODEL_TOOLS = TOOLS.filter((t) => t.name !== 'ask')
const ALLOWED = new Set(MODEL_TOOLS.map((t) => t.name))

export const openAiTools = MODEL_TOOLS.map((t) => ({
  type: 'function',
  function: { name: t.name, description: t.description, parameters: t.inputSchema },
}))

async function runTool(name: string, rawArgs: unknown): Promise<string> {
  if (!ALLOWED.has(name)) return `Unknown tool: ${name}`
  let args: Record<string, any> = {}
  try {
    const parsed = typeof rawArgs === 'string' && rawArgs ? JSON.parse(rawArgs) : {}
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) args = parsed
  } catch {
    return 'Tool arguments were not valid JSON.'
  }
  try {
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
  callModel: (messages: Msg[], tools: unknown[] | undefined) => Promise<any>
  maxRounds?: number
}): Promise<any> {
  const maxRounds = opts.maxRounds ?? MAX_TOOL_ROUNDS
  const messages = [...opts.messages]
  for (let round = 0; ; round++) {
    const withTools = round < maxRounds
    const data = await opts.callModel(messages, withTools ? openAiTools : undefined)
    const msg = data?.choices?.[0]?.message
    const calls: any[] = Array.isArray(msg?.tool_calls) ? msg.tool_calls : []
    if (!withTools || !calls.length) return data
    messages.push({ role: 'assistant', content: msg.content ?? null, tool_calls: calls })
    for (let i = 0; i < calls.length; i++) {
      const c = calls[i]
      const content = i < MAX_CALLS_PER_ROUND ? await runTool(String(c?.function?.name), c?.function?.arguments) : 'Skipped: too many tool calls in one step.'
      messages.push({ role: 'tool', tool_call_id: c?.id, content })
    }
  }
}
