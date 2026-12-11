// Model tools that produce visual blocks for the home chat thread (used by server/utils/toolLoop.ts).
// Tools: show_projects (project cards from the site catalog), show_media (the catalog's own media only, never
// arbitrary URLs) and explain (a steps / comparison / flow card). Each tool pushes typed blocks into the caller's
// collector and returns only a short plain-text note to the model. Blocks are JSON, never HTML. The server
// validates and clamps them the same way components/home/ExplainCard.vue does, so keep EXPLAIN_ICONS in sync with the
// icon names in that file. Unknown icons are dropped. The collector holds at most MAX_BLOCKS blocks per request.
// Block shapes: type Block in server/utils/answer.ts. These tools never write, send or spend anything.
import { getCatalog, type CatalogProject, type MediaItem } from './agentSite'
import { projectBlock, type Block } from './answer'

export const MAX_BLOCKS = 6
const EXPLAIN_ICONS = new Set(['inbox', 'shield', 'cpu', 'globe', 'code', 'database', 'rocket', 'check', 'layers', 'zap', 'search', 'file', 'user', 'cloud'])
const TEMPLATES = new Set(['steps', 'comparison', 'flow'])

export const RICH_TOOLS = [
  {
    name: 'show_projects',
    description: 'Show up to 3 project cards (title, description, tech, links, demo media) in the chat. Pass slugs of projects, or a topic word such as "vue" or "chatbot".',
    inputSchema: { type: 'object', properties: { slugs: { type: 'array', items: { type: 'string' } }, topic: { type: 'string' } } },
  },
  {
    name: 'show_media',
    description: 'Show demo images or videos from Jovylle\'s projects in the chat. Pass the project slug, or a topic word. Only site media can be shown.',
    inputSchema: { type: 'object', properties: { slug: { type: 'string' }, topic: { type: 'string' } } },
  },
  {
    name: 'explain',
    description: 'Show a visual explainer card in the chat for any topic (not only Jovylle). template: steps (ordered), comparison (2-3 columns with points) or flow (boxes with arrows, 2-5 items). Max 8 items, short text.',
    inputSchema: {
      type: 'object',
      properties: {
        template: { type: 'string', enum: ['steps', 'comparison', 'flow'] },
        title: { type: 'string' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              icon: { type: 'string', enum: [...EXPLAIN_ICONS] },
              title: { type: 'string' },
              text: { type: 'string' },
              points: { type: 'array', items: { type: 'string' } },
            },
            required: ['title'],
          },
        },
      },
      required: ['template', 'title', 'items'],
    },
  },
]

export const RICH_TOOL_NAMES = new Set(RICH_TOOLS.map((t) => t.name))

const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')

function matchProjects(catalog: CatalogProject[], args: Record<string, any>): CatalogProject[] {
  const slugs = Array.isArray(args.slugs) ? args.slugs.map((s) => str(s, 80).toLowerCase()).filter(Boolean) : []
  const byslug = slugs.map((s) => catalog.find((c) => c.slug.toLowerCase() === s)).filter(Boolean) as CatalogProject[]
  if (byslug.length) return byslug
  const topic = str(args.topic ?? args.slug, 80).toLowerCase()
  if (!topic) return []
  const exact = catalog.find((c) => c.slug.toLowerCase() === topic)
  if (exact) return [exact]
  const hay = (c: CatalogProject) => `${c.title} ${c.tech.join(' ')} ${c.description}`.toLowerCase()
  return catalog.filter((c) => hay(c).includes(topic))
}

function cleanExplain(raw: Record<string, any>): Block | null {
  // Some models send `steps: ["text", ...]` instead of `items` and leave out the template. Accept that as a steps card.
  const args = Array.isArray(raw.items) ? raw : Array.isArray(raw.steps) ? { ...raw, template: raw.template || 'steps', items: raw.steps.map((x: unknown) => (typeof x === 'string' ? { title: x } : x)) } : raw
  if (!TEMPLATES.has(args.template)) return null
  const items = (Array.isArray(args.items) ? args.items : []).slice(0, 8).map((it: any) => ({
    ...(EXPLAIN_ICONS.has(it?.icon) ? { icon: it.icon as string } : {}),
    title: str(it?.title, 60),
    text: str(it?.text, 160),
    points: (Array.isArray(it?.points) ? it.points : []).slice(0, 5).map((p: unknown) => str(p, 80)).filter(Boolean),
  })).filter((it: { title: string }) => it.title)
  if (items.length < 2) return null
  return { type: 'explain', template: args.template, title: str(args.title, 80), items }
}

// Runs one rich tool. Returns the plain-text note for the model. Blocks go into `blocks`.
export async function runRichTool(name: string, args: Record<string, any>, blocks: Block[]): Promise<string> {
  const room = MAX_BLOCKS - blocks.length
  if (room <= 0) return 'Enough visuals are already shown. Answer in text.'
  if (name === 'explain') {
    const block = cleanExplain(args)
    if (!block) return 'Invalid explainer: needs template steps|comparison|flow, a title, and at least 2 items with titles.'
    blocks.push(block)
    return 'The explainer card is now shown to the visitor. Do not repeat its content in full.'
  }
  const catalog = await getCatalog()
  const hits = matchProjects(catalog, args)
  if (!hits.length) return `No project matched. Valid slugs: ${catalog.map((c) => c.slug).join(', ')}`
  if (name === 'show_projects') {
    const shown = hits.filter((p) => !blocks.some((b) => b.type === 'project' && b.slug === p.slug)).slice(0, Math.min(3, room))
    for (const p of shown) blocks.push(projectBlock(p))
    return shown.length ? `Project cards are now shown: ${shown.map((p) => p.title).join(', ')}. Do not repeat their details in full.` : 'Those projects are already shown.'
  }
  // show_media: only real (non-placeholder) media items from the catalog, at most 4.
  const items: MediaItem[] = hits.flatMap((p) => p.media).filter((m) => !m.placeholder).slice(0, 4)
  if (!items.length) return 'These projects have no demo media. Use show_projects instead.'
  blocks.push({ type: 'media', items })
  return `${items.length} media item(s) are now shown to the visitor.`
}
