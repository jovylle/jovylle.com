// Daily spend guard for model calls (used by server/api/chatbot.js before it calls any provider).
// Two counters per UTC day: one global (all visitors) and one per client IP. Defaults: 1500 calls a day in total and
// 50 per visitor. Calls are capped at about 900 output tokens, so a call costs well under $0.002 at the Luna price.
// Override with env BUDGET_DAILY_GLOBAL and BUDGET_DAILY_PER_VISITOR. Set either to 0 to turn that limit off.
// Storage: the Cloudflare KV binding `BUDGET_KV` when it is bound (counts are shared across isolates), otherwise an
// in-memory Map (per isolate, resets on restart: fine for local dev, only a rough limit on Cloudflare).
// KV reads and writes are not atomic, so two simultaneous calls can both pass. KV also allows about one write per second to the
// same key, so a burst can make the shared global write fail; the guard then fails open (the request is admitted). The limit is
// approximate by design. An exact counter needs a Durable Object; not worth it at this size, and the provider's own monthly
// limit is the hard cap.
// The hard cap is the monthly limit set on the OpenAI account, not this file.
// Site-data answers (/api/ask, slash commands) never touch this counter because they cost nothing.

type KV = { get(key: string): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> }

const memory = new Map<string, number>()

const num = (v: unknown, fallback: number) => {
  const n = Number(v)
  return v !== undefined && v !== '' && Number.isFinite(n) && n >= 0 ? n : fallback
}

async function read(kv: KV | undefined, key: string): Promise<number> {
  if (kv) return Number(await kv.get(key)) || 0
  return memory.get(key) || 0
}
async function write(kv: KV | undefined, key: string, value: number): Promise<void> {
  if (kv) await kv.put(key, String(value), { expirationTtl: 60 * 60 * 48 })
  else {
    if (memory.size > 5000) memory.clear()
    memory.set(key, value)
  }
}

export type BudgetResult = { ok: true } | { ok: false; scope: 'global' | 'visitor' }

// Counts one model call. Returns ok:false (and does not count) when a daily limit is already used up.
export async function chargeBudget(env: Record<string, any> | undefined, ip: string): Promise<BudgetResult> {
  const kv: KV | undefined = env?.BUDGET_KV
  const globalMax = num(env?.BUDGET_DAILY_GLOBAL ?? process.env.BUDGET_DAILY_GLOBAL, 1500)
  const visitorMax = num(env?.BUDGET_DAILY_PER_VISITOR ?? process.env.BUDGET_DAILY_PER_VISITOR, 50)
  const day = new Date().toISOString().slice(0, 10)
  const gKey = `b:g:${day}`
  const vKey = `b:v:${day}:${ip || 'unknown'}`
  try {
    const [g, v] = await Promise.all([read(kv, gKey), read(kv, vKey)])
    if (globalMax && g >= globalMax) return { ok: false, scope: 'global' }
    if (visitorMax && v >= visitorMax) return { ok: false, scope: 'visitor' }
    await Promise.all([write(kv, gKey, g + 1), write(kv, vKey, v + 1)])
  } catch (e) {
    // A broken counter must not take the chat down. The account-level limit still protects the money.
    console.error('budget:error', e)
  }
  return { ok: true }
}
