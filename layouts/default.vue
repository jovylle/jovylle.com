<template>
  <div
    :class='" text-lg overflow-hidden flex flex-col tracking-wider " + (darkMode?"dark bg-ternary-dark":"bg-ternary-light ")'
    style="--accent:#9CA3AF;--divider:#E9ECEF;--divider-dark:#404040"
  >
    <h1 class="sr-only">Jovylle Bermudez</h1>
    <div class="container mx-auto px-4 max-w-6xl flex flex-col min-h-[100vh] text-primary-dark dark:text-primary-light">
      <header v-if="!isHomePage" class="site-header">
        <div class="site-header__inner">
          <NuxtLink to="/" class="brand" aria-label="Home">Home</NuxtLink>

          <nav class="site-nav" aria-label="Main">
            <NuxtLink
              v-for="item in navItems"
              :key="item.to"
              :to="item.to"
              class="nav-link"
              :class="{ 'nav-link--active': isNavActive(item.to) }"
            >
              {{ item.label }}
            </NuxtLink>
            <a
              class="nav-link nav-link--external"
              href="https://hub.jovylle.com"
              target="_blank"
              rel="noopener"
            >
              Blog &amp; Hub
              <span aria-hidden="true" class="nav-link__ext">↗</span>
            </a>
          </nav>

          <button
            type="button"
            class="menu-btn"
            aria-label="Toggle navigation menu"
            :aria-expanded="isMenuOpen"
            @click="isMenuOpen = !isMenuOpen"
          >
            <i v-if="isMenuOpen" class="bx bx-x" aria-hidden="true"></i>
            <i v-else class="bx bx-menu" aria-hidden="true"></i>
          </button>
        </div>

        <div class="mobile-nav" :class="{ 'mobile-nav--open': isMenuOpen }">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="mobile-nav__link"
            :class="{ 'mobile-nav__link--active': isNavActive(item.to) }"
            @click="closeMenu"
          >
            {{ item.label }}
          </NuxtLink>
          <a
            class="mobile-nav__link"
            href="https://hub.jovylle.com"
            target="_blank"
            rel="noopener"
            @click="closeMenu"
          >
            Blog &amp; Hub ↗
          </a>
          <NuxtLink
            to="/contact/"
            class="mobile-nav__link"
            :class="{ 'mobile-nav__link--active': isNavActive('/contact/') }"
            @click="closeMenu"
          >
            Contact
          </NuxtLink>
        </div>
      </header>
      <section class="flex-1">
        <slot />
      </section>
      <section class="footer-section w-[100%]">
        <div class="container mx-auto">
          <div
            class="pt-12 pb-10 flex-col sm:flex-row flex text-center justify-between"
          >
            <div class="my_hover">No Copyright © {{currentYear}}</div>
            <div v-if="!isHomePage" class="my_hover">
              <div class="">
                <DarkmodeBtn :toggleDarkMode="toggleDarkMode" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <div id="embedded-quick-menu"></div>
  </div>
</template>

<script>
// Global layout for every page (Options API). Read before editing.
//
// /home special case: isHomePage (below) is true for "/" and "/home". The site header
// (v-if="!isHomePage") is hidden on both. There is no pages/home.vue and no alias in
// nuxt.config.ts, so "/home" is not a route this repo serves. A request for /home falls
// through to pages/[...slug].vue, which renders the 404 from ContentDoc. The check is leftover
// defensive code; keep it unless you confirm nothing links to /home.
//
// /contact/ link: it exists only in the mobile nav (hard-coded below the menu items).
// The desktop nav is driven by navItems, which does not include Contact. A desktop
// visitor has no header link to /contact.
//
// Header padding: the 96px right padding on .site-header (see the <style> block) keeps
// the header text clear of the widget. The widget launcher is a 60px circle (embed-inline.js)
// placed 20px from the right edge, so it covers about 80px. The extra 16px is spacing.
//
// Dark mode: `darkMode` is plain component data that starts as false and is not stored by this layout. The page and the
// widget share one theme through the widget: the widget keeps it in localStorage ('jovylle-widget-theme') and fires a
// 'jovylle-widget-theme' window event whenever it changes (also once at load, with the saved or OS theme). This layout
// listens and copies it into darkMode, and calls JovylleInlineWidget.setTheme when the page toggle is used.
// The home page's own toggle (pages/index.vue) dispatches 'jovylle-home-toggle-theme' on window; this layout runs the same
// toggleDarkMode() for it. The `.dark` class on this layout's root is what the home page reads to pick its icon.
// On "/" the footer's DarkmodeBtn is not rendered (v-if="!isHomePage"): the home page has its own toggle in the hero corner,
// so the page shows one dark-mode button. The copyright line stays. Every other route keeps the footer button.
//
// Home chat: on "/" the layout calls JovylleInlineWidget.setHomeMode(true), which hides the widget launcher, because the home
// page has its own scrollable thread (pages/index.vue). On other routes it calls setHomeMode(false) and the chat is the
// top-right launcher and panel.
//
// Widget injection: mounted() appends embed-inline.js with top-right and medium, but only
// if no `script[data-jovylle-embed]` exists. The plugin at plugins/widget-embed.client.ts
// is the other loader. See the comments there for the race between the two.
//
// The empty `beforeDestroy` hook below is a Vue 2 lifecycle name. Vue 3 never calls it.

export default {
  components: { },
  data() {
    return {
      darkMode: false,
      currentYear: new Date().getFullYear(),
      isMenuOpen: false,
      navItems: [
        { to: '/highlights/', label: 'AI & Solutions' },
        { to: '/personal-projects/', label: 'Projects' },
        { to: '/agents/', label: 'Agents' },
        { to: '/services/', label: 'Services' },
        { to: '/uses', label: 'Uses' }
      ]
    };
  },
  computed: {
    isHomePage() {
      return this.$route.path === '/' || this.$route.path === '/home';
    }
  },
  watch: {
    '$route.path'() {
      this.isMenuOpen = false;
      this.syncHomeMode();
    }
  },
  methods: {
    toggleDarkMode() {
      this.darkMode = !this.darkMode;
      window.JovylleInlineWidget?.setTheme?.(this.darkMode ? 'dark' : 'light');
    },
    // Tells the widget whether this is the home page. Retries for a few seconds because the widget script loads after mount.
    async syncHomeMode() {
      for (let i = 0; i < 25 && !window.JovylleInlineWidget?.setHomeMode; i++) await new Promise((r) => setTimeout(r, 200));
      window.JovylleInlineWidget?.setHomeMode?.(this.isHomePage);
    },
    onWidgetTheme(e) {
      const dark = e?.detail?.theme === 'dark';
      if (dark !== this.darkMode) this.darkMode = dark;
    },
    closeMenu() {
      this.isMenuOpen = false;
    },
    isNavActive(path) {
      const current = this.$route.path;
      return current === path || current.startsWith(`${path}/`);
    }
  },
  beforeUnmount() {
    window.removeEventListener('jovylle-widget-theme', this.onWidgetTheme);
    window.removeEventListener('jovylle-home-toggle-theme', this.toggleDarkMode);
  },
  mounted() {
    window.addEventListener('jovylle-widget-theme', this.onWidgetTheme);
    window.addEventListener('jovylle-home-toggle-theme', this.toggleDarkMode);
    this.syncHomeMode();
    if (!document.querySelector('script[data-jovylle-embed]')) {
      const s = document.createElement('script');
      s.src = '/widget/embed-inline.js';
      s.async = true;
      s.setAttribute('data-jovylle-embed', 'true');
      s.setAttribute('data-position', 'top-right');
      s.setAttribute('data-size', 'medium');
      s.setAttribute('data-show-leaderboard', 'true');
      s.setAttribute('data-ask-endpoint', '/api/ask');
      document.body.appendChild(s);
    }
  },
  beforeDestroy() {

  }
}
</script>

<style scoped>
.site-header {
  padding: 1rem 0 0.75rem;
  /* Room for the fixed top-right widget launcher: a 60px button at right: 20px (= 80px),
     plus 16px of spacing. Only visible when the header is shown (not on the home route). */
  padding-right: 96px;
  border-bottom: 2px dashed var(--divider);
  margin-bottom: 1.25rem;
}

.dark .site-header {
  border-bottom-color: var(--divider-dark);
}

.site-header__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  position: relative;
}

.brand {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgb(55 65 81);
  text-decoration: none;
  border: 2px dashed transparent;
  border-radius: 4px;
}

.dark .brand {
  color: rgb(229 231 235);
}

.brand:hover {
  border-color: var(--divider);
}

.dark .brand:hover {
  border-color: var(--divider-dark);
}

.site-nav {
  display: none;
}

@media (min-width: 768px) {
  .site-nav {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.35rem 0.7rem;
  font-size: 0.825rem;
  font-weight: 500;
  line-height: 1.2;
  color: rgb(75 85 99);
  text-decoration: none;
  border: 2px dashed transparent;
  border-radius: 4px;
  transition: color 0.15s ease, border-color 0.15s ease;
  white-space: nowrap;
}

.dark .nav-link {
  color: rgb(209 213 219);
}

.nav-link:hover {
  color: rgb(17 24 39);
  border-color: var(--divider);
}

.dark .nav-link:hover {
  color: rgb(255 255 255);
  border-color: var(--divider-dark);
}

.nav-link--active,
.nav-link--active:hover {
  color: rgb(17 24 39);
  border-color: var(--accent);
}

.dark .nav-link--active,
.dark .nav-link--active:hover {
  color: rgb(255 255 255);
  border-color: var(--accent);
}

.nav-link__ext {
  font-size: 0.7rem;
  opacity: 0.6;
}

.menu-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  font-size: 1.25rem;
  line-height: 1;
  color: rgb(75 85 99);
  background: transparent;
  border: 2px dashed var(--divider);
  border-radius: 4px;
  cursor: pointer;
}

.dark .menu-btn {
  color: rgb(209 213 219);
  border-color: var(--divider-dark);
}

@media (min-width: 768px) {
  .menu-btn {
    display: none;
  }
}

.mobile-nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.25s ease, padding 0.25s ease, margin 0.25s ease;
}

.mobile-nav--open {
  max-height: 480px;
  padding: 0.75rem;
  margin-top: 0.75rem;
  border: 2px dashed var(--divider);
  border-radius: 4px;
}

.dark .mobile-nav--open {
  border-color: var(--divider-dark);
}

@media (min-width: 768px) {
  .mobile-nav {
    display: none;
  }
}

.mobile-nav__link {
  display: block;
  padding: 0.5rem 0.625rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: rgb(75 85 99);
  text-decoration: none;
  border: 2px dashed transparent;
  border-radius: 4px;
}

.dark .mobile-nav__link {
  color: rgb(209 213 219);
}

.mobile-nav__link:hover {
  color: rgb(17 24 39);
  border-color: var(--divider);
}

.dark .mobile-nav__link:hover {
  color: rgb(255 255 255);
  border-color: var(--divider-dark);
}

.mobile-nav__link--active,
.mobile-nav__link--active:hover {
  color: rgb(17 24 39);
  border-color: var(--accent);
}

.dark .mobile-nav__link--active,
.dark .mobile-nav__link--active:hover {
  color: rgb(255 255 255);
  border-color: var(--accent);
}

.chatbot-toggle-button {
  position: fixed;
  top: 20px;
  right: 20px;
  color: white;
  border: none;
  border-radius: 50%;
  width: 50px;
  height: 50px;
  font-size: 24px;
  cursor: pointer;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
