<!--
  Home page, below the fold (idle only; pages/index.vue hides it once a chat thread starts). A short teaser of what the other pages hold,
  so the home page is not just a chat box: skills, the career in four notes, six experiments, a tech marquee and a contact call.
  Everything is static copy in this file (no fetch), so it renders in the prerendered HTML and never fails. The long versions stay on
  /highlights/, /personal-projects/ and /services/. When those change in a big way, update the arrays below by hand.
  Look: the site's dashed borders and tokens (assets/css/jv-design.css). Micro details, each with its job:
    .jv-eyebrow          mono section label with a dash-dot leader, numbered 01..04
    .card + .jv-ticks    dashed card whose corner crosshair ticks slide out on hover; the card also lifts and gets an offset shadow
    .chip                dashed pill that fills teal on hover
    .tl                  highlights timeline: a dashed spine, a node per item that fills and glows when the item scrolls in
    .exp                 experiment cards: number, year, tags; a teal arrow slides in on hover
    .marquee             tech names scrolling slowly between two dash-dot rules; pauses on hover
    .cta                 closing box; the dashed border marches (jv-ants) when the box is hovered or the button has focus
  Reveal on scroll comes from .jv-reveal (plugins/jv-fx.client.ts). Reduced motion turns the marquee and the animations off.
-->
<template>
  <div class="more">
    <section class="block" aria-labelledby="m-skills">
      <p class="jv-eyebrow jv-reveal">01 / Skills</p>
      <h2 id="m-skills" class="h jv-reveal">What I work with</h2>
      <div class="grid skills">
        <article v-for="(g, i) in skills" :key="g.name" class="card jv-ticks jv-reveal" :style="{ '--jv-d': i * 70 + 'ms' }">
          <h3>{{ g.name }}</h3>
          <div class="chips"><span v-for="x in g.items" :key="x" class="chip">{{ x }}</span></div>
        </article>
      </div>
    </section>

    <div class="marquee" aria-hidden="true">
      <div class="marquee__track"><span v-for="(w, i) in [...marquee, ...marquee]" :key="i">{{ w }}<b>/</b></span></div>
    </div>

    <section class="block" aria-labelledby="m-notes">
      <p class="jv-eyebrow jv-reveal">02 / Highlights</p>
      <h2 id="m-notes" class="h jv-reveal">The short version of the work</h2>
      <ol class="tl">
        <li v-for="n in notes" :key="n.t" class="jv-reveal">
          <span class="tl__year">{{ n.y }}</span>
          <h3>{{ n.t }}</h3>
          <p>{{ n.d }}</p>
        </li>
      </ol>
      <NuxtLink to="/highlights/" class="more-link jv-reveal">All highlights <span aria-hidden="true">→</span></NuxtLink>
    </section>

    <section class="block" aria-labelledby="m-exp">
      <p class="jv-eyebrow jv-reveal">03 / Experiments</p>
      <h2 id="m-exp" class="h jv-reveal">Things I built to find out</h2>
      <div class="grid exps">
        <NuxtLink v-for="(e, i) in exps" :key="e.t" to="/personal-projects/" class="exp card jv-reveal" :style="{ '--jv-d': (i % 3) * 80 + 'ms' }">
          <span class="exp__n">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="exp__y">{{ e.y }}</span>
          <h3>{{ e.t }}</h3>
          <p>{{ e.d }}</p>
          <span class="chips"><span v-for="x in e.tech" :key="x" class="chip chip--sm">{{ x }}</span></span>
          <span class="exp__go" aria-hidden="true">→</span>
        </NuxtLink>
      </div>
      <NuxtLink to="/personal-projects/" class="more-link jv-reveal">All projects <span aria-hidden="true">→</span></NuxtLink>
    </section>

    <section class="cta jv-ants jv-reveal" aria-labelledby="m-cta">
      <p class="jv-eyebrow">04 / Say hi</p>
      <h2 id="m-cta" class="h">Got something to build?</h2>
      <p class="cta__p">Web apps, APIs, RAG chatbots, MCP servers or agents. Send a note and I will reply.</p>
      <NuxtLink to="/contact/" class="btn" data-magnetic>Get in touch <span aria-hidden="true">→</span></NuxtLink>
    </section>
  </div>
</template>

<script setup>
const skills = [
  { name: 'Languages', items: ['TypeScript', 'JavaScript (ES6+)', 'PHP', 'Python', 'Java', 'Ruby', 'HTML', 'CSS'] },
  { name: 'Frontend', items: ['Vue 3', 'Nuxt', 'React', 'TailwindCSS', 'GSAP', 'Storybook', 'Vite'] },
  { name: 'Backend & data', items: ['Node.js', 'Express', 'Laravel', 'MySQL', 'DynamoDB', 'REST', 'GraphQL'] },
  { name: 'Cloud & edge', items: ['Cloudflare Workers / Pages', 'AWS Lambda', 'AWS Bedrock', 'Amazon S3', 'Netlify', 'Vercel'] },
  { name: 'AI & agents', items: ['RAG', 'MCP servers', 'Claude Code', 'OpenCode', 'OpenAI API', 'Anthropic API', 'n8n'] },
  { name: 'Working style', items: ['Code reviews', 'Mentorship', 'UI/UX collaboration', 'Web performance', 'SEO'] },
]
const marquee = ['Vue', 'Nuxt', 'React', 'TypeScript', 'Node.js', 'Cloudflare', 'MCP', 'RAG', 'Laravel', 'Tailwind', 'AWS', 'Agents']
const notes = [
  { y: '2025–2026', t: 'Agents and MCP', d: 'A daily coding-agent workflow across several models, wired through MCP servers into real routines.' },
  { y: '2024–2026', t: 'AI and RAG in production', d: 'Nuxt and OpenAI chatbots, n8n automations, and a RAG stack on AWS Bedrock with S3 as the knowledge base.' },
  { y: '2020–2026', t: 'Frontend systems', d: 'Vue 3, Nuxt and React portals, dashboards and realtime game tools, shipped on Cloudflare Pages and Netlify.' },
  { y: '2016–2026', t: 'Backend and full stack', d: 'Laravel and MySQL systems with payments, Node services, Lambda functions and DynamoDB stores.' },
]
const exps = [
  { y: '2026', t: 'Project Factory', d: 'An AI pipeline that builds small web apps from spec to deployed with no hand-written code.', tech: ['React', 'Vite', 'Cloudflare'] },
  { y: '2026', t: 'AI Lab', d: 'RAG over PDFs, a tool-calling agent and an eval dashboard, self-hosted at zero cost.', tech: ['Nuxt 3', 'FastAPI', 'Ollama'] },
  { y: '2026', t: 'MCP Test Bench', d: 'Test any MCP server in your browser: health, tool checks, CORS diagnosis.', tech: ['TypeScript', 'Vite'] },
  { y: '2026', t: 'Sunnyside World', d: 'Nineteen pixel-art browser games from one asset pack, no backend.', tech: ['Phaser 3', 'Vite'] },
  { y: '2026', t: 'Theme Lab', d: 'Thirty-four self-contained HTML skins that test what AI can reproduce from strict visual rules.', tech: ['HTML', 'CSS', 'JS'] },
  { y: '2025', t: 'Encrypted Git CMS', d: 'Git stores AES-256-GCM ciphertext; a Cloudflare Worker serves the public JSON.', tech: ['Node.js', 'Workers'] },
]
</script>

<style scoped>
.more { width: min(60rem, calc(100% - 2rem)); margin: 0 auto; padding: 2rem 0 4rem; letter-spacing: 0; }
.block { margin-top: 5.5rem; }
.h { margin: 0 0 1.75rem; font-size: clamp(1.6rem, 4vw, 2.3rem); line-height: 1.15; font-weight: 700; letter-spacing: -0.01em; }
.more p { padding: 0; }
.grid { display: grid; gap: 1.5rem 1.25rem; margin-bottom: 2rem; }
.skills { grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); }
.exps { grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); }

/* Card: dashed border, ticks from .jv-ticks, lift on hover */
.card {
  position: relative; display: block; padding: 1.25rem 1.25rem 1.35rem; border: 3px dashed var(--jv-line); border-radius: 8px; color: inherit; text-decoration: none;
  background: color-mix(in srgb, var(--jv-paper) 60%, transparent); backdrop-filter: blur(4px);
  transition: transform 0.3s var(--jv-ease), border-color 0.2s, box-shadow 0.3s var(--jv-ease);
}
.dark .card { background: color-mix(in srgb, #1e3851 60%, transparent); }
.card:hover { transform: translateY(-4px); border-color: var(--jv-teal); box-shadow: 7px 7px 0 -3px color-mix(in srgb, var(--jv-teal) 28%, transparent); }
.card h3 { margin: 0 0 0.75rem; font-size: 1.05rem; line-height: 1.25; font-weight: 700; }

.chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.chip {
  padding: 0.2rem 0.7rem; font: 500 0.75rem/1.3 var(--jv-mono); border: 2px dashed var(--jv-line); border-radius: 99px;
  transition: background-color 0.2s, color 0.2s, border-color 0.2s, transform 0.2s var(--jv-ease);
}
.chip:hover { background: var(--jv-teal); border-color: var(--jv-teal); color: #fff; transform: translateY(-2px) rotate(-1.5deg); }
.chip--sm { font-size: 0.68rem; padding: 0.1rem 0.55rem; }

/* Experiment card */
.exp { padding-top: 2.4rem; }
.exp__n { position: absolute; top: 0.75rem; left: 1.25rem; font: 700 0.72rem/1 var(--jv-mono); letter-spacing: 0.2em; color: var(--jv-teal); }
.exp__y { position: absolute; top: 0.75rem; right: 1.25rem; font: 500 0.72rem/1 var(--jv-mono); letter-spacing: 0.12em; opacity: 0.6; }
.exp p { margin: 0 0 0.9rem; font-size: 0.88rem; line-height: 1.5; opacity: 0.8; }
.exp__go { position: absolute; right: 1.1rem; bottom: 1rem; color: var(--jv-teal); font-weight: 700; opacity: 0; transform: translateX(-8px); transition: opacity 0.25s, transform 0.3s var(--jv-ease); }
.exp:hover .exp__go { opacity: 1; transform: none; }

/* Timeline */
.tl { list-style: none; margin: 0 0 1.5rem; padding: 0 0 0 2rem; position: relative; }
.tl::before { content: ""; position: absolute; left: 0.45rem; top: 0.5rem; bottom: 0.5rem; width: 3px; background: repeating-linear-gradient(0deg, var(--jv-steel) 0 8px, transparent 8px 13px); }
.tl li { position: relative; margin-bottom: 1.75rem; list-style: none; }
.tl li::before { content: ""; position: absolute; left: -2rem; top: 0.3rem; width: 14px; height: 14px; border-radius: 50%; border: 3px solid var(--jv-teal); background: var(--jv-paper); transition: background-color 0.5s 0.2s, box-shadow 0.5s 0.2s; }
.dark .tl li::before { background: #1e3851; }
.tl li.is-in::before { background: var(--jv-teal); box-shadow: 0 0 0 5px color-mix(in srgb, var(--jv-teal) 22%, transparent); }
.tl__year { display: block; font: 600 0.72rem/1 var(--jv-mono); letter-spacing: 0.16em; color: var(--jv-teal); margin-bottom: 0.35rem; }
.tl h3 { margin: 0 0 0.3rem; font-size: 1.15rem; font-weight: 700; }
.tl p { margin: 0; font-size: 0.92rem; line-height: 1.55; opacity: 0.8; max-width: 38rem; }

.more-link { display: inline-block; font: 600 0.82rem/1 var(--jv-mono); letter-spacing: 0.08em; color: inherit; text-decoration: none; padding: 0.55rem 0.9rem; border: 2px dashed var(--jv-line); border-radius: 4px; transition: border-color 0.2s, color 0.2s, transform 0.2s; }
.more-link span { display: inline-block; transition: transform 0.25s var(--jv-ease); }
.more-link:hover { border-color: var(--jv-teal); color: var(--jv-teal); }
.more-link:hover span { transform: translateX(4px); }

/* Marquee between two dash-dot rules */
.marquee { margin: 4.5rem calc(50% - 50vw) 0; overflow: hidden; padding: 0.9rem 0; position: relative; }
.marquee::before, .marquee::after { content: ""; position: absolute; left: 0; right: 0; height: 2px; background: repeating-linear-gradient(90deg, var(--jv-line) 0 12px, transparent 12px 17px, var(--jv-line) 17px 20px, transparent 20px 25px); }
.marquee::before { top: 0; }
.marquee::after { bottom: 0; }
.marquee__track { display: inline-flex; white-space: nowrap; animation: jv-marq 38s linear infinite; }
.marquee:hover .marquee__track { animation-play-state: paused; }
.marquee__track span { font: 600 1.05rem/1 var(--jv-mono); letter-spacing: 0.18em; text-transform: uppercase; padding-right: 1.6rem; opacity: 0.7; }
.marquee__track b { margin-left: 1.6rem; color: var(--jv-teal); font-weight: 400; }
@keyframes jv-marq { to { transform: translateX(-50%); } }

/* CTA */
.cta { margin-top: 6rem; padding: 2.5rem 1.5rem 2.75rem; text-align: center; border: 3px dashed var(--jv-line); border-radius: 12px; background: color-mix(in srgb, var(--jv-paper) 55%, transparent); }
.dark .cta { background: color-mix(in srgb, #1e3851 55%, transparent); }
.cta .jv-eyebrow { justify-content: center; }
.cta .jv-eyebrow::after { display: none; }
.cta__p { margin: 0 auto 1.5rem; max-width: 30rem; font-size: 0.98rem; opacity: 0.8; }
.btn { display: inline-flex; align-items: center; gap: 0.6rem; padding: 0.75rem 1.4rem; font-weight: 600; font-size: 0.95rem; text-decoration: none; border-radius: 4px; background: var(--jv-ink); color: #fff; transition: background-color 0.2s, box-shadow 0.25s, transform 0.15s; will-change: transform; }
.dark .btn { background: var(--jv-steel); color: var(--jv-ink); }
.btn:hover { background: var(--jv-teal); color: #fff; box-shadow: 5px 5px 0 -1px color-mix(in srgb, var(--jv-teal) 30%, transparent); }
.cta.jv-ants:hover::before { opacity: 1; }
.btn span { display: inline-block; transition: transform 0.25s var(--jv-ease); }
.btn:hover span { transform: translateX(4px); }

@media (prefers-reduced-motion: reduce) {
  .marquee__track { animation: none; }
  .card, .chip, .btn, .more-link, .exp__go { transition: none; }
}
</style>
