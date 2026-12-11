// State and sending logic for the home chat thread (components/HomeThread.vue, pages/index.vue).
// This is a different code path from the floating widget (public/widget/embed-inline.js), which is used on every other
// page. Both talk to the same endpoints and read the same block shapes (see server/utils/answer.ts, type Block).
// They do not share a conversation: leaving the home page does not move the thread into the widget.
//
// Send flow per message:
//   1. POST /api/ask with strict:true (site data, free). Only slash commands, greetings, curated FAQ answers and "something cool" match;
//      other questions go to the model, which has the site facts and tools. A match returns typed blocks.
//   2. No match: POST /api/chatbot with stream:true (model, counted by the daily budget guard in server/utils/budget.ts). The reply
//      arrives as server-sent events and the text grows on screen (readStream below). Only { message, sessionId, stream } is sent,
//      so the server keeps its own system prompt. If the server answers with plain JSON instead, that is shown at once.
//   3. Model failed or the budget is used up (429 'budget'): POST /api/ask again with loose:true for the closest site-data
//      answer, tagged as a fallback.
// Each reply lists its REAL steps in `steps` (what actually ran). Nothing is invented for display.
// State lives at module level, so the thread survives navigating away from "/" and back inside the SPA.
import { ref, computed } from 'vue'

const messages = ref([])
const busy = ref(false)
let seq = 0
const sessionId = (globalThis.crypto?.randomUUID ? crypto.randomUUID() : 'h' + Date.now() + Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64)

const FOLLOW_UPS = ['/projects', '/agents', '/solutions', '/contact']

async function postJson(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return r
}

const VISUAL_TYPES = ['project', 'media', 'explain', 'links']
const cleanBlocks = (blocks) => (Array.isArray(blocks) ? blocks : []).filter((b) => VISUAL_TYPES.includes(b?.type)).slice(0, 6)
// Visual blocks first, then the model's text: the text refers to "the card above".
function render(m) {
  m.blocks = [...m.visuals, ...(m.text ? [{ type: 'text', text: m.text }] : [])]
}

// Reads the server-sent events of /api/chatbot (events are documented in server/utils/toolLoop.ts). Text grows as it arrives.
// A mid-stream failure after some text keeps that text. Without any text the caller falls back to site data.
async function readStream(r, m) {
  const reader = r.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let sawModel = false
  const mark = () => {
    if (!sawModel) { sawModel = true; m.steps.push('1 model call') }
    if (m.state === 'pending') m.state = 'streaming'
  }
  const on = (e) => {
    if (e.t === 'delta' && typeof e.text === 'string') { mark(); m.text += e.text; render(m) }
    else if (e.t === 'reset') { m.text = ''; render(m) }
    else if (e.t === 'tool' && typeof e.name === 'string') { mark(); const s = 'Used ' + e.name.slice(0, 40); if (!m.steps.includes(s)) m.steps.push(s) }
    else if (e.t === 'blocks') { m.visuals = cleanBlocks(e.blocks); render(m) }
    else if (e.t === 'done') {
      m.visuals = cleanBlocks(e.blocks); render(m)
      for (const s of (Array.isArray(e.steps) ? e.steps : []).slice(0, 6)) if (typeof s === 'string' && !m.steps.includes(s.slice(0, 60))) m.steps.push(s.slice(0, 60))
    } else if (e.t === 'error' && !m.text) throw new Error('stream error')
  }
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i)
      buf = buf.slice(i + 2)
      for (const line of chunk.split('\n')) {
        if (!line.startsWith('data:')) continue
        try { on(JSON.parse(line.slice(5))) } catch (err) { if (err.message === 'stream error') throw err }
      }
    }
  }
}

function followUps(text) {
  // Suggested next: up to three commands, skipping the one just used.
  return FOLLOW_UPS.filter((c) => c !== text.trim().toLowerCase()).slice(0, 3)
}

async function send(raw) {
  const text = String(raw || '').trim().slice(0, 300)
  if (!text || busy.value) return
  busy.value = true
  messages.value.push({ id: ++seq, role: 'user', text })
  const reply = { id: ++seq, role: 'assistant', state: 'pending', blocks: [], steps: [], source: '', chips: [], text: '', visuals: [], ms: 0 }
  messages.value.push(reply)
  const m = messages.value[messages.value.length - 1] // reactive proxy
  const started = Date.now()
  try {
    let answered = false
    try {
      const r = await postJson('/api/ask', { question: text, strict: true })
      m.steps.push('Checked site data')
      if (r.status === 429) {
        m.blocks = [{ type: 'text', text: 'Too many questions. Try again in a few minutes.' }]
        answered = true
      } else if (r.ok) {
        const d = await r.json()
        if (d.matched) {
          // Site-data replies come back in milliseconds. A short pause keeps the typing state visible so the reply does not jump in.
          const wait = 600 - (Date.now() - started)
          if (wait > 0) await new Promise((res) => setTimeout(res, wait))
          m.blocks = Array.isArray(d.blocks) && d.blocks.length ? d.blocks : [{ type: 'text', text: d.answer }]
          m.source = 'site'
          answered = true
        }
      }
    } catch {}
    if (!answered) {
      let budgetHit = false
      try {
        const r = await postJson('/api/chatbot', { message: text, sessionId, stream: true })
        if (!r.ok) {
          if (r.status === 429 && /budget/i.test(r.statusText + (await r.clone().text().catch(() => '')))) budgetHit = true
          throw new Error('model ' + r.status)
        }
        const type = r.headers.get('content-type') || ''
        if (r.body && /event-stream/.test(type)) {
          try { await readStream(r, m) } catch (err) { if (!m.text) throw err } // a break after some text keeps that text
          if (!m.text) throw new Error('empty')
        } else {
          // The server ignored `stream` (an older deployment): one JSON reply, shown at once.
          const d = await r.json()
          const ai = d.choices?.[0]?.message?.content
          if (!ai) throw new Error('empty')
          m.visuals = cleanBlocks(d.blocks)
          m.text = ai
          m.steps.push('1 model call')
          for (const s of (Array.isArray(d.steps) ? d.steps : []).slice(0, 6)) if (typeof s === 'string') m.steps.push(s.slice(0, 60))
          render(m)
        }
        m.source = 'ai'
        answered = true
      } catch {
        try {
          const r = await postJson('/api/ask', { question: text, loose: true })
          if (r.ok) {
            const d = await r.json()
            m.steps.push('AI ' + (budgetHit ? 'limit reached' : 'unavailable'))
            m.blocks = [
              { type: 'text', text: budgetHit ? 'The AI part of this chat has hit its daily limit. Here is the closest answer from my site data:' : 'The AI model is unavailable right now. Here is the closest answer from my site data:' },
              ...(Array.isArray(d.blocks) && d.blocks.length ? d.blocks : [{ type: 'text', text: d.answer }]),
            ]
            m.source = 'site-fallback'
            answered = true
          }
        } catch {}
      }
    }
    if (!answered) {
      m.state = 'error'
      m.retry = text
      m.blocks = [{ type: 'text', text: "I couldn't reach the AI model just now. Slash commands like /projects still work." }]
    } else {
      m.state = 'done'
      m.chips = followUps(text)
    }
  } finally {
    m.ms = Date.now() - started // shown as "Worked for Ns" in pages/index.vue
    busy.value = false
  }
}

function reset() {
  messages.value = []
}

export function useHomeChat() {
  return { messages, busy, started: computed(() => messages.value.length > 0), send, reset }
}
