#!/usr/bin/env node
// Builds public/data/agent-activity.json, the data behind /agents, /llms-full.txt and the MCP tool get_agent_activity.
// Run from the repo root on a machine that has the repos checked out: `node scripts/agent-activity.mjs [--days 30]`.
// Privacy rule: commit subjects are published only for repos listed with public: true. Private repos
// contribute counts only, and their names never appear in the output. Do not add a private repo with public: true.
// Reads git history only. No network, no secrets.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const labDir = process.env.LAB_DIR || resolve(root, '..')
const daysArg = process.argv.indexOf('--days')
// Default is all history (10 years). Pass --days 30 for a recent window.
const days = daysArg > -1 ? Number(process.argv[daysArg + 1]) || 3650 : 3650
const CHART_DAYS = 90

// Public repos are listed by hand: only these may have commit subjects published. dir is relative to LAB_DIR.
// public: true means the repo is public on GitHub and safe to name. Do not add a private repo here.
const PUBLIC = [
  { dir: 'jovylle.com', url: 'https://github.com/jovylle/jovylle.com', description: 'This portfolio (Nuxt 3).' },
  {
    dir: 'agent-ask-notify-tooling',
    url: 'https://github.com/jovylle/agent-ask-notify-tooling',
    description: 'Popup and notification tools that let coding agents ask me questions.',
  },
  { dir: 'agent-bots', url: 'https://github.com/jovylle/agent-bots', description: 'Agent bot experiments.' },
]
// Every other git repo directly under LAB_DIR counts as private: counted, never named.
// Skipped: forks/ and _archive/ (other people's history), scratch/ (throwaway).
const SKIP = new Set(['forks', '_archive', 'scratch'])
const publicDirs = new Set(PUBLIC.map((r) => r.dir))
const discovered = readdirSync(labDir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !SKIP.has(e.name) && !publicDirs.has(e.name) && existsSync(resolve(labDir, e.name, '.git')))
  .map((e) => ({ dir: e.name }))
const REPOS = [...PUBLIC.map((r) => ({ ...r, public: true })), ...discovered]

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

const daily = new Map()
const monthly = new Map()
// Worktrees and clones share history, so a commit counts once however many checkouts contain it.
const seen = new Set()
const publicRepos = []
let privateRepos = 0
let privateCommits = 0
let totalCommits = 0

for (const repo of REPOS) {
  const cwd = resolve(labDir, repo.dir)
  if (!existsSync(cwd)) continue
  let out = ''
  try {
    out = git(cwd, ['log', '--all', `--since=${days} days ago`, '--no-merges', '--pretty=format:%H|%aI|%s'])
  } catch {
    continue
  }
  const commits = []
  for (const l of out.split('\n').filter(Boolean)) {
    const [hash, date, ...rest] = l.split('|')
    if (seen.has(hash)) continue
    seen.add(hash)
    commits.push({ date, subject: rest.join('|') })
  }
  if (!commits.length) continue
  totalCommits += commits.length
  for (const c of commits) {
    const day = c.date.slice(0, 10)
    daily.set(day, (daily.get(day) || 0) + 1)
    monthly.set(day.slice(0, 7), (monthly.get(day.slice(0, 7)) || 0) + 1)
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
  since: [...monthly.keys()].sort()[0] || null,
  note: 'Commits across repositories I build with coding agents. Private repositories are counted but never named.',
  totals: { commits: totalCommits, repos: publicRepos.length + privateRepos, publicRepos: publicRepos.length },
  privateSummary: { repos: privateRepos, commits: privateCommits },
  monthly: [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, commits]) => ({ month, commits })),
  daily: [...daily.entries()]
    .filter(([date]) => date >= new Date(Date.now() - CHART_DAYS * 864e5).toISOString().slice(0, 10))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, commits]) => ({ date, commits })),
  publicRepos: publicRepos.sort((a, b) => b.commits - a.commits),
}

writeFileSync(resolve(root, 'public/data/agent-activity.json'), JSON.stringify(result, null, 2) + '\n')
console.log(`agent-activity.json: ${totalCommits} commits, ${result.totals.repos} repos (${publicRepos.length} public), window ${days} days, since ${result.since}`)
