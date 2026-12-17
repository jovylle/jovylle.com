<!--
  /services: plain-text description of what I do and for whom, so search engines and AI agents can match this site to
  queries like "freelance full-stack developer in Cebu". Keep it factual and server-rendered (no client-only content).
  Claims must match public/data/resume.json and the Person JSON-LD in nuxt.config.ts. No prices, no client names.
-->
<template>
  <div class="space-y-10 lg:space-y-20">
    <section class="flex_center py-8">
      <div class="container mx-auto flex flex-col space-y-10 px-6">
        <div class="w-full max-w-2xl text-left">
          <h1 class="!my-0 text-3xl font-semibold">Freelance full-stack developer and software consultant in Cebu, Philippines</h1>
          <p class="mt-4 text-base text-gray-700 dark:text-gray-300">
            I'm Jovylle Bermudez, a full-stack web developer and software consultant based in Cebu City, working with
            clients in the Philippines and remotely. I have nine years of full-stack experience. I build web applications,
            APIs and AI agent systems, and I take work from the first brief to a running production system.
          </p>
        </div>

        <div class="w-full max-w-2xl text-left">
          <h2 class="mb-4 text-2xl font-semibold">What I build</h2>
          <ul class="list-disc space-y-2 pl-6">
            <li>Web applications and business websites, front end and back end.</li>
            <li>REST APIs and integrations with third-party services.</li>
            <li>Laravel and PHP applications, including upgrades of existing apps.</li>
            <li>Back-end services in Python, Ruby, Go and Rust.</li>
            <li>AI agents, LLM features and MCP servers for existing products.</li>
            <li>AWS serverless back ends (Lambda, DynamoDB) and Cloudflare deployments.</li>
          </ul>
        </div>

        <div class="w-full max-w-2xl text-left">
          <h2 class="mb-4 text-2xl font-semibold">Languages and frameworks</h2>
          <p>
            PHP and Laravel, Python, Ruby, Go, Rust, JavaScript and TypeScript (Node.js, Vue, Nuxt, React, Next.js).
          </p>
        </div>

        <div class="w-full max-w-2xl text-left">
          <h2 class="mb-4 text-2xl font-semibold">Consulting</h2>
          <ul class="list-disc space-y-2 pl-6">
            <li>Architecture and technology choices for a new product.</li>
            <li>Code and system reviews, and a plan to fix what they find.</li>
            <li>Adding AI features to an existing application without a rewrite.</li>
            <li>Hands-on delivery when you need a developer, not only advice.</li>
          </ul>
        </div>

        <div class="w-full max-w-2xl text-left">
          <h2 class="mb-4 text-2xl font-semibold">How to work with me</h2>
          <p>
            Send a short description of what you need, your timeline and your current stack. I reply with questions or a
            proposed approach. Email
            <a href="mailto:me@jovylle.com" class="underline decoration-dashed underline-offset-4">me@jovylle.com</a>
            or use the <NuxtLink to="/contact" class="underline decoration-dashed underline-offset-4">contact page</NuxtLink>.
          </p>
          <p class="mt-4 text-sm text-gray-600 dark:text-gray-400">
            More about me: <NuxtLink to="/resume" class="underline decoration-dashed underline-offset-4">resume</NuxtLink>,
            <NuxtLink to="/personal-projects" class="underline decoration-dashed underline-offset-4">projects</NuxtLink>,
            <a href="https://github.com/jovylle" class="underline decoration-dashed underline-offset-4" target="_blank" rel="noopener noreferrer">GitHub</a>,
            <a href="https://www.linkedin.com/in/jovylle/" class="underline decoration-dashed underline-offset-4" target="_blank" rel="noopener noreferrer">LinkedIn</a>.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
useHead({
  title: 'Freelance Full-stack Developer and Software Consultant in Cebu | Jovylle Bermudez',
  meta: [
    {
      name: 'description',
      content:
        'Freelance full-stack developer and software consultant in Cebu, Philippines. PHP, Laravel, Python, Ruby, Go, Rust and JavaScript. Web apps, APIs, AI agents and MCP servers.'
    }
  ],
  link: [{ rel: 'canonical', href: 'https://jovylle.com/services' }]
});
</script>
