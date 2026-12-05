// Answers visitor questions from data already on the site. No model call, no API key, no cost.
// Used by /api/ask and the MCP tool `ask`. How it works: build a small document list (profile, skills,
// work history, project highlights, posts, agent activity, pages), score each document by keyword
// overlap with the question, and return the best matches with their source links. If nothing scores,
// say so and suggest questions. It never invents text: every sentence comes from a document.
// Prototype limits: keyword matching only, English only, no follow-up memory.
import { PAGES, SITE_BASE, getActivity, getHighlights, getPosts, getProfile, getTimeline } from './agentSite'

export const MAX_QUESTION_CHARS = 300

type Doc = { type: string; title: string; text: string; url?: string }
export type Answer = { answer: string; matched: boolean; sources: { type: string; title: string; url?: string }[] }

const STOP = new Set(
  'a an the is are was were do does did you your yours i me my we our of in on at to for from with and or about what who how why when where which can could would should tell give show any it its this that these those be been have has had using use used'.split(
    ' ',
  ),
)

// Only stem longer words, so "mars" is not reduced to "mar" and matched to a month name.
const stem = (w: string) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w)
const tokens = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem)

async function buildDocs(): Promise<Doc[]> {
  const p = getProfile()
  const [highlights, posts] = await Promise.all([getHighlights(), getPosts()])
  const a = getActivity()
  const docs: Doc[] = []

  docs.push({ type: 'profile', title: `${p.name}, ${p.title}`, text: (p.summary || []).join(' '), url: SITE_BASE })
  for (const [group, items] of Object.entries(p.skills || {})) {
    docs.push({ type: 'skills', title: `Skills: ${group.replace(/_/g, ' ')}`, text: (items as string[]).join(', '), url: `${SITE_BASE}/resume` })
  }
  for (const t of getTimeline()) {
    docs.push({ type: 'work', title: `${t.role} at ${t.company} (${t.range})`, text: t.short_description || '', url: `${SITE_BASE}/resume` })
  }
  for (const h of highlights) {
    const link = h.links?.[0]?.url
    docs.push({
      type: 'project',
      title: h.title,
      text: `${h.tag || ''}. ${h.description || ''} ${h.technologies?.length ? `Tech: ${h.technologies.join(', ')}.` : ''}`,
      url: link?.startsWith('/') ? `${SITE_BASE}${link}` : link || `${SITE_BASE}/highlights`,
    })
  }
  for (const post of posts) docs.push({ type: 'post', title: post.title, text: post.excerpt, url: post.url })
  docs.push({
    type: 'agents',
    title: 'Agent activity',
    text: `${a.totals?.commits ?? 0} commits across ${a.totals?.repos ?? 0} repositories in the last ${a.windowDays} days, built with coding agents. Public repos: ${(a.publicRepos || []).map((r: any) => r.name).join(', ')}.`,
    url: `${SITE_BASE}/agents`,
  })
  docs.push({
    type: 'agents',
    title: 'MCP server and llms.txt',
    text: `Agents can query this site over MCP at ${SITE_BASE}/mcp or read ${SITE_BASE}/llms.txt. Read-only tools: get_profile, list_projects, get_project, list_posts, search, ask.`,
    url: `${SITE_BASE}/agents`,
  })
  docs.push({
    type: 'contact',
    title: 'Contact',
    text: `Reach Jovylle through the contact page, LinkedIn (${p.linkedin}) or GitHub (https://github.com/jovylle).`,
    url: `${SITE_BASE}/contact`,
  })
  for (const pg of PAGES) docs.push({ type: 'page', title: pg.title, text: pg.about, url: `${SITE_BASE}${pg.path}` })
  return docs
}

const SUGGESTIONS = [
  'What do you build with AI agents?',
  'Which technologies do you use?',
  'Tell me about your projects',
  'How can I contact you?',
  'What is your work experience?',
]

export async function answerQuestion(question: string): Promise<Answer> {
  const q = String(question || '').slice(0, MAX_QUESTION_CHARS).trim()
  const qTokens = [...new Set(tokens(q))]
  if (!qTokens.length) {
    return { answer: `Ask me about my work, skills, projects or how to reach me. For example: ${SUGGESTIONS.slice(0, 3).join(' / ')}`, matched: false, sources: [] }
  }

  const scored = (await buildDocs())
    .map((d) => {
      const title = new Set(tokens(d.title))
      const body = new Set(tokens(d.text))
      let score = 0
      for (const t of qTokens) score += (title.has(t) ? 3 : 0) + (body.has(t) ? 1 : 0)
      // Questions like "how do I reach you" have no word in common with the contact doc, so nudge it.
      if (d.type === 'contact' && /\b(contact|reach|hire|email|message|talk|linkedin)\b/i.test(q)) score += 5
      if (d.type === 'agents' && /\b(mcp|agent|agents|llms)\b/i.test(q)) score += 2
      return { d, score }
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)

  if (!scored.length) {
    return { answer: `I don't have an answer for that in my site data. Try: ${SUGGESTIONS.join(' / ')}`, matched: false, sources: [] }
  }

  const top: Doc[] = []
  for (const { d } of scored) {
    if (top.length < 3 && !top.some((t) => t.type === d.type && t.title === d.title) && !(d.type === 'page' && top.some((t) => t.url === d.url))) top.push(d)
  }
  return {
    answer: top.map((d) => `${d.title}: ${d.text}`.trim()).join('\n\n'),
    matched: true,
    sources: top.map((d) => ({ type: d.type, title: d.title, url: d.url })),
  }
}
