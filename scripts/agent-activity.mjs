#!/usr/bin/env node
// Builds public/data/agent-activity.json, the data behind /agents, /llms-full.txt and the MCP tool get_agent_activity.
// Run from the repo root on a machine that has the repos checked out: `node scripts/agent-activity.mjs [--days 30]`.
// Privacy rule: commit subjects are published only for repos listed with public: true. Private repos
// contribute counts only, and their names never appear in the output. Do not add a private repo with public: true.
// Reads git history only. No network, no secrets.
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const labDir = process.env.LAB_DIR || resolve(root, '..')
const daysArg = process.argv.indexOf('--days')
const days = daysArg > -1 ? Number(process.argv[daysArg + 1]) || 30 : 30

// dir is relative to LAB_DIR. public: true means the repo is public on GitHub and safe to name.
const REPOS = [
  { dir: 'jovylle.com', public: true, url: 'https://github.com/jovylle/jovylle.com', description: 'This portfolio (Nuxt 3).' },
  {
    dir: 'agent-ask-notify-tooling',
    public: true,
    url: 'https://github.com/jovylle/agent-ask-notify-tooling',
    description: 'Popup and notification tools that let coding agents ask me questions.',
  },
  { dir: 'agent-bots', public: true, url: 'https://github.com/jovylle/agent-bots', description: 'Agent bot experiments.' },
  { dir: 'online-harness-aws' },
  { dir: 'decision-bench' },
  { dir: 'micro-harness' },
  { dir: 'flow-forge' },
  { dir: 'static-encrypted-git-cms' },
  { dir: 'hub' },
]

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

const daily = new Map()
const publicRepos = []
let privateRepos = 0
let privateCommits = 0
let totalCommits = 0

for (const repo of REPOS) {
  const cwd = resolve(labDir, repo.dir)
  if (!existsSync(cwd)) continue
  let out = ''
  try {
    out = git(cwd, ['log', '--all', `--since=${days} days ago`, '--no-merges', '--pretty=format:%aI|%s'])
  } catch {
    continue
  }
  const commits = out.split('\n').filter(Boolean).map((l) => {
    const i = l.indexOf('|')
    return { date: l.slice(0, i), subject: l.slice(i + 1) }
  })
  if (!commits.length) continue
  totalCommits += commits.length
  for (const c of commits) {
    const day = c.date.slice(0, 10)
    daily.set(day, (daily.get(day) || 0) + 1)
  }
  if (repo.public) {
    publicRepos.push({
      name: repo.dir,
      url: repo.url,
      description: repo.description || '',
      commits: commits.length,
      lastCommit: commits.map((c) => c.date).sort().at(-1).slice(0, 10),
      recent: commits.slice(0, 8),
    })
  } else {
    privateRepos += 1
    privateCommits += commits.length
  }
}

const result = {
  generatedAt: new Date().toISOString(),
  windowDays: days,
  note: 'Commits across repositories I build with coding agents. Private repositories are counted but never named.',
  totals: { commits: totalCommits, repos: publicRepos.length + privateRepos, publicRepos: publicRepos.length },
  privateSummary: { repos: privateRepos, commits: privateCommits },
  daily: [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, commits]) => ({ date, commits })),
  publicRepos: publicRepos.sort((a, b) => b.commits - a.commits),
}

writeFileSync(resolve(root, 'public/data/agent-activity.json'), JSON.stringify(result, null, 2) + '\n')
console.log(`agent-activity.json: ${totalCommits} commits, ${result.totals.repos} repos (${publicRepos.length} public), last ${days} days`)
