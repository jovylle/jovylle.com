
// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  app: {
    head: {
      title: "Jovylle Bermudez — Full-stack developer and software consultant in Cebu, Philippines",
      meta: [
        {
          name: "description",
          content:
            "Jovylle Bermudez is a freelance full-stack web developer and software consultant in Cebu, Philippines. PHP, Laravel, Python, Ruby, Go, Rust, JavaScript and AI agents. Nine years of experience. Ask this site anything.",
        },
        { name: "msvalidate.01", content: "730A7E1932CBB94A30E7951D1C96B120" },
        {
          name: "keywords",
          content:
            "web developer Cebu, freelance web developer Philippines, full stack developer Cebu, software engineer Cebu, software consultant Philippines, Laravel developer Cebu, PHP developer Philippines, Python developer Philippines, Ruby developer Philippines, Go developer Philippines, Rust developer Philippines, AI engineer Cebu, MCP server developer, Jovylle Bermudez",
        },
        {
          property: "og:title",
          content: "Jovylle Bermudez — Full-stack developer and software consultant in Cebu, Philippines",
        },
        {
          property: "og:description",
          content:
            "Freelance full-stack developer and software consultant in Cebu, Philippines. PHP, Laravel, Python, Ruby, Go, Rust, JavaScript, plus AI agents and MCP servers.",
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
          content: "Jovylle Bermudez, full-stack developer and software consultant in Cebu",
        },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "Jovylle Bermudez — Full-stack developer and software consultant in Cebu, Philippines" },
        {
          name: "twitter:description",
          content:
            "Freelance full-stack developer and software consultant in Cebu, Philippines. PHP, Laravel, Python, Ruby, Go, Rust, JavaScript, plus AI agents and MCP servers.",
        },
        { name: "twitter:image", content: "https://jovylle.com/og-default.png" },
      ],
      script: [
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
            jobTitle: "Full-stack Developer and Software Consultant",
            description:
              "Freelance full-stack web developer and software consultant in Cebu, Philippines. Builds web apps, APIs and AI agent systems in PHP and Laravel, Python, Ruby, Go, Rust and JavaScript, with nine years of full-stack experience.",
            url: "https://jovylle.com",
            image: "https://jovylle.com/og-default.png",
            knowsAbout: [
              "Web development",
              "Full-stack development",
              "Software consulting",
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
        "/personal-projects",
        "/ecosystem",
        "/contact",
        "/services",
        "/game",
        "/resume",
        "/agents",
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
