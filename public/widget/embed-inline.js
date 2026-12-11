// Jovylle Quick Menu Widget - Inline (no iframe). Uses Shadow DOM for style isolation.
//
// Configuration is read from the attributes of THIS script tag (document.currentScript).
// Loaded by layouts/default.vue and plugins/widget-embed.client.ts; see those for values.
// The script guards against double loads (window.jovylleInlineWidgetLoaded), so the
// first copy that runs wins and later tags are ignored.
//
// data-* attribute API (defaults in brackets):
//   data-position                  bottom-right | bottom-left | top-right | top-left [bottom-right]
//   data-size                      small (280x380) | medium (320x420) | large (360x520) [medium]
//   data-density                   comfortable | compact [comfortable]
//   data-theme                     light | dark. Otherwise the saved localStorage
//                                  'jovylle-widget-theme', then prefers-color-scheme.
//   data-open                      "true" to open on load
//   data-title                     header title [Widget]
//   data-feedback-url              URL for the feedback link in Quick Links
//   data-hide-portfolio            "true" hides the portfolio link
//   data-hide-chat                 READ BUT NOT USED. Setting it has no effect.
//   data-show-only                 READ BUT NOT USED. Setting it has no effect.
//   data-show-leaderboard          "true" shows the top-3 reaction scores, fetched from
//                                  fast.jovylle.com/api/scores (not from /api/leaderboard).
//   data-ai-context                system context sent as `context` to the chat endpoint.
//                                  Empty uses a generic prompt built from skills/projects.
//   data-chatbot-endpoint          override chat URL [https://jovylle.com/api/chatbot]
//   data-ask-endpoint              optional URL of the site-data answerer (own site only: "/api/ask").
//                                  When set, every chat message goes there first. If it matches, the reply
//                                  (text plus project cards with video demos and links) is shown and no
//                                  model is called. If nothing matches, the message goes to the chatbot
//                                  endpoint (OpenAI) as before. A 429 from it is shown and does not fall
//                                  through. Leave unset on third-party embeds: the endpoint has no CORS.
//                                  window.JovylleInlineWidget.ask(question) opens the chat and sends a question.
//                                  window.JovylleInlineWidget.setHomeMode(true|false): the layout calls it. On the home page the launcher is
//                                  hidden until the first ask(), then the widget fills the viewport as a chat console (class `console`,
//                                  html.jv-console hides the hero). Elsewhere it is the top-right launcher and panel; the chat persists.
//                                  A 429 'budget' from the chatbot endpoint shows the daily-limit note plus the closest site-data answer.
//                                  Setting it also switches the panel to "ask mode": a calmer solid-border
//                                  style (all rules under .ask-mode), the title defaults to "Ask Jovylle",
//                                  the reaction-test leaderboard is skipped, chips are a vertical list,
//                                  and the view scrolls to the start of each answer. Media items marked
//                                  placeholder are not shown. A closed panel never catches page clicks.
//                                  Also in ask mode: a status line under the title (Ready / Thinking / unavailable), animated
//                                  thinking dots, a "From site data" or "AI answer" tag under replies, a retry button when the
//                                  model cannot be reached (it first asks /api/ask again with loose:true for the closest site-data answer), a New chat button, input focus on open (hover devices only), and the
//                                  model fallback calls this site's own /api/chatbot (same origin) unless data-chatbot-endpoint is set.
//   data-full-page                 "false" disables the full-page toggle [enabled]
//   data-start-full-page           "true" starts in full-page mode
//   data-notifications-index       notifications JSON URL. If unset, it defaults to
//                                  content.jovylle.com/data/notifications.json only when the
//                                  page host is jovylle.com or a subdomain. Otherwise no notifications.
//   data-notifications-limit       max notifications [10]
//   data-notification-tags         comma-separated tag filter (lowercased)
//   data-notification-tab-title    title of the notifications tab [Alerts]
//   data-auto-open-on-notifications "true" opens the widget once when notifications arrive
//
// Gotcha: loadAISolutions (~line 559) fetches highlights from the hard-coded host
// pocket.uft1.com, not from content.jovylle.com. There is no attribute to change it.
(function() {
  'use strict';

  if (window.jovylleInlineWidgetLoaded) return;
  window.jovylleInlineWidgetLoaded = true;

  const script = document.currentScript;
  const position = script?.getAttribute('data-position') || 'bottom-right';
  const size = script?.getAttribute('data-size') || 'medium';
  const initialThemeAttr = script?.getAttribute('data-theme');
  const openOnLoad = script?.getAttribute('data-open') === 'true';
  const density = script?.getAttribute('data-density') || 'comfortable';
  const hideChat = script?.getAttribute('data-hide-chat') === 'true';
  const hidePortfolio = script?.getAttribute('data-hide-portfolio') === 'true';
  const showOnly = script?.getAttribute('data-show-only');
  const feedbackUrl = script?.getAttribute('data-feedback-url') || '';
  const aiContext = script?.getAttribute('data-ai-context') || '';
  const askEndpoint = (script?.getAttribute('data-ask-endpoint') || '').trim();
  const widgetTitle = script?.getAttribute('data-title') || (askEndpoint ? 'Ask Jovylle' : 'Widget');
  // The reaction-test leaderboard is skipped in ask mode: it is a different product and crowds the chat start screen.
  const showLeaderboard = script?.getAttribute('data-show-leaderboard') === 'true' && !askEndpoint;
  const explicitNotificationIndex = (script?.getAttribute('data-notifications-index') || '').trim();
  const normalizedHost = location.hostname.replace(/^www\./, '');
  const ownsNotificationIndex = normalizedHost === 'jovylle.com' || normalizedHost.endsWith('.jovylle.com');
  // Updated 2026-08-28: vault moved from /notifications/index.json (static) to
  // /data/notifications.json (encrypted CMS). Keep fallback for old embeds.
  const NEW_NOTIFICATION_INDEX = 'https://content.jovylle.com/data/notifications.json';
  const LEGACY_NOTIFICATION_INDEX = 'https://content.jovylle.com/notifications/index.json';
  const notificationIndexUrl = explicitNotificationIndex || (ownsNotificationIndex ? NEW_NOTIFICATION_INDEX : null);
  const notificationLimit = parseInt(script?.getAttribute('data-notifications-limit') || '10', 10);
  const notificationTagFilters = (script?.getAttribute('data-notification-tags') || '')
    .split(',')
    .map(tag => tag.trim().toLowerCase())
    .filter(Boolean);
  const autoOpenOnNotifications =
    script?.getAttribute('data-auto-open-on-notifications') === 'true';
  const notificationTabTitle = script?.getAttribute('data-notification-tab-title') || 'Alerts';
  const customChatbotEndpoint = (script?.getAttribute('data-chatbot-endpoint') || '').trim();
  const allowFullPage = script?.getAttribute('data-full-page') !== 'false';
  const startFullPage = script?.getAttribute('data-start-full-page') === 'true';
  
  // Debug: Log AI context on load
  if (aiContext) {
    console.log('✅ Custom AI Context loaded:', aiContext.substring(0, 150) + '...');
  } else {
    console.log('ℹ️ No custom AI context, using default');
  }

  const sizes = {
    small: { w: 280, h: 380 },
    medium: { w: 320, h: 420 },
    large: { w: 360, h: 520 },
  };
  // With data-ask-endpoint the chat shows cards and video, which need room: a taller, wider panel
  // that still fits the viewport. Without it the size attribute applies as before.
  const dims = askEndpoint
    ? { w: Math.max(280, Math.min(420, window.innerWidth - 40)), h: Math.max(380, Math.min(640, window.innerHeight - 140)) }
    : (sizes[size] || sizes.medium);

  // Root host (isolated via shadow DOM)
  const host = document.createElement('div');
  host.setAttribute('data-jovylle-inline-widget', '');
  host.style.cssText = `
    position: fixed; z-index: 2147483647; width: ${dims.w}px; height: ${dims.h}px;${askEndpoint ? ' max-width: calc(100vw - 40px);' : ''}
    pointer-events: none;
  `;
  const posMap = {
    'bottom-right': () => { host.style.bottom = '20px'; host.style.right = '20px'; },
    'bottom-left':  () => { host.style.bottom = '20px'; host.style.left  = '20px'; },
    'top-right':    () => { host.style.top    = '20px'; host.style.right = '20px'; },
    'top-left':     () => { host.style.top    = '20px'; host.style.left  = '20px'; },
  };
  (posMap[position] || posMap['bottom-right'])();
  // Ensure full panel is visible when anchored to the top (button offset is 80px)
  if (position === 'top-right' || position === 'top-left') {
    host.style.height = `${dims.h + 80}px`;
  } else {
    host.style.height = `${dims.h}px`;
  }

  const shadow = host.attachShadow({ mode: 'open' });

  // Styles (copied/adapted from mystery-widget.html, tuned for shadow root)
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; pointer-events: none; }
    .mystery-widget { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; pointer-events: none; }
    .mystery-widget-button, .mystery-widget-container { pointer-events: auto; }
    :host(.fullscreen) { pointer-events: auto; }
    :host(.fullscreen) .mystery-widget { pointer-events: auto; }
    .comfortable { --pad-header: 8px 12px; --tab-gap: 8px; --tab-pad: 8px 10px; --pad-content: 8px 12px; --section-mb: 8px; --link-pad: 8px 12px; --leader-pad: 6px 12px; }
    .compact { --pad-header: 4px 8px; --tab-gap: 6px; --tab-pad: 6px 8px; --pad-content: 4px 8px; --section-mb: 4px; --link-pad: 4px 8px; --leader-pad: 4px 8px; }
    .mystery-widget-button {
      width: 60px; height: 60px; border-radius: 50%;
      background: #ffffff;
      border: 3px dashed var(--widget-border, #e9ecef);
      cursor: pointer; display:flex; align-items:center; justify-content:center;
      color: #6c757d; transition: opacity .15s ease, transform .15s ease; user-select: none;
      position: absolute; bottom: 0; right: 0;
    }
    .mystery-widget-button:hover { opacity: .9; transform: translateY(2px); }
    .button-badge { 
      position: absolute; top: -2px; right: -2px; 
      background: #dc3545; color: #fff; 
      font-size: 10px; font-weight: 700; 
      padding: 3px 6px; border-radius: 10px; 
      min-width: 18px; text-align: center;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
      display: none;
    }
    .mystery-widget-button svg { width: 20px; height: 20px; }

    .mystery-widget-container {
      margin-left: auto;
      margin-right: auto;
      position: absolute; bottom: 80px; right: 0; width: ${dims.w}px;
      background: var(--widget-bg, #ffffff); border-radius: 8px;
      border: 3px dashed var(--widget-border, #e9ecef);
      opacity: 0; transform: translateY(8px) scale(.98);
      transition: opacity .2s ease, transform .2s ease; overflow: hidden;
      display: flex; flex-direction: column; max-height: calc(100% - 80px);${askEndpoint ? ' height: calc(100% - 80px);' : ''}
    }
      .chat-welcome{
      min-height: 200px;}
    .open { opacity: 1; transform: translateY(0) scale(1); }
    /* A closed panel is invisible (opacity 0) but still occupies its box: it must not catch clicks meant for the page. */
    .mystery-widget-container:not(.open) { pointer-events: none; }
    .mystery-widget-header { background: #f8f9fa; padding: var(--pad-header); border-bottom: 1px solid #e9ecef; display:flex; align-items:center; justify-content: space-between; }
    .mystery-widget-title { margin:0; font-size:16px; font-weight:600; color:#495057; }
    .mystery-widget-tabs { display:flex; gap: var(--tab-gap); }
    .mystery-widget-tab { padding: var(--tab-pad); background:#ffffff; border:3px dashed #dee2e6; border-radius:4px; cursor:pointer; font-size:12px; font-weight:500; color:#6c757d; transition: background-color .2s ease, color .2s ease; }
    .mystery-widget-tab svg { width: 14px; height: 14px; stroke: currentColor; }
    .mystery-widget-tab[data-action="fullscreen"] { font-size:13px; padding: var(--tab-pad); }
    .quick-btn { padding: var(--tab-pad); background:#ffffff; border:3px dashed #dee2e6; border-radius:4px; cursor:pointer; font-size:12px; font-weight:500; color:#6c757d; transition: background-color .2s ease, color .2s ease; }
    .mystery-widget-tab.active { color:#495057; background:#e9ecef; border-color:#adb5bd; }
    .mystery-widget-content { padding: var(--pad-content); flex: 1; overflow-y:auto; min-height: 0; }
    .mystery-widget-tab-content { height: 100%; display: flex; flex-direction: column; }
    .mystery-widget-section { margin-bottom: var(--section-mb); }
    .mystery-widget-link { display:block; padding: var(--link-pad); margin-bottom:4px; text-decoration:none; color:#495057; font-size:16px; transition:all .2s ease; border-bottom:3px dashed #e9ecef; }
    .mystery-widget-link:hover { background:#f8f9fa; transform: translateX(2px); }
    .leaderboard-row { display:flex; justify-content:space-between; padding: var(--leader-pad); border-bottom:1px dashed #e9ecef; }
    .icon-inline { display:inline-flex; vertical-align:middle; margin-right:6px; }
    .icon-inline svg { width: 16px; height: 16px; }
    .rank-num { display:inline-flex; align-items:center; justify-content:center; width:20px; }
    .chat-message { margin-bottom:8px; padding:8px 12px; border-radius:8px; max-width:85%; word-wrap:break-word; border:3px dashed #e9ecef; line-height:1.5; }
    .chat-message.user { align-self:flex-end; background:#f0f4f8; color:#0f172a; border-color:#dee2e6; }
    .chat-message.assistant { align-self:flex-start; background:#ffffff; color:#495057; border-color:var(--widget-border, #e9ecef); }
    .ask-card { margin: 0 0 8px 0; padding: 8px; border: 3px dashed #dee2e6; border-radius: 8px; background:#ffffff; color:#495057; max-width: 100%; }
    .ask-card video, .ask-card img, .ask-card iframe { width:100%; border-radius:6px; display:block; background:#111827; }
    .ask-card img { max-height:150px; object-fit:cover; }
    .ask-card video, .ask-card iframe, .ask-card .ask-play { max-height:200px; }
    .ask-card img.ask-zoom { cursor: zoom-in; }
    .ask-viewer { margin-bottom: 4px; }
    .ask-strip { display:flex; gap:6px; margin-top:6px; overflow-x:auto; }
    .ask-thumb { flex:none; width:44px; height:32px; border:2px solid #dee2e6; border-radius:5px; background:#111827 center/cover no-repeat; color:#fff; font-size:12px; cursor:pointer; padding:0; }
    .ask-thumb.on { border-color:#667eea; }
    .ask-caption { font-size:11px; opacity:.7; margin-top:4px; }
    .ask-lightbox { position:absolute; inset:0; z-index:50; display:none; flex-direction:column; align-items:center; justify-content:center; gap:8px; background:rgba(0,0,0,.88); padding:16px; cursor:zoom-out; }
    .ask-lightbox img { max-width:100%; max-height:80%; object-fit:contain; background:none; }
    .ask-lightbox p, .ask-lightbox-hint { color:#e5e7eb; font-size:12px; margin:0; }
    .ask-card iframe { aspect-ratio: 16 / 9; border:0; }
    .ask-card h5 { margin:8px 0 2px 0; font-size:14px; font-weight:600; }
    .ask-card p { margin:2px 0; font-size:12px; line-height:1.4; }
    .ask-card h5 + p { display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
    .ask-card .ask-tech { opacity:.65; font-size:11px; }
    .ask-card .ask-badge { display:inline-block; font-size:10px; color:#92400e; background:#fef3c7; border-radius:4px; padding:1px 6px; margin-top:4px; }
    .ask-card .ask-links { display:flex; flex-wrap:wrap; gap:6px; margin-top:6px; }
    .ask-card .ask-links a { font-size:11px; padding:2px 8px; border:2px dashed #adb5bd; border-radius:6px; color:#495057; text-decoration:none; }
    .ask-card .ask-play { width:100%; aspect-ratio:16 / 9; background:#111827; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:13px; }
    .ask-chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
    .ask-chips button { font-size:11px; padding:4px 10px; border:1px solid #adb5bd; border-radius:999px; background:#fff; color:#495057; cursor:pointer; }
    :host(.dark-theme) .ask-card { background:#1a1a1a; color:#cccccc; border-color:#404040; }
    :host(.dark-theme) .ask-card .ask-links a { color:#cccccc; border-color:#555; }
    :host(.dark-theme) .ask-chips button { background:#1a1a1a; color:#cccccc; border-color:#555; }
    .chat-message strong { font-weight:700; }
    .chat-message em { font-style:italic; }
    .chat-message code { background:#f1f3f5; padding:2px 4px; border-radius:3px; font-family:monospace; font-size:0.9em; }
    .chat-message a { color:#667eea; text-decoration:underline; }
    .chat-message ul, .chat-message ol { margin:4px 0; padding-left:20px; }
    .chat-message li { margin:2px 0; }

    /* Notifications */
    .notification-badge { position:absolute; top:-4px; right:-4px; background:#dc3545; color:#fff; font-size:10px; font-weight:700; padding:2px 6px; border-radius:10px; min-width:18px; text-align:center; }
    .notification-item { padding:12px; margin-bottom:8px; border-radius:6px; border:2px solid; position:relative; }
    .notification-item.info { background:#e7f5ff; border-color:#4dabf7; color:#1971c2; }
    .notification-item.success { background:#d3f9d8; border-color:#51cf66; color:#2b8a3e; }
    .notification-item.warning { background:#fff3bf; border-color:#ffd43b; color:#e67700; }
    .notification-item.error { background:#ffe0e0; border-color:#ff6b6b; color:#c92a2a; }
    .notification-item-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:4px; }
    .notification-item-title { font-weight:600; font-size:13px; }
    .notification-item-body { font-size:12px; line-height:1.4; }
    .notification-item-close { background:transparent; border:none; cursor:pointer; font-size:16px; font-weight:700; opacity:.6; padding:0; line-height:1; width:16px; height:16px; }
    .notification-item-close:hover { opacity:1; }
    .notification-item-time { font-size:10px; opacity:.7; margin-top:4px; }
    .notification-empty { text-align:center; color:#6c757d; padding:32px 12px; font-size:14px; }

    /* Dark theme */
    :host(.dark-theme) .mystery-widget-container { --widget-bg:#1a1a1a; --widget-border:#404040; }
    :host(.dark-theme) .mystery-widget-button { background:#1a1a1a; color:#cccccc; border-color:#404040; }
    :host(.dark-theme) .button-badge { background:#ff6b6b; }
    :host(.dark-theme) .mystery-widget-header { background:#2d2d2d; border-bottom:1px solid #404040; }
    :host(.dark-theme) .mystery-widget-title { color:#ffffff; }
    :host(.dark-theme) .mystery-widget-section h4 { color:#ffffff; }
    :host(.dark-theme) .leaderboard-row { color:#cccccc; border-bottom-color:#404040; }
    :host(.dark-theme) .play-button { background:#555555 !important; }
    :host(.dark-theme) .mystery-widget-tab { background:#2d2d2d; border-color:#404040; color:#cccccc; }
    :host(.dark-theme) .quick-btn { background:#2d2d2d; border-color:#404040; color:#cccccc; }
    :host(.dark-theme) .mystery-widget-tab.active { background:#404040; border-color:#555555; color:#ffffff; }
    :host(.dark-theme) .mystery-widget-link { color:#cccccc; border-bottom-color:#404040; }
    :host(.dark-theme) .mystery-widget-link:hover { background:#2d2d2d; }
    :host(.dark-theme) .chat-message.user { background:#2a2a2a; color:#e5e7eb; border-color:#404040; }
    :host(.dark-theme) .chat-message.assistant { background:#1a1a1a; color:#cccccc; border-color:#404040; }
    :host(.dark-theme) .chat-message code { background:#2a2a2a; color:#e5e7eb; }
    :host(.dark-theme) .chat-message a { color:#74b9ff; }
    :host(.dark-theme) .notification-item.info { background:#1a3a52; border-color:#2980b9; color:#74c0fc; }
    :host(.dark-theme) .notification-item.success { background:#1a3a2e; border-color:#27ae60; color:#8ce99a; }
    :host(.dark-theme) .notification-item.warning { background:#4a3a1a; border-color:#f39c12; color:#ffe066; }
    :host(.dark-theme) .notification-item.error { background:#4a1a1a; border-color:#e74c3c; color:#ffa8a8; }
    :host(.dark-theme) .notification-empty { color:#999999; }
    :host(.fullscreen) {
      width: 100vw !important;
      height: 100vh !important;
      top: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      left: 0 !important;
      border-radius: 0 !important;
      background: rgba(15,23,42,0.75);
      padding: 20px;
      padding-left: 10px;
      padding-right: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    :host(.fullscreen) .mystery-widget-container {
      width: min(100%, 1280px) !important;
      max-height: calc(100vh - 40px) !important;
      height: min(100%, calc(100vh - 40px));
      border: none !important;
      border-radius: 12px !important;
      position: relative;
      box-shadow: 0 20px 60px rgba(15,23,42,0.45);
    }
    :host(.fullscreen) .mystery-widget-button {
      display: none !important;
    }
    :host(.fullscreen) .mystery-widget-content {
      height: 100%;
    }
    :host(.fullscreen) .chat-container {
      height: 100%;
    }

    @media (prefers-reduced-motion: reduce) {
      .mystery-widget-button, .mystery-widget-container, .mystery-widget-tab, .mystery-widget-link { transition: none !important; transform: none !important; }
    }

    /* Ask mode (data-ask-endpoint): a calmer look than the dashed original. Every rule is scoped to .ask-mode,
       so third-party embeds without the attribute keep the original styling. */
    /* Palette follows the site (tailwind.config.js): navy #0D2438 / #102D44 / #1E3851, light #F7F8FC, divider #E9ECEF, steel #7395AE. */
    .ask-mode { --a-fg:#0D2438; --a-muted:#5B6B7B; --a-line:#E9ECEF; --a-soft:#F1F3F7; --a-accent:#0D2438; --a-on-accent:#FFFFFF; }
    :host(.dark-theme) .ask-mode { --a-fg:#E7EDF3; --a-muted:#9FB1C2; --a-line:#2B4660; --a-soft:#1E3851; --a-accent:#7395AE; --a-on-accent:#0D2438; }
    :host(.dark-theme) .ask-mode .mystery-widget-container { --widget-bg:#102D44; --widget-border:#2B4660; }
    :host(.dark-theme) .ask-mode .mystery-widget-button { background:#102D44; border-color:#2B4660; color:#E7EDF3; }
    .ask-mode .mystery-widget-button { width:48px; height:48px; border:1px solid var(--a-line); box-shadow:0 2px 8px rgba(0,0,0,.08); }
    .ask-mode .mystery-widget-button svg { width:18px; height:18px; }
    .ask-mode .mystery-widget-container { bottom:60px; border:1px solid var(--a-line); border-radius:14px; box-shadow:0 12px 36px rgba(15,23,42,.18); color:var(--a-fg); height:calc(100% - 60px); max-height:calc(100% - 60px); }
    .ask-mode .mystery-widget-header { background:transparent; border-bottom:1px solid var(--a-line); padding:12px 14px; }
    .ask-mode .mystery-widget-title { font-size:15px; color:var(--a-fg); }
    :host(.dark-theme) .ask-mode .mystery-widget-title { color:var(--a-fg); }
    :host(.dark-theme) .ask-mode .mystery-widget-header { background:transparent; border-bottom-color:var(--a-line); }
    .ask-mode .mystery-widget-tabs { gap:4px; }
    .ask-mode .mystery-widget-tab { border:1px solid transparent; background:transparent; color:var(--a-muted); padding:5px 9px; border-radius:8px; font-size:13px; }
    .ask-mode .mystery-widget-tab:hover { background:var(--a-soft); }
    .ask-mode .mystery-widget-tab.active { background:var(--a-soft); color:var(--a-fg); border-color:transparent; }
    :host(.dark-theme) .ask-mode .mystery-widget-tab { background:transparent; border-color:transparent; color:var(--a-muted); }
    :host(.dark-theme) .ask-mode .mystery-widget-tab.active { background:var(--a-soft); color:var(--a-fg); }
    .ask-mode .mystery-widget-content { padding:12px 14px; }
    .ask-mode .chat-welcome { min-height:0; }
    .ask-mode .ask-chips { margin:0 0 14px; flex-direction:column; gap:8px; }
    .ask-mode .ask-chips::before { content:'Try asking'; font-size:12px; color:var(--a-muted); margin-bottom:2px; }
    .ask-mode .ask-chips button { text-align:left; font-size:14px; padding:10px 12px; border:1px solid var(--a-line); border-radius:10px; background:transparent; color:var(--a-fg); }
    .ask-mode .ask-chips button:hover { background:var(--a-soft); }
    :host(.dark-theme) .ask-mode .ask-chips button { background:transparent; color:var(--a-fg); border-color:var(--a-line); }
    .ask-mode .mystery-widget-section h4 { display:none; }
    .ask-mode .mystery-widget-section { display:flex; flex-wrap:wrap; gap:8px; margin:0; }
    .ask-mode .mystery-widget-link { display:inline-block; margin:0; padding:5px 10px; border:1px solid var(--a-line); border-radius:999px; font-size:12px; color:var(--a-muted); }
    .ask-mode .mystery-widget-link:hover { background:var(--a-soft); transform:none; }
    .ask-mode .support-link { display:none; }
    .ask-mode .mystery-widget-link[href="https://jovylle.com"] { display:none; } /* a link to the site you are already on */
    .ask-mode .icon-inline { margin-right:4px; }
    .ask-mode .chat-message { border:none; border-radius:12px; padding:9px 12px; font-size:14px; max-width:92%; margin-bottom:10px; }
    .ask-mode .chat-message.user { background:var(--a-accent); color:var(--a-on-accent); }
    .ask-mode .chat-message.assistant { background:var(--a-soft); color:var(--a-fg); }
    :host(.dark-theme) .ask-mode .chat-message.user { background:var(--a-accent); color:var(--a-on-accent); }
    :host(.dark-theme) .ask-mode .chat-message.assistant { background:var(--a-soft); color:var(--a-fg); }
    .ask-mode .chat-message a { color:var(--a-accent); }
    .ask-mode .ask-card { border:1px solid var(--a-line); border-radius:12px; padding:10px; margin:0 0 12px; background:transparent; color:var(--a-fg); }
    :host(.dark-theme) .ask-mode .ask-card { background:transparent; border-color:var(--a-line); color:var(--a-fg); }
    .ask-mode .ask-card img { max-height:170px; }
    .ask-mode .ask-card video, .ask-mode .ask-card iframe, .ask-mode .ask-card .ask-play { max-height:180px; }
    .ask-mode .ask-card h5 { margin:10px 0 4px; font-size:15px; }
    .ask-mode .ask-card p { font-size:13px; line-height:1.5; }
    .ask-mode .ask-card .ask-tech { font-size:12px; color:var(--a-muted); opacity:1; margin-top:6px; }
    .ask-mode .ask-card .ask-links { margin-top:10px; }
    .ask-mode .ask-card .ask-links a { border:1px solid var(--a-line); border-radius:8px; padding:5px 10px; font-size:12px; color:var(--a-fg); }
    .ask-mode .ask-links a { border:1px solid var(--a-line); border-radius:8px; padding:5px 10px; font-size:12px; color:var(--a-fg); text-decoration:none; }
    .ask-mode .ask-card .ask-links a:hover { background:var(--a-soft); }
    :host(.dark-theme) .ask-mode .ask-card .ask-links a { color:var(--a-fg); border-color:var(--a-line); }
    .ask-mode .ask-strip { gap:8px; margin-top:8px; }
    .ask-mode .ask-thumb { width:64px; height:44px; border:2px solid transparent; border-radius:8px; opacity:.75; }
    .ask-mode .ask-thumb.on { border-color:var(--a-accent); opacity:1; }
    .ask-mode .chat-input { border:1px solid var(--a-line) !important; border-radius:10px !important; background:transparent; color:var(--a-fg); padding:10px 12px !important; }
    .ask-mode .chat-send { background:var(--a-accent) !important; color:var(--a-on-accent) !important; border-radius:10px !important; padding:10px 16px !important; }
    .ask-mode .chat-send:hover { opacity:.88; }

    /* Status line, typing dots, source tag, error bubble (ask mode only) */
    .ask-mode .mystery-widget-heading { display:flex; flex-direction:column; gap:2px; min-width:0; }
    .ask-status { display:flex; align-items:center; gap:6px; font-size:11px; color:var(--a-muted); }
    .ask-status .dot { width:7px; height:7px; border-radius:50%; background:#22c55e; box-shadow:0 0 0 3px rgba(34,197,94,.18); flex:none; }
    .ask-status.busy .dot { background:#f59e0b; box-shadow:0 0 0 3px rgba(245,158,11,.2); animation:askPulse 1s ease-in-out infinite; }
    .ask-status.down .dot { background:#ef4444; box-shadow:0 0 0 3px rgba(239,68,68,.18); }
    @keyframes askPulse { 50% { opacity:.35; } }
    .ask-mode .typing-indicator { font-style:normal !important; color:var(--a-muted) !important; font-size:12px !important; padding:4px 2px 8px !important; display:flex; align-items:center; gap:8px; }
    .ask-mode .typing-indicator[style*="display: none"] { display:none !important; }
    .dots { display:inline-flex; gap:3px; }
    .dots i { width:5px; height:5px; border-radius:50%; background:currentColor; animation:askBounce 1.1s ease-in-out infinite; }
    .dots i:nth-child(2) { animation-delay:.15s; } .dots i:nth-child(3) { animation-delay:.3s; }
    @keyframes askBounce { 0%,60%,100% { transform:translateY(0); opacity:.45; } 30% { transform:translateY(-3px); opacity:1; } }
    .ask-src { font-size:11px; color:var(--a-muted); margin:-4px 2px 12px; clear:both; }
    .ask-mode > .chat-container .ask-links, .ask-mode .chat-messages > .ask-links { margin:0 0 14px; }
    .ask-mode .chat-message.error { background:transparent; border:1px solid #ef4444; color:var(--a-fg); }
    .ask-mode .chat-message.error button { margin-top:8px; display:block; font-size:12px; padding:5px 12px; border:1px solid var(--a-line); border-radius:8px; background:transparent; color:var(--a-fg); cursor:pointer; }
    .ask-mode .chat-message.error button:hover { background:var(--a-soft); }
    @media (prefers-reduced-motion: reduce) { .ask-status .dot, .dots i { animation:none !important; } }
    .ask-mode .mystery-widget-container { max-width:calc(100vw - 40px); }
    /* Full page in ask mode: the host fills the viewport (no 40px strip), the panel is centered and not shifted by the closed-panel offsets. */
    :host(.fullscreen) { max-width:none !important; }
    :host(.fullscreen) .ask-mode .mystery-widget-container { bottom:auto !important; right:auto !important; max-width:960px !important; width:calc(100vw - 20px) !important; height:calc(100vh - 40px) !important; height:calc(100dvh - 40px) !important; max-height:calc(100vh - 40px) !important; }
    :host(.fullscreen) .ask-mode .ask-card img { max-height:260px; }
    @media (max-width: 640px) {
      :host(.fullscreen) { padding:0 !important; }
      :host(.fullscreen) .ask-mode .mystery-widget-container { max-width:none !important; width:100vw !important; height:100vh !important; height:100dvh !important; max-height:100vh !important; border-radius:0 !important; }
    }
    /* Console mode (home page, ask mode only): after the first message the widget fills the viewport like a chat app. A centered
       column, assistant text without a bubble, the composer pinned at the bottom. Leaving the home page returns to the launcher
       and panel (setHomeMode). On the home page before the first message the launcher is hidden (home-idle): the hero is the UI. */
    :host(.home-idle) .mystery-widget-button { display:none !important; }
    :host(.console) { width:100vw !important; height:100vh !important; height:100dvh !important; top:0 !important; left:0 !important; right:0 !important; bottom:0 !important; max-width:none !important; pointer-events:auto; background:var(--c-bg); }
    :host(.console) { --c-bg:#f6f7f8; }
    :host(.console.dark-theme) { --c-bg:#1E3851; }
    :host(.console) .mystery-widget-button, :host(.console) [data-action="fullscreen"], :host(.console) [data-tab="chat"] { display:none !important; }
    :host(.console) .ask-mode .mystery-widget-container { position:absolute !important; top:0 !important; right:0 !important; bottom:0 !important; left:0 !important; width:100% !important; height:100% !important; max-width:none !important; max-height:none !important; border:0 !important; border-radius:0 !important; box-shadow:none !important; background:transparent !important; transform:none !important; }
    :host(.console) .ask-mode .mystery-widget-header { border-bottom:0; padding:14px 20px; }
    :host(.console) .ask-mode .mystery-widget-content { padding:0 16px 16px; display:flex; justify-content:center; }
    :host(.console) .ask-mode #chatTab { width:100%; max-width:760px; height:100%; }
    :host(.console) .ask-mode .chat-message { max-width:100%; font-size:16px; line-height:1.65; padding:0; background:transparent; margin-bottom:18px; }
    :host(.console) .ask-mode .chat-message.user { max-width:80%; padding:10px 16px; border-radius:18px; background:var(--a-soft); color:var(--a-fg); margin-left:auto; width:fit-content; display:block; }
    :host(.console.dark-theme) .ask-mode .chat-message.user { background:var(--a-soft); color:var(--a-fg); }
    :host(.console.dark-theme) .ask-mode .chat-message.assistant { background:transparent; }
    :host(.console) .ask-mode .chat-messages { padding:8px 4px 0 !important; }
    :host(.console) .ask-mode .chat-input-container { background:var(--a-soft); border:1px solid var(--a-line); border-radius:18px; padding:8px; align-items:center; }
    :host(.console) .ask-mode .chat-input { border:0 !important; background:transparent !important; font-size:16px !important; }
    :host(.console) .ask-mode .chat-input:focus { box-shadow:none; }
    :host(.console) .ask-mode .chat-send { border-radius:12px !important; }
    :host(.console) .ask-mode .ask-card { max-width:100%; }
    .ask-mode * { scrollbar-width:thin; scrollbar-color:var(--a-muted) transparent; }
    @media (max-width: 480px) { .ask-mode .ask-card img { max-height:150px; } }
  `;

  const container = document.createElement('div');
  container.className = 'mystery-widget ' + (density === 'compact' ? 'compact' : 'comfortable') + (askEndpoint ? ' ask-mode' : '');
  const fullscreenTabButton = allowFullPage
    ? `<button class="mystery-widget-tab" data-action="fullscreen" type="button" title="Expand to full page">⛶</button>`
    : '';
  container.innerHTML = `
    <button class="mystery-widget-button" type="button" aria-label="Toggle quick menu" aria-expanded="false" aria-controls="widgetContainer">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>
      </svg>
      <span class="button-badge" id="buttonBadge">0</span>
    </button>
    <div class="mystery-widget-container" id="widgetContainer">
      <div class="mystery-widget-header">
        <div class="mystery-widget-heading">
          <h3 class="mystery-widget-title">${widgetTitle}</h3>
          ${askEndpoint ? '<div class="ask-status" id="askStatus" role="status" aria-live="polite"><span class="dot"></span><span class="lbl">Online and ready</span></div>' : ''}
        </div>
        <div class="mystery-widget-tabs">
          ${askEndpoint ? '<button class="mystery-widget-tab" data-action="clear" type="button" title="New chat" aria-label="New chat">↺</button>' : ''}
          <button class="mystery-widget-tab active" data-tab="chat" type="button">Chat</button>
          <button class="mystery-widget-tab" data-tab="notifications" type="button" style="position:relative; display:none;">
            Alerts
            <span class="notification-badge" id="notificationBadge" style="display:none;">0</span>
          </button>
          ${fullscreenTabButton}
          <button class="mystery-widget-tab" data-action="theme" type="button" title="Toggle theme">☾</button>
        </div>
      </div>
      <div class="mystery-widget-content">
        <div id="chatTab" class="mystery-widget-tab-content">
          <div class="chat-container" style="height:100%; display:flex; flex-direction:column;">
            <div class="chat-messages" id="chatMessages" style="flex:1; overflow-y:auto; padding:0; background:transparent; border:none; margin-bottom:8px; border-radius:0; min-height:0;">
              <!-- Quick Links shown here initially -->
              <div id="chatWelcome" class="chat-welcome">
                ${askEndpoint ? '<div class="ask-chips" id="askChips" aria-label="Suggested questions"></div>' : ''}
                <div class="mystery-widget-section">
                  <h4 style="margin:0 0 8px 0; font-size:14px; font-weight:600; color:#495057;">
                    <span class="icon-inline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 1 7 0l2 2a5 5 0 0 1-7 7l-2-2"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l2-2"/></svg></span>
                    Quick Links
                  </h4>
                  <a href="https://jovylle.com" class="mystery-widget-link" target="_blank">
                    <span class="icon-inline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v11H3z"/><path d="M8 7V5h8v2"/></svg></span>
                    Portfolio
                  </a>
                  <a href="#support" class="mystery-widget-link support-link">
                    <span class="icon-inline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 18h.01"/><path d="M9.09 9a3 3 0 1 1 5.82 1c0 2-3 3-3 3"/></svg></span>
                    Support
                  </a>
                  <a href="#" class="mystery-widget-link feedback-link" target="_blank" style="display:none;">
                    <span class="icon-inline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span>
                    Feedback
                  </a>
                </div>
              </div>
            </div>
            <div class="typing-indicator" id="typingIndicator" style="display:none; padding:8px 12px; color:#6c757d; font-style:italic; font-size:13px;">${askEndpoint ? '<span class="dots"><i></i><i></i><i></i></span> Thinking…' : 'AI is typing...'}</div>
            <div class="chat-input-container" style="display:flex; gap:8px; flex-shrink:0;">
              <input class="chat-input" id="chatInput" maxlength="2000" placeholder="${askEndpoint ? 'Ask this site anything…' : 'Ask me anything...'}" style="flex:1; padding:8px 12px; border:1px solid #dee2e6; border-radius:6px; font-size:14px; outline:none;" />
              <button class="chat-send" type="button" style="padding:8px 16px; background:#6c757d; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:14px; font-weight:500;">Send</button>
            </div>
          </div>
        </div>
        <div id="notificationsTab" class="mystery-widget-tab-content" style="display:none;">
          <div class="notifications-container" id="notificationsContainer">
            <div class="notification-empty">No notifications yet</div>
          </div>
        </div>
      </div>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(container);
  document.body.appendChild(host);

  // Behavior
  const state = {
    isOpen: false,
    currentTab: 'chat',
    skills: ['JavaScript','Vue.js','Nuxt.js','Node.js','TypeScript','Tailwind CSS'],
    projects: [ { name: 'Portfolio' }, { name: 'Reaction Test Game' } ],
    aiSolutions: [],
    notifications: [],
    unreadCount: 0,
    hasStartedChat: false,
    isFullPage: startFullPage,
  };
  let hasAutoOpenedForNotifications = false;
  let isFullPageMode = startFullPage;
  let savedBodyOverflow = null;

  function setTheme(theme) {
    if (theme === 'dark') host.classList.add('dark-theme'); else host.classList.remove('dark-theme');
    localStorage.setItem('jovylle-widget-theme', theme);
    // The site layout listens, so the page and the widget share one theme.
    try { window.dispatchEvent(new CustomEvent('jovylle-widget-theme', { detail: { theme } })); } catch {}
  }
  const savedTheme = localStorage.getItem('jovylle-widget-theme');
  const initTheme = initialThemeAttr || savedTheme || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  setTheme(initTheme);

  const button = shadow.querySelector('.mystery-widget-button');
  const panel = shadow.getElementById('widgetContainer');
  const tabButtons = shadow.querySelectorAll('.mystery-widget-tab[data-tab]');
  const themeBtn = shadow.querySelector('[data-action="theme"]');
  const chatSendBtn = shadow.querySelector('.chat-send');
  const chatInput = shadow.getElementById('chatInput');
  const chatMessages = shadow.getElementById('chatMessages');
  const typingIndicator = shadow.getElementById('typingIndicator');
  const aiSolutionsList = shadow.getElementById('aiSolutionsList');
  const notificationsContainer = shadow.getElementById('notificationsContainer');
  const notificationBadge = shadow.getElementById('notificationBadge');
  const buttonBadge = shadow.getElementById('buttonBadge');
  const chatWelcome = shadow.getElementById('chatWelcome');
  const headerTitle = shadow.querySelector('.mystery-widget-title');
  const supportLink = shadow.querySelector('.support-link');

  function open() {
    state.isOpen = true; panel.classList.add('open'); button.setAttribute('aria-expanded','true');
    if (askEndpoint) { checkAskHealth(); if (window.matchMedia && matchMedia('(hover: hover)').matches) setTimeout(() => chatInput && chatInput.focus(), 50); }
  }
  function close() { state.isOpen = false; panel.classList.remove('open'); button.setAttribute('aria-expanded','false'); }
  function toggle() { state.isOpen ? close() : open(); }

  button.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  document.addEventListener('click', (e) => {
    const path = e.composedPath ? e.composedPath() : [];
    const clickedInside = Array.isArray(path) ? path.includes(host) : host.contains(e.target);
    if (state.isOpen && !clickedInside && !consoleOn) close();
  });
  if (supportLink) {
    supportLink.addEventListener('click', (e) => {
      e.preventDefault();
      const pm = window.ProjectMate;
      if (pm && typeof pm.open === 'function') {
        pm.open();
      } else {
        window.location.hash = 'support';
      }
    });
  }

  tabButtons.forEach((tb) => {
    tb.addEventListener('click', () => switchTab(tb.getAttribute('data-tab')));
  });

  function switchTab(tab) {
    state.currentTab = tab;
    tabButtons.forEach(el => el.classList.remove('active'));
    const current = Array.from(tabButtons).find(el => el.getAttribute('data-tab') === tab);
    if (current) current.classList.add('active');
    shadow.getElementById('notificationsTab').style.display = tab === 'notifications' ? 'block' : 'none';
    shadow.getElementById('chatTab').style.display = tab === 'chat' ? 'block' : 'none';
    if (headerTitle) {
      headerTitle.textContent = tab === 'notifications' ? notificationTabTitle : widgetTitle;
    }
    // Mark notifications as read when viewing
    if (tab === 'notifications') {
      state.unreadCount = 0;
      updateNotificationBadge();
      saveNotificationsToStorage();
    }
  }

  function svgMoon(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'}
  function svgSun(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'}
  // initialize theme icon
  themeBtn.innerHTML = (initTheme === 'dark') ? svgSun() : svgMoon();
  themeBtn.addEventListener('click', () => {
    const current = localStorage.getItem('jovylle-widget-theme') || initTheme || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    setTheme(next);
    themeBtn.innerHTML = (next === 'dark') ? svgSun() : svgMoon();
  });


  // Apply position to button and panel inside the host
  function applyPosition() {
    if (isFullPageMode) return;
    // Reset
    Object.assign(button.style, { top: '', bottom: '', left: '', right: '' });
    Object.assign(panel.style, { top: '', bottom: '', left: '', right: '' });
    if (position === 'top-right') {
      button.style.top = '0';
      button.style.right = '0';
      panel.style.top = '80px';
      panel.style.right = '0';
    } else if (position === 'top-left') {
      button.style.top = '0';
      button.style.left = '0';
      panel.style.top = '80px';
      panel.style.left = '0';
    } else if (position === 'bottom-left') {
      button.style.bottom = '0';
      button.style.left = '0';
      panel.style.bottom = '80px';
      panel.style.left = '0';
    } else { // bottom-right default
      button.style.bottom = '0';
      button.style.right = '0';
      panel.style.bottom = '80px';
      panel.style.right = '0';
    }
  }
  applyPosition();

  const fullPageToggleBtn = allowFullPage ? shadow.querySelector('[data-action="fullscreen"]') : null;

  function lockBodyScroll(enable) {
    if (enable) {
      if (savedBodyOverflow === null) {
        savedBodyOverflow = document.body.style.overflow;
      }
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = savedBodyOverflow || '';
      savedBodyOverflow = null;
    }
  }

  function updateFullPageButton() {
    if (!fullPageToggleBtn) return;
    fullPageToggleBtn.textContent = isFullPageMode ? '×' : '⛶';
    fullPageToggleBtn.setAttribute('title', isFullPageMode ? 'Exit full page view' : 'Expand to full page');
    fullPageToggleBtn.setAttribute('aria-label', isFullPageMode ? 'Exit full page chat' : 'Enter full page chat');
  }

  let savedHostCss = null;
  function enterFullPageMode() {
    if (!allowFullPage || isFullPageMode) return;
    isFullPageMode = true;
    state.isFullPage = true;
    savedHostCss = host.style.cssText;
    host.classList.add('fullscreen');
    host.style.setProperty('width', '100vw');
    host.style.setProperty('height', '100vh');
    host.style.setProperty('top', '0');
    host.style.setProperty('right', '0');
    host.style.setProperty('bottom', '0');
    host.style.setProperty('left', '0');
    host.style.setProperty('border-radius', '0');
    panel.style.removeProperty('top');
    panel.style.removeProperty('bottom');
    panel.style.removeProperty('left');
    panel.style.removeProperty('right');
    panel.style.removeProperty('width');
    panel.style.removeProperty('height');
    panel.style.removeProperty('max-height');
    panel.style.removeProperty('border-width');
    panel.style.removeProperty('border-radius');
    lockBodyScroll(true);
    button.style.setProperty('display', 'none');
    updateFullPageButton();
    open();
  }

  function exitFullPageMode() {
    if (!isFullPageMode) return;
    isFullPageMode = false;
    state.isFullPage = false;
    host.classList.remove('fullscreen');
    // Restore the geometry the host had before full page (size and corner). Removing the properties one by one
    // used to drop the original top/right too, which left the launcher off-screen.
    if (savedHostCss !== null) host.style.cssText = savedHostCss;
    savedHostCss = null;
    panel.style.removeProperty('top');
    panel.style.removeProperty('bottom');
    panel.style.removeProperty('left');
    panel.style.removeProperty('right');
    panel.style.removeProperty('width');
    panel.style.removeProperty('height');
    panel.style.removeProperty('max-height');
    panel.style.removeProperty('border-width');
    panel.style.removeProperty('border-radius');
    lockBodyScroll(false);
    button.style.removeProperty('display');
    applyPosition();
    updateFullPageButton();
  }

  function toggleFullPageMode() {
    if (!allowFullPage) return;
    return isFullPageMode ? exitFullPageMode() : enterFullPageMode();
  }

  if (allowFullPage) {
    if (startFullPage) {
      enterFullPageMode();
    } else {
      updateFullPageButton();
    }
  }

  if (fullPageToggleBtn) {
    fullPageToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFullPageMode();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (allowFullPage && isFullPageMode && e.key === 'Escape') {
      exitFullPageMode();
    }
  });


  async function loadAISolutions() {
    try {
      const res = await fetch('https://pocket.uft1.com/data/highlights.json');
      const data = await res.json();
      state.aiSolutions = Array.isArray(data?.highlights)
        ? data.highlights
        : Array.isArray(data)
          ? data
          : [];
      if (aiSolutionsList) {
        const top = state.aiSolutions.slice(0, 3);
        aiSolutionsList.innerHTML = top.map(h => {
          const primaryLink = h.link || (Array.isArray(h.links) && h.links[0]?.url);
          const tag = h.tag ? `<span style="color:#6c757d;">${h.tag}</span>` : '';
          const year = h.year ? `<span style="color:#6c757d; margin-left:6px;">${h.year}</span>` : '';
          const content = `
            <strong>${h.title}</strong>
            ${tag ? ' · ' + tag : ''}
            ${year}
          `;

          if (primaryLink) {
            return `<a href="${primaryLink}" target="_blank" class="mystery-widget-link">${content}</a>`;
          }
          return `<span class="mystery-widget-link">${content}</span>`;
        }).join('');
      }
    } catch (e) {
      if (aiSolutionsList) aiSolutionsList.innerHTML = '<div style="color:#6c757d; font-size:14px;">AI Solutions unavailable</div>';
    }
  }
  loadAISolutions();

  function getChatbotEndpoint() {
    if (customChatbotEndpoint) return customChatbotEndpoint;
    // Ask mode runs on this site's own pages, so use its own function. The absolute production URL made preview
    // deployments fail (CORS) and never tested the code in front of the visitor.
    if (askEndpoint) return '/api/chatbot';
    return 'https://jovylle.com/api/chatbot';
  }

  // ---- Site-data answers (data-ask-endpoint). Built with DOM calls, never innerHTML, so API text cannot inject markup. ----
  const safeUrl = (u) => /^https?:\/\//i.test(String(u)) || String(u).startsWith('/');
  function el(tag, text, cls) { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }

  // Media viewer: one main slot plus a thumbnail strip when there is more than one item.
  // Images open in a lightbox on click; videos use native controls; YouTube loads only after Play.
  let lightbox = null;
  function openLightbox(src, caption) {
    if (!lightbox) {
      lightbox = el('div', '', 'ask-lightbox');
      lightbox.addEventListener('click', () => { lightbox.style.display = 'none'; });
      panel.appendChild(lightbox);
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lightbox) lightbox.style.display = 'none'; });
    }
    lightbox.textContent = '';
    const img = document.createElement('img'); img.src = src; img.alt = caption || '';
    lightbox.appendChild(img);
    if (caption) lightbox.appendChild(el('p', caption));
    lightbox.appendChild(el('span', 'Click or press Esc to close', 'ask-lightbox-hint'));
    lightbox.style.display = 'flex';
  }

  function mediaMain(item) {
    const wrap = el('div', '', 'ask-main');
    if (item.kind === 'video' && safeUrl(item.src)) {
      const vid = document.createElement('video');
      vid.src = item.poster ? item.src : item.src + '#t=0.5'; vid.controls = true; vid.preload = 'metadata'; vid.setAttribute('playsinline', '');
      if (item.poster && safeUrl(item.poster)) vid.poster = item.poster;
      wrap.appendChild(vid);
    } else if (item.kind === 'youtube' && /^[\w-]{6,20}$/.test(item.src)) {
      const play = el('button', '▶ Play demo', 'ask-play'); play.type = 'button';
      play.addEventListener('click', () => {
        const f = document.createElement('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + item.src + '?autoplay=1';
        f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.title = 'Project demo';
        play.replaceWith(f);
      });
      wrap.appendChild(play);
    } else if (item.kind === 'image' && safeUrl(item.src)) {
      const img = document.createElement('img'); img.src = item.src; img.alt = item.caption || ''; img.loading = 'lazy';
      img.className = 'ask-zoom'; img.title = 'Click to enlarge';
      img.addEventListener('click', () => openLightbox(item.src, item.caption));
      img.addEventListener('error', () => { wrap.style.display = 'none'; });
      wrap.appendChild(img);
    }
    if (item.placeholder) wrap.appendChild(el('span', 'Placeholder' + (item.caption ? ': ' + item.caption : ''), 'ask-badge'));
    else if (item.caption) wrap.appendChild(el('p', item.caption, 'ask-caption'));
    return wrap;
  }

  function buildMediaViewer(items) {
    const list = (items || []).filter((m) => m && !m.placeholder && (m.kind === 'youtube' || safeUrl(m.src)));
    if (!list.length) return null;
    const viewer = el('div', '', 'ask-viewer');
    let main = mediaMain(list[0]);
    viewer.appendChild(main);
    if (list.length > 1) {
      const strip = el('div', '', 'ask-strip');
      list.forEach((m, i) => {
        const t = el('button', m.kind === 'image' ? '' : (m.kind === 'youtube' ? '▶' : '▶'), 'ask-thumb'); t.type = 'button';
        t.setAttribute('aria-label', (m.kind === 'image' ? 'Image ' : 'Video ') + (i + 1));
        if (m.kind === 'image' && safeUrl(m.src)) t.style.backgroundImage = 'url("' + m.src.replace(/"/g, '%22') + '")';
        if (i === 0) t.classList.add('on');
        t.addEventListener('click', () => {
          strip.querySelectorAll('.ask-thumb').forEach((n) => n.classList.remove('on')); t.classList.add('on');
          const next = mediaMain(m); main.replaceWith(next); main = next;
        });
        strip.appendChild(t);
      });
      viewer.appendChild(strip);
    }
    return viewer;
  }

  function buildLinks(links) {
    const row = el('div', '', 'ask-links');
    (links || []).forEach((l) => {
      if (!l || !safeUrl(l.url)) return;
      const a = el('a', (l.label || 'Open') + ' ↗'); a.href = l.url; a.target = '_blank'; a.rel = 'noopener';
      row.appendChild(a);
    });
    return row;
  }

  function buildProjectCard(b) {
    const card = el('div', '', 'ask-card');
    const viewer = buildMediaViewer(b.media);
    if (viewer) card.appendChild(viewer);
    card.appendChild(el('h5', b.title));
    if (b.description) card.appendChild(el('p', b.description));
    if (b.tech && b.tech.length) card.appendChild(el('p', b.tech.join(' · '), 'ask-tech'));
    card.appendChild(buildLinks(b.links));
    return card;
  }

  function addAskBlocks(blocks) {
    const before = chatMessages.lastElementChild;
    blocks.forEach((b) => {
      if (b.type === 'text') addChatMessage(b.text, 'assistant');
      else if (b.type === 'project') { chatMessages.appendChild(buildProjectCard(b)); }
      else if (b.type === 'media') { const card = el('div', '', 'ask-card'); const v = buildMediaViewer(b.items); if (v) { card.appendChild(v); chatMessages.appendChild(card); } }
      else if (b.type === 'links') { chatMessages.appendChild(buildLinks(b.links)); }
    });
    // Scroll to the start of this answer (the question above it stays in view), not to the end of a long card list.
    const first = before ? before.nextElementSibling : chatMessages.firstElementChild;
    const anchor = before && before.classList.contains('user') ? before : first;
    if (anchor) chatMessages.scrollTop += anchor.getBoundingClientRect().top - chatMessages.getBoundingClientRect().top - 4;
    else chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // Returns true when the site-data answerer handled the message (so no model call is made).
  async function tryAskEndpoint(message) {
    if (!askEndpoint) return false;
    const askStartedAt = Date.now();
    try {
      const r = await fetch(askEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: message }) });
      if (r.status === 429) { addChatMessage('Too many questions. Try again in a few minutes.', 'assistant'); return true; }
      if (!r.ok) return false;
      const data = await r.json();
      if (!data.matched) return false;
      // Site-data replies come back in milliseconds. A short pause (about 0.7 to 1.8 s, longer for longer answers) keeps
      // the "Thinking…" state visible so the reply does not jump in. The reply is still tagged "From site data".
      if (askEndpoint) {
        const chars = (Array.isArray(data.blocks) ? data.blocks : []).reduce((n, b) => n + (b && b.type === 'text' ? String(b.text || '').length : 0), 0) || String(data.answer || '').length;
        const wait = Math.min(1800, 700 + chars * 6) - (Date.now() - askStartedAt);
        if (wait > 0) await new Promise((res) => setTimeout(res, wait));
      }
      addAskBlocks(Array.isArray(data.blocks) && data.blocks.length ? data.blocks : [{ type: 'text', text: data.answer }]);
      return true;
    } catch { return false; }
  }

  // Status line in the header (ask mode): ok = Ready, busy = Thinking, down = model unreachable.
  const askStatusEl = shadow.getElementById('askStatus');
  function setStatus(kind, label) {
    if (!askStatusEl) return;
    askStatusEl.className = 'ask-status' + (kind === 'ok' ? '' : ' ' + kind);
    askStatusEl.querySelector('.lbl').textContent = label;
  }
  let healthChecked = false;
  // One cheap check the first time the panel opens: /api/ask answers a greeting without any model call.
  async function checkAskHealth() {
    if (healthChecked || !askEndpoint) return;
    healthChecked = true;
    try {
      const r = await fetch(askEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'hi' }) });
      if (r.ok) setStatus('ok', 'Online and ready'); else setStatus('down', 'Offline');
    } catch { setStatus('down', 'Offline'); }
  }
  function addSourceTag(label) { if (askEndpoint) { const t = el('div', label, 'ask-src'); chatMessages.appendChild(t); } }
  function addErrorMessage(text, retryMessage) {
    const div = el('div', '', 'chat-message assistant error');
    div.appendChild(el('span', text));
    const b = el('button', 'Try again'); b.type = 'button';
    b.addEventListener('click', () => { div.remove(); sendChatMessage(retryMessage, true); });
    div.appendChild(b);
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  function clearChat() {
    Array.from(chatMessages.children).forEach((n) => { if (n !== chatWelcome) n.remove(); });
    if (chatWelcome) chatWelcome.style.display = '';
    state.hasStartedChat = false;
    setStatus('ok', 'Online and ready');
    chatInput.focus();
  }
  const clearBtn = shadow.querySelector('[data-action="clear"]');
  if (clearBtn) clearBtn.addEventListener('click', (e) => { e.stopPropagation(); clearChat(); exitConsole(true); });

  // One id per page load, sent with model requests so the server can group a conversation.
  const chatSessionId = (window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'w' + Date.now() + Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  async function sendChatMessage(preset, isRetry) {
    if (chatSendBtn.disabled && !isRetry) return;
    const message = (typeof preset === 'string' ? preset : chatInput.value).trim(); if (!message) return;
    
    // Hide welcome content on first message
    if (!state.hasStartedChat && chatWelcome) {
      chatWelcome.style.display = 'none';
      state.hasStartedChat = true;
    }
    
    if (!isRetry) addChatMessage(message, 'user');
    chatInput.value = ''; chatSendBtn.disabled = true; typingIndicator.style.display = askEndpoint ? 'flex' : 'block';
    setStatus('busy', 'Thinking…');
    let budgetHit = false;
    if (await tryAskEndpoint(message)) {
      typingIndicator.style.display = 'none'; chatSendBtn.disabled = false;
      addSourceTag('From site data'); setStatus('ok', 'Online and ready'); return;
    }
    try {
      const apiUrl = getChatbotEndpoint();
      
      // Use custom AI context from host or default
      const context = aiContext || `You are a helpful assistant. Skills: ${state.skills.join(', ')}. Projects: ${state.projects.map(p => p.name).join(', ')}.`;
      
      console.log('🤖 AI Context being used:', context.substring(0, 100) + '...');
      
      const resp = await fetch(apiUrl, { 
        method:'POST', 
        headers:{'Content-Type':'application/json'}, 
        body: JSON.stringify({ 
          message, 
          sessionId: askEndpoint ? chatSessionId : undefined,
          context: context,
          skills: state.skills, 
          projects: state.projects, 
          aiSolutions: state.aiSolutions 
        }) 
      });
      if (askEndpoint && !resp.ok) { if (resp.status === 429 && /budget/i.test(resp.statusText + (await resp.clone().text().catch(() => '')))) budgetHit = true; throw new Error('model ' + resp.status); }
      const data = await resp.json();
      const ai = data.choices?.[0]?.message?.content || 'Sorry, I could not process your request.';
      typingIndicator.style.display = 'none';
      addChatMessage(ai, 'assistant');
      addSourceTag('AI answer');
      setStatus('ok', 'Online and ready');
    } catch (e) {
      typingIndicator.style.display = 'none';
      if (askEndpoint) {
        // Fallback: ask the site-data endpoint again in loose mode (weaker matches allowed, always a reply), then
        // offer a retry for the AI model. If that also fails, show only the error bubble.
        setStatus('down', budgetHit ? 'AI limit reached for today' : 'AI model unavailable');
        let shown = false;
        try {
          const r = await fetch(askEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: message, loose: true }) });
          if (r.ok) {
            const d = await r.json();
            addChatMessage(budgetHit ? 'The AI part of this chat has hit its daily limit. Here is the closest answer from my site data:' : 'The AI model is unavailable right now. Here is the closest answer from my site data:', 'assistant');
            addAskBlocks(Array.isArray(d.blocks) && d.blocks.length ? d.blocks : [{ type: 'text', text: d.answer }]);
            addSourceTag('From site data (AI unavailable)');
            shown = true;
          }
        } catch {}
        if (!shown) addErrorMessage("I couldn't reach the AI model just now. Questions about my projects, skills, work history and contact details still work.", message);
      } else {
        addChatMessage("Sorry, I'm having trouble right now.", 'assistant');
      }
    } finally { chatSendBtn.disabled = false; }
  }
  // Simple markdown parser (no dependencies)
  function parseMarkdown(text) {
    let html = text;
    
    // Escape HTML
    html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    
    // Bold: **text** or __text__
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');
    
    // Italic: *text* or _text_
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // Underscore italics only around whole words, so snake_case names (terminal_title_stripped) stay intact.
    html = html.replace(/(^|[\s(])_([^_\n]+?)_(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');
    
    // Inline code: `code`
    html = html.replace(/`(.+?)`/g, '<code>$1</code>');
    
    // Links: [text](url)
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>');
    
    // Line breaks
    html = html.replace(/\n/g, '<br>');
    
    return html;
  }

  function addChatMessage(text, who) {
    const div = document.createElement('div');
    div.className = 'chat-message ' + who;
    
    // Apply markdown for assistant messages
    if (who === 'assistant') {
      div.innerHTML = parseMarkdown(text);
    } else {
      div.textContent = text;
    }
    
    chatMessages.appendChild(div);
    // Ensure newest message is visible within the scroll container only
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  chatSendBtn.addEventListener('click', () => sendChatMessage());
  chatInput.addEventListener('keypress', (e)=>{ if (e.key === 'Enter' && !e.isComposing) sendChatMessage(); });

  const askChipsBox = shadow.getElementById('askChips');
  if (askChipsBox) {
    ['Show me something cool', 'How does this chat work?', 'Can an AI agent use this site?'].forEach((q) => {
      const b = el('button', q); b.type = 'button';
      b.addEventListener('click', () => sendChatMessage(q));
      askChipsBox.appendChild(b);
    });
  }

  // Apply configuration flags
  (function applyConfig(){
    if (hidePortfolio) {
      const link = shadow.querySelector('.mystery-widget-link[href="https://jovylle.com"]');
      if (link) link.style.display = 'none';
    }
    
    // Setup feedback link
    const feedbackLink = shadow.querySelector('.feedback-link');
    if (feedbackUrl && feedbackLink) {
      feedbackLink.href = feedbackUrl;
      feedbackLink.style.display = 'block';
    }
    
    // Hide quick link pointing to the current host
    Array.from(shadow.querySelectorAll('a.mystery-widget-link[href]')).forEach(a => {
      try {
        const href = a.getAttribute('href');
        if (!href || href === '#') return; // Skip feedback placeholder
        const targetHost = new URL(href, location.href).hostname.replace(/^www\./,'');
        const currentHost = location.hostname.replace(/^www\./,'');
        if (targetHost === currentHost) {
          a.style.display = 'none';
        }
      } catch {}
    });
  })();

  // ===== Notification System =====
  function updateNotificationBadge() {
    const notifTab = Array.from(tabButtons).find(b => b.getAttribute('data-tab') === 'notifications');
    
    // Hide entire tab if no notifications
    if (state.notifications.length === 0) {
      if (notifTab) notifTab.style.display = 'none';
      notificationBadge.style.display = 'none';
      buttonBadge.style.display = 'none';
      // Switch to chat tab if currently on notifications
      if (state.currentTab === 'notifications') {
        switchTab('chat');
      }
      return;
    }
    
    // Show tab when there are notifications
    if (notifTab) notifTab.style.display = '';
    
    // Update badges
    if (state.unreadCount > 0) {
      const badgeText = state.unreadCount > 99 ? '99+' : state.unreadCount;
      notificationBadge.textContent = badgeText;
      notificationBadge.style.display = 'block';
      
      // Update button badge (on the floating button)
      buttonBadge.textContent = badgeText;
      buttonBadge.style.display = 'block';
    } else {
      notificationBadge.style.display = 'none';
      buttonBadge.style.display = 'none';
    }
  }

function handleAutoOpenForNotifications() {
  if (!autoOpenOnNotifications || hasAutoOpenedForNotifications) return;
  if (state.notifications.length === 0 || state.unreadCount === 0) return;
  hasAutoOpenedForNotifications = true;
  open();
  switchTab('notifications');
}

  function saveNotificationsToStorage() {
    try {
      localStorage.setItem('jovylle-widget-notifications', JSON.stringify({
        notifications: state.notifications,
        unreadCount: state.unreadCount
      }));
    } catch (e) {
      console.warn('Failed to save notifications to localStorage:', e);
    }
  }

  function loadNotificationsFromStorage() {
    try {
      const saved = localStorage.getItem('jovylle-widget-notifications');
      if (saved) {
        const data = JSON.parse(saved);
        state.notifications = data.notifications || [];
        state.unreadCount = data.unreadCount || 0;
        renderNotifications();
        updateNotificationBadge();
        handleAutoOpenForNotifications();
      }
    } catch (e) {
      console.warn('Failed to load notifications from localStorage:', e);
    }
  }

  function renderNotifications() {
    if (state.notifications.length === 0) {
      notificationsContainer.innerHTML = '<div class="notification-empty">No notifications yet</div>';
      return;
    }
    
    notificationsContainer.innerHTML = state.notifications.map((notif, index) => {
      const timeStr = notif.timestamp ? new Date(notif.timestamp).toLocaleString() : '';
      return `
        <div class="notification-item ${notif.type || 'info'}" data-notif-id="${notif.id}">
          <div class="notification-item-header">
            <div class="notification-item-title">${notif.title || 'Notification'}</div>
            <button class="notification-item-close" data-notif-index="${index}" type="button" aria-label="Close notification">×</button>
          </div>
          ${notif.message ? `<div class="notification-item-body">${notif.message}</div>` : ''}
          ${timeStr ? `<div class="notification-item-time">${timeStr}</div>` : ''}
        </div>
      `;
    }).join('');
    
    // Add close button handlers
    notificationsContainer.querySelectorAll('.notification-item-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const index = parseInt(btn.getAttribute('data-notif-index'));
        removeNotification(index);
      });
    });
  }

  function addNotification(notification) {
    // Validate notification object
    if (!notification || typeof notification !== 'object') {
      console.error('Invalid notification object');
      return;
    }
    
    const notif = {
      id: notification.id || `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: notification.type || 'info', // info, success, warning, error
      title: notification.title || 'Notification',
      message: notification.message || '',
      timestamp: notification.timestamp || Date.now(),
      persistent: notification.persistent !== false, // default true
    };

    if (state.notifications.some(n => n.id === notif.id)) {
      return notif.id;
    }
    
    state.notifications.unshift(notif); // Add to beginning
    state.unreadCount++;
    
    // Limit to 50 notifications
    if (state.notifications.length > 50) {
      state.notifications = state.notifications.slice(0, 50);
    }
    
    renderNotifications();
    updateNotificationBadge();
    saveNotificationsToStorage();
    handleAutoOpenForNotifications();
    
    // Auto-remove non-persistent notifications after 10 seconds if not viewing
    if (!notif.persistent && state.currentTab !== 'notifications') {
      setTimeout(() => {
        const idx = state.notifications.findIndex(n => n.id === notif.id);
        if (idx !== -1) removeNotification(idx);
      }, 10000);
    }
    
    return notif.id;
  }

  function removeNotification(indexOrId) {
    let index = indexOrId;
    if (typeof indexOrId === 'string') {
      index = state.notifications.findIndex(n => n.id === indexOrId);
    }
    
    if (index >= 0 && index < state.notifications.length) {
      state.notifications.splice(index, 1);
      renderNotifications();
      updateNotificationBadge();
      saveNotificationsToStorage();
    }
  }

  function clearAllNotifications() {
    state.notifications = [];
    state.unreadCount = 0;
    renderNotifications();
    updateNotificationBadge();
    saveNotificationsToStorage();
  }

  function getNotifications() {
    return [...state.notifications];
  }

  function matchesNotificationTags(notification) {
    if (!notification || notificationTagFilters.length === 0) return true;
    const notifTags = Array.isArray(notification.tags)
      ? notification.tags
          .filter((tag) => typeof tag === 'string')
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean)
      : [];
    if (notifTags.length === 0) {
      return notificationTagFilters.includes('all');
    }
    return notifTags.some((tag) => notificationTagFilters.includes(tag));
  }

  async function fetchJson(url) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) {
        console.warn(`Notification loader: ${res.status} ${res.statusText} at ${url}`);
        return null;
      }
      return await res.json();
    } catch (error) {
      console.warn('Notification loader: failed to fetch', url, error);
      return null;
    }
  }

  async function loadExternalNotifications() {
    if (!notificationIndexUrl) {
      return;
    }
    const effectiveLimit = Number.isFinite(notificationLimit) && notificationLimit > 0 ? notificationLimit : 10;
    let indexData = await fetchJson(notificationIndexUrl);
    // For NEW_NOTIFICATION_INDEX ( /data/notifications.json ) the bundles live at
    // /data/notifications/<slug>.json — so base is .../data/notifications/.
    // For legacy (.../notifications/index.json) base is .../notifications/.
    function baseForUrl(url) {
      if (url === NEW_NOTIFICATION_INDEX) return 'https://content.jovylle.com/data/notifications/';
      if (url.endsWith('/data/notifications.json')) return url.replace(/\/[^\/]+$/, '/').replace(/\/data\/$/, '/data/notifications/');
      return url.replace(/\/[^\/]+$/, '/');
    }
    let baseUrl = baseForUrl(notificationIndexUrl);
    const collected = [];

    // Fallback: if the new endpoint 404s and caller used the new URL implicitly,
    // try the legacy path once (and vice-versa). Keeps old embeds alive.
    if (!indexData && !explicitNotificationIndex) {
      const fallbackUrl = notificationIndexUrl === NEW_NOTIFICATION_INDEX
        ? LEGACY_NOTIFICATION_INDEX
        : NEW_NOTIFICATION_INDEX;
      console.warn(`Notification loader: ${notificationIndexUrl} unavailable, trying ${fallbackUrl}`);
      indexData = await fetchJson(fallbackUrl);
      if (indexData) baseUrl = baseForUrl(fallbackUrl);
    }

    // New vault format: { notifications: [{ slug, title, count, date }] }
    // One fetch per slug at /data/notifications/<slug>.json
    if (indexData && Array.isArray(indexData.notifications) && indexData.notifications[0]?.slug) {
      // Separate pinned and dated bundles. Pinned has date === '' and should always load.
      const entries = indexData.notifications;
      const pinnedEntries = entries.filter(e => e.slug === 'pinned');
      const datedEntries = entries.filter(e => e.slug !== 'pinned')
        .sort((a, b) => (b.date || b.slug).localeCompare(a.date || a.slug))
        .slice(0, effectiveLimit);

      // Always include pinned first (if not already limited out)
      const slugsToFetch = [...pinnedEntries.map(e => e.slug), ...datedEntries.map(e => e.slug)];
      // Dedup and cap total fetches to limit + pinned
      const uniqueSlugs = [...new Set(slugsToFetch)].slice(0, effectiveLimit + pinnedEntries.length);

      await Promise.all(
        uniqueSlugs.map(async (slug) => {
          const fileUrl = new URL(`${slug}.json`, baseUrl).href;
          const payload = await fetchJson(fileUrl);
          if (payload && Array.isArray(payload.notifications)) {
            collected.push(...payload.notifications);
          }
        })
      );
      // No extra pinned fetch needed — already included
    } else if (indexData && Array.isArray(indexData.files)) {
      // Legacy static format: { files: ["pinned.json", "2026-08-22.json", ...] }
      const filesToFetch = indexData.files.slice(0, effectiveLimit);
      await Promise.all(
        filesToFetch.map(async (fileName) => {
          if (typeof fileName !== 'string') return;
          const fileUrl = new URL(fileName, baseUrl).href;
          const payload = await fetchJson(fileUrl);
          if (payload && Array.isArray(payload.notifications)) {
            collected.push(...payload.notifications);
          }
        })
      );
    }

    if (!indexData) {
      console.warn('Notification loader: skipping indexed fetch because index was unavailable.');
    }

    // For legacy format, pinned.json is fetched separately. For new format it's
    // already in collected, but re-fetch as fallback if we got nothing.
    let pinnedNotifications = [];
    const alreadyHasPinned = collected.some(n => n.id && String(n.id).includes('pinned'));
    if (!alreadyHasPinned) {
      const pinnedPayload = await fetchJson(new URL('pinned.json', baseUrl).href);
      pinnedNotifications = (pinnedPayload && Array.isArray(pinnedPayload.notifications))
        ? pinnedPayload.notifications
        : [];
    }

    const dynamicNotifications = collected
      .filter(n => !String(n.id || '').includes('pinned'))
      .filter(matchesNotificationTags)
      .sort((a, b) => new Date(b.timestamp || b.date || 0) - new Date(a.timestamp || a.date || 0))
      .slice(0, effectiveLimit);

    // Normalize types: CMS may emit "announcement" etc. — map to widget's 4 colors.
    function normalizeType(t) {
      const allowed = ['info', 'success', 'warning', 'error'];
      if (allowed.includes(t)) return t;
      if (t === 'announcement') return 'info';
      return 'info';
    }
    [...pinnedNotifications, ...dynamicNotifications].forEach(n => { if (n.type) n.type = normalizeType(n.type); });

    pinnedNotifications
      .filter(matchesNotificationTags)
      .forEach(addNotification);

    dynamicNotifications.reverse().forEach(addNotification);
    handleAutoOpenForNotifications();
  }

  // Load saved notifications on init
  loadNotificationsFromStorage();
  
  // Hide Alerts tab initially if no notifications
  updateNotificationBadge();
  if (notificationIndexUrl) {
    loadExternalNotifications();
  }

  // Inject leaderboard if enabled
  if (showLeaderboard && chatWelcome) {
    const leaderboardSection = document.createElement('div');
    leaderboardSection.className = 'mystery-widget-section';
    leaderboardSection.style.marginTop = '12px';
    leaderboardSection.innerHTML = `
      <h4 style="margin:0 0 8px 0; font-size:14px; font-weight:600; color:#495057; display:flex; align-items:center; justify-content:space-between;">
        <span class="icon-inline">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="5"/>
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
          </svg>
        </span>
        <span style="flex:1">Reaction Test</span>
        <button class="play-button" type="button" style="padding:4px 8px; background:#6c757d; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:11px; font-weight:500;">Play</button>
      </h4>
      <div class="leaderboard" id="inlineLeaderboard">Loading...</div>
    `;
    
    chatWelcome.appendChild(leaderboardSection);
    
    // Add play button handler
    const playBtn = leaderboardSection.querySelector('.play-button');
    if (playBtn) {
      playBtn.addEventListener('click', () => window.open('https://fast.jovylle.com', '_blank'));
    }
    
    // Load leaderboard data
    async function loadLeaderboard() {
      const el = shadow.getElementById('inlineLeaderboard');
      if (!el) return;
      
      el.innerHTML = '<div style="text-align:center;color:#6c757d;font-size:12px;padding:4px;">Loading...</div>';
      
      try {
        const r = await fetch('https://fast.jovylle.com/api/scores?game=reaction&limit=3');
        const data = await r.json();

        const top = (data.scores || []).slice(0, 3);

        if (!top.length) throw new Error('no data');

        el.innerHTML = top.map((p, i) => `
          <div class="leaderboard-row">
            <span class="rank-num">${i + 1}.</span>
            <span>${p.player_name}</span>
            <span>${p.ms}ms</span>
          </div>
        `).join('');
        
      } catch (err) {
        el.innerHTML = '<div style="text-align:center;color:#dc3545;font-size:12px;padding:4px;">Leaderboard unavailable</div>';
      }
    }
    
    loadLeaderboard();
    console.log('🎮 Leaderboard enabled and loaded');
  }

  // Home console (see the console CSS above). setHomeMode(true) is called by the layout on "/". The first ask() there
  // switches to the console; leaving the home page closes it but keeps the conversation in the top-right panel.
  let homeMode = false;
  let consoleOn = false;
  function enterConsole() {
    if (!askEndpoint || consoleOn) return;
    consoleOn = true;
    host.classList.remove('home-idle');
    host.classList.add('console');
    document.documentElement.classList.add('jv-console');
    lockBodyScroll(true);
    open();
  }
  function exitConsole(toHero) {
    if (!consoleOn) return;
    consoleOn = false;
    host.classList.remove('console');
    document.documentElement.classList.remove('jv-console');
    lockBodyScroll(false);
    close();
    if (toHero && homeMode) host.classList.add('home-idle');
  }
  function setHomeMode(on) {
    if (!askEndpoint) return;
    homeMode = !!on;
    if (homeMode) { if (state.hasStartedChat) enterConsole(); else host.classList.add('home-idle'); }
    else { host.classList.remove('home-idle'); exitConsole(false); }
  }

  // Expose minimal API
  window.JovylleInlineWidget = {
    // Opens the chat tab and sends a question (used by the home page prompt chips).
    // open() runs on the next tick: the page's outside-click handler would otherwise close the panel again
    // when the click that triggered ask() bubbles up to document.
    ask: (question) => {
      if (homeMode) enterConsole(); else setTimeout(() => { open(); switchTab('chat'); }, 0);
      return sendChatMessage(String(question || ''));
    },
    setHomeMode,
    open, close, toggle, 
    switchTab, // 'chat' or 'notifications'
    setTheme,
    toggleFullPage: toggleFullPageMode,
    enterFullPage: () => allowFullPage && enterFullPageMode(),
    exitFullPage: () => allowFullPage && exitFullPageMode(),
    // Notification API
    addNotification,
    removeNotification,
    clearAllNotifications,
    getNotifications,
    get state() { return { ...state }; }
  };

  if (openOnLoad) open();
})();

