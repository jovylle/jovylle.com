// Reads an OpenAI-compatible streaming chat completion (server-sent events, `stream: true`) and returns the same shape a
// non-streaming call returns: { choices: [{ message: { role, content, tool_calls? } }] }. Text deltas are passed to
// `onDelta` as they arrive. Tool-call fragments are joined by their `index`. Used by server/api/chatbot.js when the
// request body has `stream: true`; server/utils/toolLoop.ts then runs the tools exactly as before.
// Gotchas: a provider may send no `[DONE]` line (the stream just ends), may send keep-alive comment lines (start with ":"),
// and may send fields we ignore (reasoning_content, usage, `content: null`). Malformed JSON lines are skipped.
export async function readChatStream(response: Response, onDelta: (text: string) => void): Promise<any> {
  if (!response.body) throw new Error('No response body to stream')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  const calls: { id?: string; type: string; function: { name: string; arguments: string } }[] = []

  const handle = (line: string) => {
    const l = line.trim()
    if (!l.startsWith('data:')) return
    const payload = l.slice(5).trim()
    if (!payload || payload === '[DONE]') return
    let json: any
    try {
      json = JSON.parse(payload)
    } catch {
      return
    }
    const delta = json?.choices?.[0]?.delta
    if (!delta) return
    if (typeof delta.content === 'string' && delta.content) {
      content += delta.content
      onDelta(delta.content)
    }
    for (const tc of Array.isArray(delta.tool_calls) ? delta.tool_calls : []) {
      // Providers number fragments with `index`. One that omits it sends a whole call per chunk (it has an id) or continues the last call.
      const i = Number.isInteger(tc?.index) ? tc.index : tc?.id || !calls.length ? calls.length : calls.length - 1
      const cur = (calls[i] ||= { type: 'function', function: { name: '', arguments: '' } })
      if (tc.id) cur.id = tc.id
      if (tc.function?.name) cur.function.name += tc.function.name
      if (typeof tc.function?.arguments === 'string') cur.function.arguments += tc.function.arguments
    }
  }

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buffer.indexOf('\n')) >= 0) {
      handle(buffer.slice(0, nl))
      buffer = buffer.slice(nl + 1)
    }
  }
  if (buffer) handle(buffer)

  const tool_calls = calls.filter(Boolean).map((c, i) => ({ id: c.id || `call_${i}`, type: 'function', function: c.function }))
  return { choices: [{ message: { role: 'assistant', content, ...(tool_calls.length ? { tool_calls } : {}) } }] }
}
