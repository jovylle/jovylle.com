<template>
  <div class="space-y-5 lg:space-y-8 max-w-[1280px] mx-auto">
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
          <div class="mt-4">
            <NuxtLink to="/contact/">
              <UiButton variant="primary">Get in touch</UiButton>
            </NuxtLink>
          </div>
          <!-- The site header is hidden on the home page, so these links are the way to the rest of the site. -->
          <nav aria-label="Explore" class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-base">
            <NuxtLink to="/highlights/" class="home-link">AI &amp; Solutions</NuxtLink>
            <NuxtLink to="/personal-projects/" class="home-link">Projects Archive</NuxtLink>
            <NuxtLink to="/agents/" class="home-link">Agents</NuxtLink>
            <a href="https://hub.jovylle.com" target="_blank" rel="noopener noreferrer" class="home-link">Blog &amp; Hub <span aria-hidden="true" class="text-xs opacity-60">↗</span></a>
            <a href="https://github.com/jovylle" target="_blank" rel="noopener noreferrer" class="home-link">GitHub <span aria-hidden="true" class="text-xs opacity-60">↗</span></a>
          </nav>
        </div>
      </div>
    </section>

    <section class="pb-12">
      <AskChips />
    </section>
  </div>
</template>
<script setup>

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
<style scoped>
.home-link { text-decoration: underline; text-decoration-style: dashed; text-decoration-thickness: 1px; text-underline-offset: 4px; text-decoration-color: #9ca3af; }
.home-link:hover { text-decoration-color: currentColor; }
</style>
