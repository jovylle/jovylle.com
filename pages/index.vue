<!--
  Home page. This is the start of the chat console: the hero, the icon row and the chips are the "idle" state. Any button
  here, or the ask box, sends a message through window.JovylleInlineWidget.ask, and the widget then fills the screen as a
  chat (public/widget/embed-inline.js, console mode). The widget adds html.jv-console, which hides .home-stage below.
  Without JavaScript or before the widget loads, the buttons are normal links to the real pages.
-->
<template>
  <div class="home-stage space-y-5 lg:space-y-8 max-w-[1280px] mx-auto">
    <section class="flex_center pt-4">
      <div class="container mx-auto block lg:flex_center">
        <!-- <div class="px-10 md:px-10">
          <img
            class="rounded-2xl max-h-[500px] my_hover"
            style="margin: auto 0"
            src="/me_face-500px-height-min.jpg"
            alt="programmer person"
          />
        </div> -->
        <div class="px-5 pt-10 pb-6 sm:px-10 flex items-center flex-col text-center gap-3">
          <h1 class="text-3xl sm:text-4xl font-semibold uppercase my_hover my-0">
            It's me, Jovylle
          </h1>
          <p class="text-xl dark:text-ternary-light max-w-[460px] mt-3">I build AI agents that do real work</p>
          <p class="text-sm text-gray-600 dark:text-gray-400 max-w-[400px]">
            LLM agents, MCP servers, and the plumbing that keeps them running. This page talks back, so try it.
          </p>
          <HomeIconLinks class="mt-5" />
          <form class="home-ask" @submit.prevent="submit">
            <input v-model="q" class="home-ask__input" type="text" maxlength="300" placeholder="Ask anything, or type /help" aria-label="Ask this site anything" autocomplete="off" />
            <button class="home-ask__send" type="submit" :disabled="!q.trim()">Ask</button>
          </form>
        </div>
      </div>
    </section>

    <section class="pb-12">
      <AskChips />
    </section>
  </div>
</template>
<script setup>
  import { ref } from 'vue'
  const q = ref('')
  async function submit() {
    const text = q.value.trim()
    if (!text) return
    for (let i = 0; i < 20 && !window.JovylleInlineWidget; i++) await new Promise((r) => setTimeout(r, 200))
    window.JovylleInlineWidget?.ask(text)
    q.value = ''
  }

  // const { data } = await $fetch(
  //   'https://jojostrapibackend.herokuapp.com/api/items'
  // );

  // console.log(data);
  // console.log('data');

  // this one is gubot response
  // const { data: mymystrapi } = await useFetch('https://jojostrapibackend.herokuapp.com/api/items',{pick:['data']})
  // console.log(mymystrapi)
  // console.log("mymystrapi")

  let strapi = {};
  // data.forEach((item) => {
  //   strapi[item.attributes.key] = item.attributes.value;
  // });

  // const ressmystrapi = await $fetch('/api/mystrapi');
  // const ress = await $fetch('/api/hello');
  // console.log(ressmystrapi);
  // console.log(ress);
  // console.log('server apis');

</script>
<style>
html.jv-console .home-stage { display: none; }
</style>
<style scoped>
.home-ask { display: flex; gap: 0.5rem; width: min(34rem, calc(100vw - 3rem)); margin-top: 1.25rem; padding: 0.4rem; border: 1px solid #cbd2da; border-radius: 999px; }
.home-ask:focus-within { border-color: #7395ae; }
.home-ask__input { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; padding: 0.4rem 0.9rem; font-size: 0.95rem; color: inherit; letter-spacing: 0.01em; }
.home-ask__send { border: 0; border-radius: 999px; padding: 0.4rem 1.1rem; font-size: 0.85rem; background: #0d2438; color: #fff; cursor: pointer; }
.home-ask__send:disabled { opacity: 0.45; cursor: default; }
.dark .home-ask { border-color: #3c5a76; }
.dark .home-ask__send { background: #7395ae; color: #0d2438; }
.home-link { text-decoration: underline; text-decoration-style: dashed; text-decoration-thickness: 1px; text-underline-offset: 4px; text-decoration-color: #9ca3af; }
.home-link:hover { text-decoration-color: currentColor; }
</style>
