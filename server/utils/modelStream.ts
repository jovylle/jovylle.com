// Reads an OpenAI-compatible streaming chat completion (server-sent events, `stream: true`) and returns the same shape a
// non-streaming call returns: { choices: [{ message: { role, content, tool_calls? } }] }. Text deltas are passed to
// `onDelta` as they arrive. Tool-call fragments are joined by their `index`. Used by server/api/chatbot.js when the
// request body has `stream: true`; server/utils/toolLoop.ts then runs the tools exactly as before.
// DeepSeek quirk: through some gateways the model prints its own tool-call markup as plain text instead of structured tool_calls, for
// example <｜DSML｜calls><｜DSML｜invoke name="explain"><｜DSML｜parameter name="title" string="true">…. That text must never reach the
// visitor. Here it is held back while streaming (a possible marker prefix is withheld until it is clear), parsed into real tool_calls
// (parseDsmlCalls) and removed from the content. normalizeDsml does the same for non-streaming replies.
// Gotchas: a provider may send no `[DONE]` line (the stream just ends), may send keep-alive comment lines (start with ":"),
// and may send fields we ignore (reasoning_content, usage, `content: null`). Malformed JSON lines are skipped.

// ---- DeepSeek DSML tool-call markup -------------------------------------------------------------------------------------------
const MARK = '<｜DSML｜' // the bar is U+FF5C; an ASCII | is treated the same (see norm)
const norm = (s: string) => s.replace(/\|/g, '｜')
const BAR = '[｜|]'
const INVOKE_RE = new RegExp(`<${BAR}\\s*DSML\\s*${BAR}\\s*invoke\\s+name="([^"]+)"\\s*>([\\s\\S]*?)</\\s*${BAR}\\s*DSML\\s*${BAR}\\s*invoke\\s*>`, 'g')
const PARAM_RE = new RegExp(`<${BAR}\\s*DSML\\s*${BAR}\\s*parameter\\s+name="([^"]+)"(?:\\s+string="(true|false)")?\\s*>([\\s\\S]*?)</\\s*${BAR}\\s*DSML\\s*${BAR}\\s*parameter\\s*>`, 'g')

// Turns the markup into OpenAI-style tool_calls. Unparseable markup gives an empty list (and is still dropped from the text).
export function parseDsmlCalls(markup: string): { id: string; type: string; function: { name: string; arguments: string } }[] {
  const out: { id: string; type: string; function: { name: string; arguments: string } }[] = []
  for (const inv of markup.matchAll(INVOKE_RE)) {
    const args: Record<string, unknown> = {}
    for (const p of inv[2].matchAll(PARAM_RE)) {
      const raw = p[3].trim()
      let value: unknown = raw
      if (p[2] !== 'true') {
        try { value = JSON.parse(raw) } catch { value = raw }
      }
      args[p[1]] = value
    }
    out.push({ id: `dsml_${out.length}`, type: 'function', function: { name: inv[1], arguments: JSON.stringify(args) } })
  }
  return out
}

// Non-streaming replies: move DSML markup out of message.content into message.tool_calls.
export function normalizeDsml(data: any): any {
  const msg = data?.choices?.[0]?.message
  if (!msg || typeof msg.content !== 'string') return data
  const at = norm(msg.content).indexOf(MARK)
  if (at < 0) return data
  const calls = parseDsmlCalls(msg.content.slice(at))
  msg.content = msg.content.slice(0, at).trim()
  if (calls.length && !(Array.isArray(msg.tool_calls) && msg.tool_calls.length)) msg.tool_calls = calls
  return data
}

export async function readChatStream(response: Response, onDelta: (text: string) => void): Promise<any> {
  if (!response.body) throw new Error('No response body to stream')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  let held = '' // possible start of the DSML marker, withheld until it is clear whether it is one
  let dsml = '' // everything from the marker on (never shown)
  const calls: { id?: string; type: string; function: { name: string; arguments: string } }[] = []

  const emit = (t: string) => {
    content += t
    onDelta(t)
  }
  const push = (t: string) => {
    if (dsml) {
      dsml += t
      return
    }
    let buf = held + t
    held = ''
    const m = norm(buf).indexOf(MARK)
    if (m >= 0) {
      if (m > 0) emit(buf.slice(0, m))
      dsml = buf.slice(m)
      return
    }
    const lt = buf.lastIndexOf('<')
    if (lt >= 0 && MARK.startsWith(norm(buf.slice(lt)))) {
      held = buf.slice(lt)
      buf = buf.slice(0, lt)
    }
    if (buf) emit(buf)
  }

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
    if (typeof delta.content === 'string' && delta.content) push(delta.content)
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
  if (held && !dsml) emit(held)
  if (dsml) for (const c of parseDsmlCalls(dsml)) calls.push(c)

  const tool_calls = calls.filter(Boolean).map((c, i) => ({ id: c.id || `call_${i}`, type: 'function', function: c.function }))
  content = content.trim() === '' ? '' : content
  return { choices: [{ message: { role: 'assistant', content, ...(tool_calls.length ? { tool_calls } : {}) } }] }
}
