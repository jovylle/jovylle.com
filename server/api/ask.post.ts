// POST /api/ask { question, loose?, strict? }: answers from site data only (server/utils/answer.ts). Never calls a model.
// strict (used by the home chat): only commands, greetings, curated FAQ and "something cool" match.
// Limits: 2 KB body, 300-char question, best-effort per-IP rate limit of 30 per 10 minutes.
// Gotcha: the rate-limit Map lives in memory, so on Cloudflare it is per isolate. A real limit needs a
// Cloudflare WAF rule on /api/ask or a KV counter. It is not a replacement for either.
import { createError, defineEventHandler, getRequestIP, readBody, setHeader } from 'h3'
import { answerQuestion, MAX_QUESTION_CHARS } from '../utils/answer'

const MAX = 30
const WINDOW_MS = 10 * 60 * 1000
const hits = new Map<string, number[]>()

function limited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear() // keep memory bounded
  return recent.length > MAX
}

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (limited(ip)) throw createError({ statusCode: 429, statusMessage: 'Too many questions. Try again in a few minutes.' })

  const body = await readBody(event).catch(() => null)
  const question = typeof body?.question === 'string' ? body.question : ''
  if (!question.trim()) throw createError({ statusCode: 400, statusMessage: 'question is required' })
  if (question.length > MAX_QUESTION_CHARS) throw createError({ statusCode: 400, statusMessage: `question is over ${MAX_QUESTION_CHARS} characters` })

  setHeader(event, 'Cache-Control', 'no-store')
  // loose=true is sent by the widget only after the AI model failed: weaker matches are allowed and there is always a reply.
  return answerQuestion(question, { loose: body?.loose === true, strict: body?.strict === true })
})
