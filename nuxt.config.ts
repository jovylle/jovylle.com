
// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  app: {
    head: {
      title: "Jovylle Bermudez — Full-stack software engineer in Cebu, Philippines",
      meta: [
        {
          name: "description",
          content:
            "Jovylle Bermudez is a full-stack software engineer in Cebu, Philippines. PHP, Laravel, Python, Ruby, Go, Rust and JavaScript. Focused on AI enablement: builds AI tools and workflows that make people faster, including RAG chatbots, MCP servers and AI agents. Ask this site anything.",
        },
        { name: "msvalidate.01", content: "730A7E1932CBB94A30E7951D1C96B120" },
        {
          name: "keywords",
          content:
            "full stack developer Cebu, AI enablement Cebu, RAG chatbot developer Cebu, MCP server developer Philippines, Laravel developer Cebu, PHP developer Philippines, Python developer Philippines, Ruby developer Philippines, Go developer Philippines, Rust developer Philippines, AI engineer Cebu, MCP server developer, Jovylle Bermudez",
        },
        {
          property: "og:title",
          content: "Jovylle Bermudez — Full-stack software engineer in Cebu, Philippines",
        },
        {
          property: "og:description",
          content:
            "Full-stack software engineer in Cebu, Philippines. PHP, Laravel, Python, Ruby, Go, Rust and JavaScript. Focused on AI enablement: RAG chatbots, MCP servers and AI agents.",
        },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Jovylle Bermudez" },
        { property: "og:url", content: "https://jovylle.com" },
        {
          property: "og:image",
          content: "https://jovylle.com/og-default.png",
        },
        {
          property: "og:image:width",
          content: "1200",
        },
        {
          property: "og:image:height",
          content: "630",
        },
        {
          property: "og:image:alt",
          content: "Jovylle Bermudez, full-stack software engineer in Cebu",
        },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "Jovylle Bermudez — Full-stack software engineer in Cebu, Philippines" },
        {
          name: "twitter:description",
          content:
            "Full-stack software engineer in Cebu, Philippines. PHP, Laravel, Python, Ruby, Go, Rust and JavaScript. Focused on AI enablement: RAG chatbots, MCP servers and AI agents.",
        },
        { name: "twitter:image", content: "https://jovylle.com/og-default.png" },
      ],
      script: [
        // Marks <html> as JS-capable before first paint so .jv-reveal elements never flash visible then hide (see assets/css/jv-design.css).
        { innerHTML: "document.documentElement.classList.add('jv-js')", tagPosition: "head" },
        {
          src: "https://cloud.umami.is/script.js",
          defer: true,
          "data-website-id": "2a85dd0e-ac8c-4745-8bad-5e8fc05c3d4a",
        },
        {
          type: "application/ld+json",
          // Basic structured data to help Google understand who you are
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Person",
            name: "Jovylle Bermudez",
            jobTitle: "Full-stack Software Engineer",
            description:
              "Full-stack software engineer in Cebu, Philippines with nine years of experience. PHP and Laravel, Python, Ruby, Go, Rust and JavaScript. Focuses on AI enablement: builds AI tools and workflows that make people faster, including RAG chatbots for web applications, MCP servers and AI agents, and uses AI tools to ship and review code faster.",
            url: "https://jovylle.com",
            image: "https://jovylle.com/og-default.png",
            knowsAbout: [
              "Web development",
              "AI enablement",
              "RAG chatbots",
              "AI-assisted code review",
              "AI tools for customer support",
              "Full-stack development",
              "PHP and Laravel",
              "Python",
              "Ruby and Ruby on Rails",
              "Go",
              "Rust",
              "REST and GraphQL API design",
              "AI agents and agent orchestration",
              "LLM integration (Claude, OpenAI)",
              "Model Context Protocol (MCP) servers",
              "Retrieval-augmented generation",
              "Autonomous delivery pipelines",
              "TypeScript, Node.js, React, Next.js",
              "AWS serverless (Lambda, DynamoDB, Bedrock)",
              "Full-stack web development",
            ],
            areaServed: [
              { "@type": "City", name: "Cebu City" },
              { "@type": "Country", name: "Philippines" },
            ],
            email: "mailto:me@jovylle.com",
            worksFor: {
              "@type": "Organization",
              name: "Jovylle Bermudez (Independent)",
            },
            sameAs: [
              "https://github.com/jovylle",
              "https://www.linkedin.com/in/jovylle/",
              "https://hub.jovylle.com",
            ],
            address: {
              "@type": "PostalAddress",
              addressLocality: "Cebu",
              addressRegion: "Central Visayas",
              addressCountry: "PH",
            },
          }),
        },
      ],
    },
  },
  devtools: { enabled: true },
  // Site-wide design layer (effects, background, dashed-card hover). See the header of assets/css/jv-design.css.
  css: ["~/assets/css/jv-design.css"],
  modules: ["@nuxtjs/tailwindcss", "@nuxt/content"],
  content: {
    highlight: {
      // Theme used in all color schemes.
      theme: {
        // Default theme (same as single string)
        default: "github-dark",
        // Theme used if `html.dark`
        dark: "github-dark-dimmed",
      },
      // preload: [
      //   "diff",
      //   "json",
      //   "js",
      //   "ts",
      //   "css",
      //   "shell",
      //   "html",
      //   "md",
      //   "javascript",
      // ],
    },
  },
  nitro: {
    preset: "cloudflare-pages",
    prerender: {
      crawlLinks: true,
      routes: [
        "/",
        // Trailing slash on purpose: the site links to these as "/x/", and crawlLinks would otherwise prerender both "/x" and
        // "/x/" into the same x/index.html at once. The two writes overlap and leave the tail of the longer page after </html>
        // (the Nuxt payload then shows up as text under the footer; seen on /personal-projects).
        "/personal-projects/",
        "/ecosystem/",
        "/contact/",
        "/services/",
        "/game",
        "/resume/",
        "/agents/",
        "/llms.txt",
        "/llms-full.txt",
        "/sitemap.xml",
        "/feed.xml",
      ],
      ignore: ["/private", "/private/**"],
    },
  },
  routeRules: {
    "/projects/2026-05-31-ecosystem-architecture": { redirect: "/ecosystem" },
    "/game": { ssr: false },
    "/parallax": { ssr: false },
    "/private": { prerender: false },
    "/private/**": { prerender: false },
    "/mcp": { prerender: false },
    "/sitemap.xml": { prerender: true },
    "/feed.xml": { prerender: true },
  },
  // routeRules: { // not sure with this
  //   // Homepage pre-rendered at build time
  //   "/": { prerender: true },
  //   "/projects": { prerender: true },
  //   // // Product page generated on-demand, revalidates in background
  //   // "/products/**": { swr: 3600 },
  //   // // Blog post generated on-demand once until next deploy
  //   // "/blog/**": { isr: true },
  //   // // Admin dashboard renders only on client-side
  //   // "/admin/**": { ssr: false },
  //   // // Add cors headers on API routes
  //   // "/api/**": { cors: true },
  //   // // Redirects legacy urls
  //   // "/old-page": { redirect: "/new-page" },
  // },
})
