// /llms-full.txt: the profile, highlights, posts and agent activity as a single markdown document.
import { defineEventHandler, setHeader } from 'h3'
import { SITE_BASE, getHighlights, getPosts, toMarkdownActivity, toMarkdownHighlights, toMarkdownProfile } from '../utils/agentSite'

export default defineEventHandler(async (event) => {
  setHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  setHeader(event, 'Access-Control-Allow-Origin', '*')

  const [highlights, posts] = await Promise.all([getHighlights(), getPosts()])
  return [
    toMarkdownProfile(),
    '',
    '## Projects and solutions',
    toMarkdownHighlights(highlights),
    '',
    '## Recent posts',
    ...(posts.length ? posts.map((p) => `- [${p.title}](${p.url}) (${String(p.date).slice(0, 10)}): ${p.excerpt}`) : ['None available.']),
    '',
    '## Agent activity',
    toMarkdownActivity(),
    '',
    `Source: ${SITE_BASE}`,
    '',
  ].join('\n')
})
