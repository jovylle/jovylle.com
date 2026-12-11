// State and sending logic for the home chat thread (components/HomeThread.vue, pages/index.vue).
// This is a different code path from the floating widget (public/widget/embed-inline.js), which is used on every other
// page. Both talk to the same endpoints and read the same block shapes (see server/utils/answer.ts, type Block).
// They do not share a conversation: leaving the home page does not move the thread into the widget.
//
// Send flow per message:
//   1. POST /api/ask with strict:true (site data, free). Only slash commands, greetings, curated FAQ answers and "something cool" match;
//      other questions go to the model, which has the site facts and tools. A match returns typed blocks.
//   2. No match: POST /api/chatbot (model, counted by the daily budget guard in server/utils/budget.ts).
//      Only { message, sessionId } is sent, so the server keeps its own system prompt.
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

function followUps(text) {
  // Suggested next: up to three commands, skipping the one just used.
  return FOLLOW_UPS.filter((c) => c !== text.trim().toLowerCase()).slice(0, 3)
}

async function send(raw) {
  const text = String(raw || '').trim().slice(0, 300)
  if (!text || busy.value) return
  busy.value = true
  messages.value.push({ id: ++seq, role: 'user', text })
  const reply = { id: ++seq, role: 'assistant', state: 'pending', blocks: [], steps: [], source: '', chips: [] }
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
        const r = await postJson('/api/chatbot', { message: text, sessionId })
        if (!r.ok) {
          if (r.status === 429 && /budget/i.test(r.statusText + (await r.clone().text().catch(() => '')))) budgetHit = true
          throw new Error('model ' + r.status)
        }
        const d = await r.json()
        const ai = d.choices?.[0]?.message?.content
        if (!ai) throw new Error('empty')
        // The server sends `steps` (tools that ran) and `blocks` (project, media, explain, links). Only those types render.
        const extra = (Array.isArray(d.blocks) ? d.blocks : []).filter((b) => ['project', 'media', 'explain', 'links'].includes(b?.type)).slice(0, 6)
        m.steps.push('1 model call')
        for (const s of (Array.isArray(d.steps) ? d.steps : []).slice(0, 6)) if (typeof s === 'string') m.steps.push(s.slice(0, 60))
        m.blocks = [...extra, { type: 'text', text: ai }] // visuals first: the model's text refers to "the card above"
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
