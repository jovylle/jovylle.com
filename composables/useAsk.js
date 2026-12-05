// Shared state for the floating Ask widget and the scattered prompt chips on the home page.
// ask(question) opens the widget and sends the question. Answers come from /api/ask (site data only).
export const useAsk = () => {
  const open = useState('ask-open', () => false)
  const messages = useState('ask-messages', () => [])
  const asking = useState('ask-asking', () => false)
  const unread = useState('ask-unread', () => 0)
  let counter = messages.value.length

  async function ask(text) {
    const q = String(text || '').trim()
    if (!q || asking.value) return
    open.value = true
    unread.value = 0
    asking.value = true
    messages.value.push({ role: 'user', text: q })
    try {
      const r = await $fetch('/api/ask', { method: 'POST', body: { question: q } })
      messages.value.push({ role: 'bot', id: `m${counter++}`, blocks: r.blocks?.length ? r.blocks : [{ type: 'text', text: r.answer }], sources: r.sources || [] })
    } catch (e) {
      messages.value.push({ role: 'bot', id: `m${counter++}`, blocks: [{ type: 'text', text: e?.statusMessage || 'Could not get an answer. Try again in a moment.' }], sources: [] })
    } finally {
      asking.value = false
    }
  }

  return { open, messages, asking, unread, ask }
}
