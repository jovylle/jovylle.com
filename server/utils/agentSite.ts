// Shared data for the agent-facing surfaces: /llms.txt, /llms-full.txt and /mcp.
// Everything here is public and read-only. Nothing here may read secrets, env vars or private repos.
// Profile, highlights, projects and posts are read from the content vault (content.jovylle.com) with a 5-minute cache.
// The JSON files in public/data/ are bundled at build time and used only as the fallback when the vault is unreachable.
// To change what agents see, edit the vault (static-encrypted-git-cms), not this module.
import resume from '../../public/data/resume.json'
import highlights from '../../public/data/highlights.json'
import faqData from '../../public/data/faq.json'
import demos from '../../public/data/project-demos.json'
import projectsSnapshot from '../../public/data/personal-projects.snapshot.json'
import roster from '../../public/data/agents-roster.json'

export const SITE_BASE = 'https://jovylle.com'
const BLOG_INDEX = 'https://content.jovylle.com/data/blogs/index.json'
const CDN_BASE = 'https://content.jovylle.com'
const PROJECTS_CDN = 'https://content.jovylle.com/data/personal-projects.json'
const HIGHLIGHTS_CDN = 'https://content.jovylle.com/data/highlights.json'
const RESUME_CDN = 'https://content.jovylle.com/data/resume.json'

export const PAGES = [
  { path: '/', title: 'Home', about: 'Landing page.' },
  { path: '/highlights', title: 'AI & Solutions', about: 'Technical problems solved and systems built.' },
  { path: '/personal-projects', title: 'Projects', about: 'Catalog of personal projects and tools.' },
  { path: '/agents', title: 'Agents', about: 'The AI agents I work with to plan, write, review and research, and a read-only MCP server for yours.' },
  { path: '/ecosystem', title: 'Ecosystem', about: 'How the projects connect as one platform.' },
  { path: '/services', title: 'Stack', about: 'What I build and the languages I use: PHP, Laravel, Python, Ruby, Go, Rust, JavaScript, AI enablement, RAG chatbots, MCP servers, AI agents.' },
  { path: '/resume', title: 'Resume', about: 'Experience, skills and education.' },
  { path: '/uses', title: 'Uses', about: 'Tools and setup.' },
  { path: '/contact', title: 'Contact', about: 'How to reach me.' },
]

type Json = Record<string, any>

// Profile, skills and timeline come from the content vault (RESUME_CDN) so a vault edit reaches /mcp, /llms.txt and the chat
// without a rebuild. public/data/resume.json is only the fallback, used when the vault is unreachable or returns the wrong shape.
// Cached in memory for 5 minutes, like highlights.
async function getResume(): Promise<Json> {
  const hit = cache.resume
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as Json
  let value: Json = resume as Json
  try {
    const remote: any = await $fetch(RESUME_CDN, { timeout: 4000 })
    if (remote && typeof remote === 'object' && remote.personal && remote.skills && Array.isArray(remote.timeline) && remote.timeline.length) value = remote
  } catch {
    // keep the bundled copy
  }
  cache.resume = { at: Date.now(), value }
  return value
}

export const getProfile = async (): Promise<Json> => {
  const r = await getResume()
  return { ...r.personal, summary: r.summary, skills: r.skills, education: r.education }
}

export const getTimeline = async (): Promise<any[]> => (await getResume()).timeline || []

export const getRoster = (): Json => roster as Json

// Highlights come from the content CDN so they stay current; the bundled copy is the fallback.
// Both CDN reads are cached in memory for 5 minutes so /mcp calls cannot hammer the CDN.
const TTL_MS = 5 * 60 * 1000
const cache: Record<string, { at: number; value: any }> = {}

export async function getHighlights(): Promise<any[]> {
  const hit = cache.highlights
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value
  let value: any[] = (highlights as Json).highlights || []
  try {
    const remote: any = await $fetch(HIGHLIGHTS_CDN, { timeout: 4000 })
    if (remote && Array.isArray(remote.highlights) && remote.highlights.length) value = remote.highlights
  } catch {
    // keep the bundled copy
  }
  cache.highlights = { at: Date.now(), value }
  return value
}

// Same filtering rules as server/routes/sitemap.xml.ts: drop drafts and private posts.
export async function getPosts(): Promise<any[]> {
  const hit = cache.posts
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value
  const value = await fetchPosts()
  cache.posts = { at: Date.now(), value }
  return value
}

async function fetchPosts(): Promise<any[]> {
  try {
    const data: any = await $fetch(BLOG_INDEX, { timeout: 4000 })
    const list = Array.isArray(data) ? data : data && Array.isArray(data.posts) ? data.posts : []
    return list
      .filter((p: any) => p && p.slug && p.date && p.excerpt && p.private !== true && (!p.status || p.status === 'published'))
      .map((p: any) => ({
        slug: p.slug,
        title: p.title,
        date: p.date,
        excerpt: p.excerpt,
        url: `https://hub.jovylle.com/posts/${p.slug}`,
      }))
  } catch {
    return []
  }
}

export async function toMarkdownProfile(): Promise<string> {
  const p = await getProfile()
  const lines = [
    `# ${p.name}`,
    `${p.title}. ${p.location}.`,
    '',
    ...(p.summary || []).map((s: string) => s),
    '',
    '## Skills',
    ...Object.entries(p.skills || {}).map(([k, v]) => `- ${k.replace(/_/g, ' ')}: ${(v as string[]).join(', ')}`),
  ]
  return lines.join('\n')
}

export function toMarkdownHighlights(items: any[]): string {
  return items
    .map((h) => {
      const links = (h.links || []).map((l: any) => `[${l.label}](${l.url})`).join(', ')
      return [`### ${h.title}`, `${h.tag || ''} ${h.year ? `(${h.year})` : ''}`.trim(), h.description, h.technologies?.length ? `Tech: ${h.technologies.join(', ')}` : '', links]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n\n')
}

export function toMarkdownRoster(): string {
  const r = getRoster()
  return [
    r.intro,
    '',
    ...(r.groups || []).flatMap((g: any) => [`### ${g.title}`, ...(g.agents || []).map((x: any) => `- ${x.name} (${x.model}): ${x.does}`), '']),
  ].join('\n')
}

export type MediaItem = { kind: 'image' | 'video' | 'youtube'; src: string; poster?: string; caption?: string; placeholder?: boolean }
export type CatalogProject = {
  slug: string
  title: string
  description: string
  tech: string[]
  thumbnail?: string
  links: { label: string; url: string }[]
  media: MediaItem[]
}
export type FaqEntry = { id: string; questions: string[]; keywords?: string[]; answer: string; links?: { label: string; url: string }[]; projects?: string[]; media?: MediaItem[] }
export const getFaq = (): FaqEntry[] => ((faqData as Json).faq || []) as FaqEntry[]

// Project text from GitHub can contain README HTML (for example a centered <img> banner). Strip tags and collapse whitespace so
// no markup reaches the chat, the widget or the MCP tools. An empty result means the project has no usable description.
const plainText = (v: unknown, max: number) =>
  String(v || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

// Public personal projects (content CDN, snapshot as fallback) joined with video demos from
// public/data/project-demos.json. Private and unpublished projects are dropped.
export async function getCatalog(): Promise<CatalogProject[]> {
  const hit = cache.catalog
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value
  let raw: any[] = (projectsSnapshot as Json).projects || []
  try {
    const remote: any = await $fetch(PROJECTS_CDN, { timeout: 4000 })
    if (remote && Array.isArray(remote.projects) && remote.projects.length) raw = remote.projects
  } catch {
    // keep the snapshot
  }
  const table = (demos as Json).demos || {}
  const value: CatalogProject[] = raw
    .filter((p) => p && p.slug && p.title && p.private !== true && (!p.status || p.status === 'published'))
    .sort((a, b) => (b.priority_score || 0) - (a.priority_score || 0))
    .map((p) => {
      const thumb = p.thumbnail ? (String(p.thumbnail).startsWith('/') ? `${CDN_BASE}${p.thumbnail}` : String(p.thumbnail)) : undefined
      return {
      slug: p.slug,
      title: plainText(p.title, 120) || p.slug,
      description: plainText(p.description, 400),
      tech: Array.isArray(p.tech) ? p.tech.slice(0, 8) : [],
      links: Array.isArray(p.links) ? p.links.filter((l: any) => l?.url).slice(0, 4) : p.repo ? [{ label: 'Open', url: p.repo }] : [],
      media: buildMedia(table[p.slug]?.media, thumb),
      }
    })
  cache.catalog = { at: Date.now(), value }
  return value
}

// Curated media first, then the project thumbnail as the last image. Only http(s) or site-relative sources pass.
function buildMedia(curated: any, thumb?: string): MediaItem[] {
  const ok = (m: any) => m && ['image', 'video', 'youtube'].includes(m.kind) && typeof m.src === 'string' && (m.kind === 'youtube' ? /^[\w-]{6,20}$/.test(m.src) : /^https?:\/\/|^\//.test(m.src))
  const items: MediaItem[] = (Array.isArray(curated) ? curated : []).filter(ok).slice(0, 8)
  if (thumb && !items.some((m) => m.src === thumb)) items.push({ kind: 'image', src: thumb })
  return items
}
