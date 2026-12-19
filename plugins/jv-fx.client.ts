// Client-only micro effects for the design layer (assets/css/jv-design.css). Read that file's header first.
//
// What it does, all on <html> so any page can use it:
//   1. Adds `jv-js` to <html> (CSS only hides .jv-reveal elements once JS is known to run).
//   2. Cursor spotlight: writes --jv-mx / --jv-my (px) on <html> on pointer move. One rAF per frame, passive listener.
//   3. Scroll progress: writes --jv-sp (0..1) on <html>.
//   4. Reveal: any element with class `jv-reveal` gets `is-in` when 12% of it is visible. A MutationObserver picks up
//      elements that appear later (route changes, chat replies). Set --jv-d (ms) inline to stagger.
//   5. Magnetic pull: elements with `data-magnetic` lean up to 6px toward the cursor while it is within 80px.
//   6. Slash shortcut: pressing "/" outside an input focuses the home ask box (`[data-jv-ask]`) if the page has one.
// Nothing here runs under prefers-reduced-motion except the reveal class (so nothing stays hidden) and the slash key.
// There is no network request and no stored state.

export default defineNuxtPlugin((nuxtApp) => {
  const root = document.documentElement
  root.classList.add('jv-js')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Cursor spotlight and magnetic pull share one pointer handler.
  if (!reduce) {
    let mx = 0
    let my = 0
    let raf = 0
    const magnets = () => document.querySelectorAll<HTMLElement>('[data-magnetic]')
    const frame = () => {
      raf = 0
      root.style.setProperty('--jv-mx', mx + 'px')
      root.style.setProperty('--jv-my', my + 'px')
      magnets().forEach((el) => {
        const r = el.getBoundingClientRect()
        const dx = mx - (r.left + r.width / 2)
        const dy = my - (r.top + r.height / 2)
        const near = Math.hypot(dx, dy) < Math.max(r.width, r.height) / 2 + 80
        el.style.transform = near ? `translate(${Math.max(-6, Math.min(6, dx / 8))}px, ${Math.max(-6, Math.min(6, dy / 8))}px)` : ''
      })
    }
    window.addEventListener(
      'pointermove',
      (e) => {
        mx = e.clientX
        my = e.clientY
        if (!raf) raf = requestAnimationFrame(frame)
      },
      { passive: true },
    )
  }

  // Scroll progress
  const progress = () => {
    const max = root.scrollHeight - window.innerHeight
    root.style.setProperty('--jv-sp', String(max > 0 ? Math.min(1, window.scrollY / max) : 0))
  }
  window.addEventListener('scroll', progress, { passive: true })
  window.addEventListener('resize', progress, { passive: true })
  progress()

  // Reveal on scroll
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in')
          io.unobserve(e.target)
        }
      }
    },
    { threshold: 0.12 },
  )
  const scan = () => document.querySelectorAll('.jv-reveal:not(.is-in)').forEach((el) => io.observe(el))
  scan()
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true })
  nuxtApp.hook('page:finish', () => {
    progress()
    scan()
  })

  // "/" focuses the home ask box
  window.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
    const ask = document.querySelector<HTMLInputElement>('[data-jv-ask]')
    if (ask) {
      e.preventDefault()
      ask.focus()
    }
  })
})
