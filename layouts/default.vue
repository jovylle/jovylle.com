<template>
  <div
    :class='" text-lg overflow-hidden flex flex-col tracking-wider " + (darkMode?"dark bg-ternary-dark":"bg-ternary-light ")'
    style="--accent:#9CA3AF;--divider:#E9ECEF;--divider-dark:#404040"
  >
    <h1 class="sr-only">Jovylle Bermudez</h1>
    <div class="jv-bg" aria-hidden="true"><i></i><i></i></div>
    <div class="jv-progress" aria-hidden="true"></div>
    <div class="container mx-auto px-4 max-w-6xl flex flex-col min-h-[100vh] relative z-10 text-primary-dark dark:text-primary-light">
      <header v-if="!isHomePage" class="site-header">
        <div class="site-header__inner">
          <NuxtLink to="/" class="brand" aria-label="Home"><span class="brand__mark" aria-hidden="true">jv</span><span>Home</span></NuxtLink>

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
          <div class="jv-foot">
            <div class="jv-foot__left">
              <span>No Copyright © {{currentYear}}</span>
              <span class="jv-foot__clock"><i class="jv-foot__dot" aria-hidden="true"></i>Cebu, PH<template v-if="cebuTime"> · {{ cebuTime }}</template></span>
            </div>
            <div class="jv-foot__right">
              <a href="#top" class="jv-foot__top" aria-label="Back to top" @click.prevent="scrollTop">↑ top</a>
              <div v-if="!isHomePage" class="my_hover">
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
// Design layer: the root renders .jv-bg (dot grid, aurora, cursor spotlight) and .jv-progress (scroll line); both are styled in
// assets/css/jv-design.css and driven by plugins/jv-fx.client.ts. The footer is a fixed 7.25rem tall (pages/index.vue sizes the idle
// home block from that number, so change both together). It shows a Cebu clock (Asia/Manila, ticks every 30s, empty until mounted so
// the server HTML and the first client render match) and a back-to-top link.
//
// The empty `beforeDestroy` hook below is a Vue 2 lifecycle name. Vue 3 never calls it.

export default {
  components: { },
  data() {
    return {
      darkMode: false,
      currentYear: new Date().getFullYear(),
      cebuTime: '',
      clockTimer: null,
      isMenuOpen: false,
      navItems: [
        { to: '/highlights/', label: 'AI & Solutions' },
        { to: '/personal-projects/', label: 'Projects' },
        { to: '/agents/', label: 'Agents' },
        { to: '/services/', label: 'Stack' },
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
    tickClock() {
      this.cebuTime = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit' });
    },
    scrollTop() {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    },
    isNavActive(path) {
      const current = this.$route.path;
      return current === path || current.startsWith(`${path}/`);
    }
  },
  beforeUnmount() {
    clearInterval(this.clockTimer);
    window.removeEventListener('jovylle-widget-theme', this.onWidgetTheme);
    window.removeEventListener('jovylle-home-toggle-theme', this.toggleDarkMode);
  },
  mounted() {
    this.tickClock();
    this.clockTimer = setInterval(this.tickClock, 30000);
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
/* Header: a glass bar with a dashed edge and crosshair ticks at two corners. Colours are the site tokens. */
.site-header {
  position: relative;
  margin: 0.9rem 0 1.5rem;
  padding: 0.55rem 0.9rem;
  /* Room for the fixed top-right widget launcher: a 60px button at right: 20px (= 80px),
     plus 16px of spacing. Only visible when the header is shown (not on the home route). */
  padding-right: 96px;
  border: 2px dashed var(--jv-line);
  border-radius: 8px;
  background: color-mix(in srgb, var(--jv-paper) 70%, transparent);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
.dark .site-header { background: color-mix(in srgb, #1e3851 70%, transparent); }
.site-header::before, .site-header::after {
  content: ""; position: absolute; width: 14px; height: 14px; pointer-events: none;
  background:
    linear-gradient(var(--jv-teal), var(--jv-teal)) center / 2px 100% no-repeat,
    linear-gradient(var(--jv-teal), var(--jv-teal)) center / 100% 2px no-repeat;
}
.site-header::before { top: -8px; left: -8px; }
.site-header::after { bottom: -8px; right: -8px; }

.site-header__inner { display: flex; align-items: center; justify-content: space-between; gap: 1rem; position: relative; }

.brand {
  display: inline-flex; align-items: center; gap: 0.6rem; padding: 0.2rem 0.4rem 0.2rem 0.2rem;
  font-size: 0.875rem; font-weight: 600; letter-spacing: 0.02em; color: rgb(55 65 81); text-decoration: none; border-radius: 4px;
}
.dark .brand { color: rgb(229 231 235); }
.brand__mark {
  display: inline-grid; place-items: center; width: 1.9rem; height: 1.9rem; font: 700 0.75rem/1 var(--jv-mono);
  border: 2px dashed var(--jv-teal); border-radius: 4px; color: var(--jv-teal); transition: transform 0.3s var(--jv-ease), background-color 0.2s, color 0.2s;
}
.brand:hover .brand__mark { background: var(--jv-teal); color: #fff; transform: rotate(-8deg) scale(1.06); border-style: solid; }

.site-nav { display: none; }
@media (min-width: 768px) { .site-nav { display: inline-flex; align-items: center; gap: 0.15rem; } }

.nav-link {
  position: relative; display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.4rem 0.75rem;
  font-size: 0.825rem; font-weight: 500; line-height: 1.2; color: rgb(75 85 99); text-decoration: none; border-radius: 4px; white-space: nowrap;
  transition: color 0.15s ease, background-color 0.2s ease;
}
.dark .nav-link { color: rgb(209 213 219); }
/* Underline draws from the left on hover, as a dashed line */
.nav-link::after {
  content: ""; position: absolute; left: 0.75rem; right: 0.75rem; bottom: 0.1rem; height: 2px;
  background: repeating-linear-gradient(90deg, var(--jv-teal) 0 6px, transparent 6px 10px);
  transform: scaleX(0); transform-origin: left; transition: transform 0.35s var(--jv-ease);
}
.nav-link:hover { color: rgb(17 24 39); background: color-mix(in srgb, var(--jv-teal) 8%, transparent); }
.dark .nav-link:hover { color: #fff; }
.nav-link:hover::after, .nav-link--active::after { transform: scaleX(1); }
/* Active page gets a small filled teal dot before the label */
.nav-link--active, .nav-link--active:hover { color: rgb(17 24 39); }
.dark .nav-link--active, .dark .nav-link--active:hover { color: #fff; }
.nav-link--active::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--jv-teal); box-shadow: 0 0 0 3px color-mix(in srgb, var(--jv-teal) 25%, transparent); }
.nav-link__ext { font-size: 0.7rem; opacity: 0.6; transition: transform 0.2s; }
.nav-link:hover .nav-link__ext { transform: translate(2px, -2px); opacity: 1; }

.menu-btn {
  display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; font-size: 1.25rem; line-height: 1;
  color: rgb(75 85 99); background: transparent; border: 2px dashed var(--jv-line); border-radius: 4px; cursor: pointer;
}
.dark .menu-btn { color: rgb(209 213 219); }
@media (min-width: 768px) { .menu-btn { display: none; } }

.mobile-nav { display: flex; flex-direction: column; gap: 0.25rem; max-height: 0; overflow: hidden; transition: max-height 0.25s ease, padding 0.25s ease, margin 0.25s ease; }
.mobile-nav--open { max-height: 480px; padding: 0.75rem; margin-top: 0.75rem; border: 2px dashed var(--jv-line); border-radius: 4px; }
@media (min-width: 768px) { .mobile-nav { display: none; } }
.mobile-nav__link { display: block; padding: 0.5rem 0.625rem; font-size: 0.875rem; font-weight: 500; color: rgb(75 85 99); text-decoration: none; border: 2px dashed transparent; border-radius: 4px; }
.dark .mobile-nav__link { color: rgb(209 213 219); }
.mobile-nav__link:hover { color: rgb(17 24 39); border-color: var(--jv-line); }
.dark .mobile-nav__link:hover { color: #fff; }
.mobile-nav__link--active, .mobile-nav__link--active:hover { color: rgb(17 24 39); border-color: var(--jv-teal); }
.dark .mobile-nav__link--active, .dark .mobile-nav__link--active:hover { color: #fff; }

/* Footer: exactly 7.25rem tall (pages/index.vue sizes the idle home block from this). Dash-dot rule on top, mono text. */
.jv-foot {
  position: relative; box-sizing: border-box; height: 7.25rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; overflow: hidden;
  font: 500 0.78rem/1.4 var(--jv-mono); letter-spacing: 0.04em;
}
@media (max-width: 400px) { .jv-foot { font-size: 0.7rem; letter-spacing: 0.02em; } .jv-foot__left { gap: 0.25rem 0.75rem; } }
.jv-foot::before {
  content: ""; position: absolute; left: 0; right: 0; top: 0; height: 2px;
  background: repeating-linear-gradient(90deg, var(--jv-line) 0 12px, transparent 12px 17px, var(--jv-line) 17px 20px, transparent 20px 25px);
}
.jv-foot__left { display: flex; align-items: center; gap: 1.25rem; flex-wrap: wrap; min-width: 0; opacity: 0.8; }
.jv-foot__right { display: flex; align-items: center; gap: 1rem; }
.jv-foot__clock { display: inline-flex; align-items: center; gap: 0.5rem; }
.jv-foot__dot { width: 8px; height: 8px; border-radius: 50%; background: var(--jv-teal); box-shadow: 0 0 0 0 color-mix(in srgb, var(--jv-teal) 55%, transparent); animation: jv-ping 2.2s infinite; }
@keyframes jv-ping { 70% { box-shadow: 0 0 0 8px transparent; } 100% { box-shadow: 0 0 0 0 transparent; } }
.jv-foot__top { color: inherit; text-decoration: none; padding: 0.25rem 0.6rem; border: 2px dashed var(--jv-line); border-radius: 4px; transition: border-color 0.2s, color 0.2s, transform 0.2s; }
.jv-foot__top:hover { border-color: var(--jv-teal); color: var(--jv-teal); transform: translateY(-2px); }
@media (prefers-reduced-motion: reduce) { .jv-foot__dot { animation: none; } .brand__mark, .nav-link::after, .jv-foot__top { transition: none; } }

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
