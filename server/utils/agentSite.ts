// Shared data for the agent-facing surfaces: /llms.txt, /llms-full.txt and /mcp.
// Everything here is public, read-only and bundled at build time from
// public/data/*.json. Nothing here may read secrets, env vars or private repos.
// To change what agents see, edit the JSON files, not this module.
import resume from '../../public/data/resume.json'
import highlights from '../../public/data/highlights.json'
import activity from '../../public/data/agent-activity.json'

export const SITE_BASE = 'https://jovylle.com'
const BLOG_INDEX = 'https://content.jovylle.com/data/blogs/index.json'
const HIGHLIGHTS_CDN = 'https://content.jovylle.com/data/highlights.json'

export const PAGES = [
  { path: '/', title: 'Home', about: 'Landing page.' },
  { path: '/highlights', title: 'AI & Solutions', about: 'Technical problems solved and systems built.' },
  { path: '/personal-projects', title: 'Projects', about: 'Catalog of personal projects and tools.' },
  { path: '/agents', title: 'Agents', about: 'Live feed of the work my coding agents and I ship.' },
  { path: '/impact', title: 'Impact', about: 'Outcomes and results.' },
  { path: '/ecosystem', title: 'Ecosystem', about: 'How the projects connect as one platform.' },
  { path: '/resume', title: 'Resume', about: 'Experience, skills and education.' },
  { path: '/uses', title: 'Uses', about: 'Tools and setup.' },
  { path: '/contact', title: 'Contact', about: 'How to reach me.' },
]

type Json = Record<string, any>

export const getProfile = (): Json => ({
  ...(resume as Json).personal,
  summary: (resume as Json).summary,
  skills: (resume as Json).skills,
  education: (resume as Json).education,
})

export const getTimeline = (): any[] => (resume as Json).timeline || []

export const getActivity = (): Json => activity as Json

// Highlights come from the content CDN so they stay current; the bundled copy is the fallback.
// Both CDN reads are cached in memory for 5 minutes so /mcp calls cannot hammer the CDN.
const TTL_MS = 5 * 60 * 1000
const cache: Record<string, { at: number; value: any[] }> = {}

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

export function toMarkdownProfile(): string {
  const p = getProfile()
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

export function toMarkdownActivity(): string {
  const a = getActivity()
  const lines = [
    `Generated ${a.generatedAt}. Window: last ${a.windowDays} days.`,
    `${a.totals?.commits ?? 0} commits across ${a.totals?.repos ?? 0} repositories (${a.totals?.publicRepos ?? 0} public).`,
    '',
    ...(a.publicRepos || []).flatMap((r: any) => [
      `### ${r.name}${r.url ? ` (${r.url})` : ''}`,
      r.description || '',
      `${r.commits} commits, last on ${r.lastCommit || 'n/a'}`,
      ...(r.recent || []).map((c: any) => `- ${c.date.slice(0, 10)} ${c.subject}`),
      '',
    ]),
  ]
  return lines.join('\n')
}
