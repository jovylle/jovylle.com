// Answers visitor questions from data already on the site. No model call, no API key, no cost.
// Used by /api/ask and the MCP tool `ask`. How it works: build a small document list (profile, skills,
// work history, project highlights, posts, agent activity, pages), score each document by keyword
// overlap with the question, and return the best matches with their source links. If nothing scores,
// say so and suggest questions. It never invents text: every sentence comes from a document.
// Prototype limits: keyword matching only, English only, no follow-up memory.
import { PAGES, SITE_BASE, getRoster, getCatalog, getFaq, getHighlights, getPosts, getProfile, getTimeline, type CatalogProject, type MediaItem } from './agentSite'

export const MAX_QUESTION_CHARS = 300

type Doc = { type: string; title: string; text: string; url?: string }
export type Block =
  | { type: 'text'; text: string }
  | { type: 'project'; slug: string; title: string; description: string; tech: string[]; links: { label: string; url: string }[]; media: MediaItem[] }
  | { type: 'media'; items: MediaItem[] }
  | { type: 'links'; links: { label: string; url: string }[] }
  // Visual explainer drawn by the home thread (components/home/ExplainCard.vue). JSON only, never HTML. The widget ignores it.
  | { type: 'explain'; template: 'steps' | 'comparison' | 'flow'; title: string; items: { icon?: string; title: string; text?: string; points?: string[] }[] }
export type Answer = { answer: string; matched: boolean; sources: { type: string; title: string; url?: string }[]; blocks: Block[] }
const OPEN_ENDED_RE = /\b(something|anything) (cool|fun|interesting)\b|\bsurprise me\b/i
const DEMO_INTENT = /\b(demo|demos|video|videos|watch|play|sample|samples|example|examples|walkthrough|preview|screenshot|try)\b|\b(something|anything) (cool|fun|interesting)\b|\bsurprise me\b/i

export const projectBlock = (p: CatalogProject): Block => ({
  type: 'project', slug: p.slug, title: p.title, description: p.description, tech: p.tech, links: p.links, media: p.media,
})
function scoreProject(p: CatalogProject, qTokens: string[]): number {
  const title = new Set(tokens(p.title)), tech = new Set(tokens(p.tech.join(' '))), body = new Set(tokens(p.description))
  let s = 0
  for (const t of qTokens) s += (title.has(t) ? 3 : 0) + (tech.has(t) ? 2 : 0) + (body.has(t) ? 1 : 0)
  return s
}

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
  const roster: any = getRoster()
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
    title: 'The agents I work with',
    text: (roster.groups || []).map((g: any) => `${g.title}: ${(g.agents || []).map((x: any) => `${x.name} (${x.model})`).join(', ')}.`).join(' '),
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
  'Show me something cool',
  'How does this chat work?',
  'Can an AI agent use this site?',
  'Which technologies do you use?',
  'How can I contact you?',
  'What is your work experience?',
]

// Curated explainers shown under an FAQ answer, keyed by FAQ id. Icon names must exist in components/home/ExplainCard.vue.
const EXPLAINERS: Record<string, Block> = {
  'how-this-chat-works': {
    type: 'explain', template: 'steps', title: 'How a question is answered',
    items: [
      { icon: 'inbox', title: 'Your question arrives', text: 'Slash commands and common questions are matched first.' },
      { icon: 'database', title: 'Site data answers if it can', text: 'Profile, projects, posts and agents. Free, tagged "From site data".' },
      { icon: 'cpu', title: 'Otherwise an AI model answers', text: 'Counted against a daily limit, tagged "AI answer".' },
      { icon: 'shield', title: 'If the model is down', text: 'You still get the closest answer from site data.' },
    ],
  },
  'mcp-server': {
    type: 'explain', template: 'flow', title: 'How an agent reads this site',
    items: [
      { icon: 'cpu', title: 'Your agent', text: 'Any MCP client' },
      { icon: 'globe', title: '/mcp', text: 'Read-only server' },
      { icon: 'file', title: 'Tools', text: 'Profile, projects, posts, search' },
    ],
  },
}

function faqResponse(faq: ReturnType<typeof getFaq>[number], catalog: CatalogProject[]): Answer {
  const cards = (faq.projects || []).map((slug) => catalog.find((c) => c.slug === slug)).filter(Boolean).map((p) => projectBlock(p as CatalogProject))
  const blocks: Block[] = [{ type: 'text', text: faq.answer }]
  if (faq.media?.length) blocks.push({ type: 'media', items: faq.media })
  if (faq.links?.length) blocks.push({ type: 'links', links: faq.links })
  blocks.push(...cards)
  const explainer = EXPLAINERS[faq.id]
  if (explainer) blocks.splice(1, 0, explainer)
  return { answer: faq.answer, matched: true, sources: (faq.links || []).map((l) => ({ type: 'faq', title: l.label, url: l.url })), blocks }
}

// An FAQ entry matches when the visitor's question equals one of its example questions after normalising,
// or when at least 60% of the question's words (and at least 2) appear in the entry's questions and keywords.
function bestFaq(qTokens: string[], rawQuestion: string) {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
  const nq = norm(rawQuestion)
  let best: { entry: ReturnType<typeof getFaq>[number]; ratio: number; hits: number } | null = null
  for (const entry of getFaq()) {
    if (entry.questions.some((x) => norm(x) === nq)) return entry
    const vocab = new Set(tokens([...entry.questions, ...(entry.keywords || [])].join(' ')))
    const hits = qTokens.filter((t) => vocab.has(t)).length
    const ratio = qTokens.length ? hits / qTokens.length : 0
    if (hits >= 2 && ratio >= 0.6 && (!best || ratio > best.ratio || (ratio === best.ratio && hits > best.hits))) best = { entry, ratio, hits }
  }
  return best?.entry || null
}

// Greetings and thanks get a short friendly reply with suggestions. Without this, keyword search matched
// a random blog post for "hey". Only short messages count, so "hey, what do you build?" still searches.
const GREETING = /^(hi+|hey+|hello+|hola|yo|sup|howdy|good (morning|afternoon|evening)|are you there|you there|anyone there|what'?s up|how are you|how are you doing|what are you doing|what is you doing|what you doing)\b[\s!?.,]*(there|you|are you|doing)?[\s!?.,]*$/i
const THANKS = /^(thanks?|thank you|thx|ty|cool|nice|great|awesome|ok|okay)\b[\s!?.,]*$/i
// Questions about the assistant itself ("what model are you", "which provider is this chat") get the curated
// how-this-chat-works answer. Keyword search used to answer them with unrelated project cards.
const ABOUT_ASSISTANT = /\b(model|modle|llm|provider|powered by|what ai|which ai)\b/i
const ABOUT_ASSISTANT_SUBJECT = /\b(you|your|this|that|chat|bot|assistant|feature|behind|jovylle used|are)\b/i
const NOT_ABOUT_ASSISTANT = /\b(project|app|viewer|tool|repo|built|build|portfolio|post)\b/i
const LEAD_PROJECT_SLUG = 'project-factory'
const MIN_SCORE = 2 // one shared body word is not enough to call a document relevant

// Slash commands (/projects, /agents, ...) are exact, free replies built from site data. The home chat sends them
// from the icon buttons, so those buttons never cost a model call. Unknown commands fall through to /help.
const COMMAND = /^\/([a-z]+)\b/i
async function runCommand(name: string): Promise<Answer | null> {
  const L = (label: string, path: string) => ({ label, url: `${SITE_BASE}${path}` })
  const reply = (text: string, links: { label: string; url: string }[], extra: Block[] = []): Answer => ({
    answer: text, matched: true, sources: links.map((l) => ({ type: 'page', title: l.label, url: l.url })),
    blocks: [{ type: 'text', text }, ...extra, { type: 'links', links }],
  })
  switch (name) {
    case 'projects': {
      const catalog = await getCatalog()
      const picked = [...catalog.filter((c) => c.slug === LEAD_PROJECT_SLUG), ...catalog.filter((c) => c.slug !== LEAD_PROJECT_SLUG)].slice(0, 3)
      return reply('Here are a few projects to start with. Press play where there is a demo, or open the link and try it.', [L('All projects', '/highlights'), L('Personal projects', '/personal-projects')], picked.map(projectBlock))
    }
    case 'agents': {
      const roster: any = getRoster()
      const lines = (roster.groups || []).map((g: any) => `• ${g.title}: ${(g.agents || []).map((x: any) => x.name).join(', ')}`).join('\n')
      return reply(`These are the agents I work with, grouped by role:\n${lines}`, [L('Full roster', '/agents'), { label: 'MCP server', url: `${SITE_BASE}/mcp` }, { label: 'llms.txt', url: `${SITE_BASE}/llms.txt` }])
    }
    case 'solutions':
      return reply('I build AI agents, automations and MCP servers for real work. The AI & Solutions page lists what I can set up for you.', [L('AI & Solutions', '/highlights'), L('Contact', '/contact')])
    case 'contact':
      return reply('The fastest way to reach me is the contact page. LinkedIn and GitHub work too.', [L('Contact', '/contact'), { label: 'LinkedIn', url: getProfile().linkedin }, { label: 'GitHub', url: 'https://github.com/jovylle' }])
    case 'help':
    default:
      return reply('Ask me anything about my work, or use a command:\n• /projects: a few projects with demos\n• /agents: the agents I work with\n• /solutions: what I can build for you\n• /contact: how to reach me', [L('Contact', '/contact')])
  }
}

// loose: used when the AI model is unavailable. Accept weaker keyword matches (one shared word) and never return
// "no answer": fall back to the contact details, so the visitor always gets something useful.
// strict: used by the home chat. Only slash commands, greetings, curated FAQ entries and the assistant-about answer match; keyword
// search over site documents is skipped, so general questions go to the model instead of getting a loosely related profile snippet.
export async function answerQuestion(question: string, opts: { loose?: boolean; strict?: boolean } = {}): Promise<Answer> {
  const q = String(question || '').slice(0, MAX_QUESTION_CHARS).trim()
  const cmd = COMMAND.exec(q)
  if (cmd && q.length <= 20) return (await runCommand(cmd[1].toLowerCase()))!
  if (q.length <= 40 && (GREETING.test(q) || /\b(you there|are you there|what('?s| is| are) (you|u) doing)\b/i.test(q))) {
    const text = `Hey! This is a small experiment: an assistant that lives on Jovylle's site. Ask it anything, or try:\n${SUGGESTIONS.slice(0, 3).map((x) => '• ' + x).join('\n')}`
    return { answer: text, matched: true, sources: [], blocks: [{ type: 'text', text }] }
  }
  if (q.length <= 140 && ABOUT_ASSISTANT.test(q) && ABOUT_ASSISTANT_SUBJECT.test(q) && !NOT_ABOUT_ASSISTANT.test(q)) {
    const entry = getFaq().find((f) => f.id === 'how-this-chat-works')
    if (entry) return faqResponse(entry, await getCatalog())
  }
  if (q.length <= 40 && THANKS.test(q)) {
    const text = 'You are welcome. Ask anything else about my work, or use the contact page to reach me.'
    return { answer: text, matched: true, sources: [], blocks: [{ type: 'text', text }] }
  }
  const qTokens = [...new Set(tokens(q))]
  if (!qTokens.length) {
    // Questions made only of filler words ("who are you?") can still equal a curated FAQ question.
    const exact = bestFaq([], q)
    if (exact) return faqResponse(exact, await getCatalog())
    return { answer: `Ask me about my work, skills, projects or how to reach me. For example: ${SUGGESTIONS.slice(0, 3).join(' / ')}`, matched: false, sources: [], blocks: [] }
  }

  const catalog = await getCatalog()

  // Tier 1: curated FAQ. A strong match returns the written answer, so no search and no model call.
  const faq = bestFaq(qTokens, q)
  if (faq) return faqResponse(faq, catalog)
  if (opts.strict && !OPEN_ENDED_RE.test(q)) return { answer: '', matched: false, sources: [], blocks: [] }

  // "Show me something cool" has no topic: do not rank projects by the filler words in it, show the lead project.
  const OPEN_ENDED = OPEN_ENDED_RE.test(q)
  const ranked = OPEN_ENDED ? [] : catalog.map((p) => ({ p, score: scoreProject(p, qTokens) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score)

  if (DEMO_INTENT.test(q)) {
    // Demo tool: matching projects first, then projects that have a video, then the top projects.
    const picked: CatalogProject[] = []
    // "a sample project" asks for one; "demos" asks for a few.
    const maxCards = /\b(sample|example)\s+project\b|\ba\s+(project|demo)\b|\b(something|anything) (cool|fun|interesting)\b|\bsurprise me\b/i.test(q) ? 1 : 2
    // Open-ended asks start with the lead project (edit LEAD_PROJECT_SLUG), then fall back to the usual order.
    const lead = OPEN_ENDED ? catalog.filter((c) => c.slug === LEAD_PROJECT_SLUG) : []
    for (const p of [...lead, ...ranked.map((x) => x.p), ...catalog.filter((c) => c.media.some((m) => m.kind !== 'image' && !m.placeholder)), ...catalog]) {
      if (picked.length < maxCards && !picked.some((x) => x.slug === p.slug)) picked.push(p)
    }
    // Put the ones with a playable video first, keeping match order inside each group.
    const hasVideo = (p: CatalogProject) => p.media.some((m) => m.kind !== 'image' && !m.placeholder)
    picked.sort((a, b) => Number(hasVideo(b)) - Number(hasVideo(a)))
    const withVideo = picked.filter(hasVideo).length
    const intro = withVideo
      ? 'Here is one to start with. Press play to watch the demo, or open the link and try it yourself.'
      : 'Here is one to start with. There is no demo video yet, so the card links straight to the live app or repo. Go poke at it.'
    return {
      answer: `${intro}\n\n${picked.map((p) => `${p.title}: ${p.links[0]?.url || ''}`).join('\n')}`,
      matched: true,
      sources: picked.map((p) => ({ type: 'project', title: p.title, url: p.links[0]?.url })),
      blocks: [{ type: 'text', text: intro }, ...picked.map(projectBlock)],
    }
  }

  const allDocs = await buildDocs()
  // A word that appears in many documents ("jovylle", "ai", "project") says little about what the visitor wants. Of the
  // informative words in the question, a document must contain at least half, unless a topic boost below applies.
  // Otherwise one shared word is enough to return an unrelated post. Words found in no document count as missing.
  const docTokens = allDocs.map((d) => new Set([...tokens(d.title), ...tokens(d.text)]))
  const df = new Map<string, number>()
  for (const set of docTokens) for (const t of set) df.set(t, (df.get(t) || 0) + 1)
  const informative = qTokens.filter((t) => (df.get(t) || 0) / allDocs.length <= 0.12)
  const scored = allDocs
    .map((d, i) => {
      const title = new Set(tokens(d.title))
      const body = new Set(tokens(d.text))
      let score = 0
      for (const t of qTokens) score += (title.has(t) ? 3 : 0) + (body.has(t) ? 1 : 0)
      // Questions like "how do I reach you" have no word in common with the contact doc, so nudge it.
      if (d.type === 'contact' && /\b(contact|reach|hire|email|message|talk|linkedin)\b/i.test(q)) score += 5
      if (d.type === 'skills' && /\b(tech|technology|technologies|stack|skills?|tools?|languages?|frameworks?)\b/i.test(q)) score += 5
      if (d.type === 'agents' && /\b(mcp|agent|agents|llms)\b/i.test(q)) score += 2
      if (d.type === 'work' && /\b(experience|career|job|jobs|worked|history|employer|employers|company|companies)\b/i.test(q)) score += 5
      const boosted = score > qTokens.reduce((n, t) => n + (title.has(t) ? 3 : 0) + (body.has(t) ? 1 : 0), 0)
      if (!opts.loose && !boosted && informative.length) {
        const covered = informative.filter((t) => docTokens[i].has(t)).length
        if (covered / informative.length < 0.5) score = 0
      }
      return { d, score }
    })
    .filter((x) => x.score >= (opts.loose ? 1 : MIN_SCORE))
    .sort((x, y) => y.score - x.score)

  if (!scored.length) {
    // Shows up in Cloudflare function logs. Use it to decide which questions to add to public/data/faq.json.
    console.log('ask:unmatched', q)
    if (opts.loose) {
      const text = `I couldn't find that in my site data. The fastest way to reach me is the contact page, or ask about my projects, skills or work history.`
      return { answer: text, matched: true, sources: [{ type: 'page', title: 'Contact', url: `${SITE_BASE}/contact/` }], blocks: [{ type: 'text', text }, { type: 'links', links: [{ label: 'Contact', url: `${SITE_BASE}/contact/` }, { label: 'GitHub', url: 'https://github.com/jovylle' }] }] }
    }
    return { answer: `I don't have an answer for that in my site data. Try: ${SUGGESTIONS.join(' / ')}`, matched: false, sources: [], blocks: [] }
  }

  const top: Doc[] = []
  const limit = /\b(tech|technology|technologies|stack|skills?|languages?|frameworks?)\b/i.test(q) ? 5 : 3
  for (const { d } of scored) {
    if (top.length < limit && !top.some((t) => t.type === d.type && t.title === d.title) && !(d.type === 'page' && top.some((t) => t.url === d.url))) top.push(d)
  }
  const text = top.map((d) => `${d.title}: ${d.text}`.trim()).join('\n\n')
  // Project cards for strong project matches (a title or tech hit), so "what did you build with X" shows links.
  const cards = ranked.filter((x) => x.score >= 3).slice(0, 2).map((x) => projectBlock(x.p))
  return {
    answer: text,
    matched: true,
    sources: top.map((d) => ({ type: d.type, title: d.title, url: d.url })),
    blocks: [{ type: 'text', text }, ...cards],
  }
}
