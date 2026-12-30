(() => {
  'use strict';
  const marker = 'data-ig-popup-toggle-hidden';
  const style = document.createElement('style');
  style.textContent = `[${marker}] { display: none !important; pointer-events: none !important; }`;
  const edits = new Map();
  let enabled = false;
  let queued = false;
  let heartbeat;
  const authWords = /\b(log\s*in|sign\s*in|sign\s*up|join instagram|see more on instagram)\b|войти|вход|зарегистрир|регистрац|больше.*instagram/i;
  const authLink = 'a[href*="/accounts/login"],a[href*="/accounts/signup"],a[href*="/accounts/emailsignup"]';
  function isAuthPrompt(el) {
    // Preserve post viewers, menus, and unrelated dialogs.
    const text = (el.innerText || el.textContent || '').trim();
    const authButton = [...el.querySelectorAll('button,[role="button"]')].some(button =>
      /^(log\s*in|sign\s*in|sign\s*up|войти|вход|зарегистрироваться|создать аккаунт)$/i.test(button.textContent.trim()));
    const upsell = /continue watching|more photos, videos, and ways to connect|продолжить просмотр/i.test(text);
    if (authButton && upsell) return true;
    if (el.querySelector('article,time,a[href*="/p/"],a[href*="/reel/"]')) return false;
    if (!text || text.length > 5000 || (!authButton && !authWords.test(text))) return false;
    return authButton || Boolean(el.querySelector(authLink + ',input[type="password"]')) ||
      /see more on instagram|log in to (continue|see)|войдите.*(продолж|смотр)|войти в instagram/i.test(text);
  }
  function set(el, prop, value) {
    let saved = edits.get(el);
    if (!saved) edits.set(el, saved = new Map());
    if (!saved.has(prop)) saved.set(prop, [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)]);
    if (el.style.getPropertyValue(prop) !== value || el.style.getPropertyPriority(prop) !== 'important')
      el.style.setProperty(prop, value, 'important');
  }
  function restore() {
    for (const [el, saved] of edits) for (const [prop, [value, priority]] of saved) {
      if (value) el.style.setProperty(prop, value, priority);
      else el.style.removeProperty(prop);
    }
    edits.clear();
  }
  function scan() {
    queued = false;
    if (!enabled) return;
    if (!style.isConnected) (document.head || document.documentElement).append(style);
    // Never remove the dedicated login page: the user may deliberately open it.
    if (/^\/accounts\//.test(location.pathname)) {
      document.querySelectorAll(`[${marker}]`).forEach(el => el.removeAttribute(marker));
      restore();
      return;
    }
    // React can reuse the same portal for a post viewer after a login nag.
    for (const el of document.querySelectorAll(`[${marker}]`)) {
      if (!isAuthPrompt(el)) el.removeAttribute(marker);
    }
    const candidates = new Set(document.querySelectorAll('[role="dialog"],[aria-modal="true"]'));
    // Some login nags are fixed overlays without dialog semantics.
    const triggers = [...document.querySelectorAll(authLink),
      ...[...document.querySelectorAll('button,[role="button"]')].filter(el =>
        /^(log\s*in|sign\s*in|sign\s*up|войти|вход|зарегистрироваться|создать аккаунт)$/i.test(el.textContent.trim()))];
    for (const link of triggers) {
      let el = link.parentElement;
      for (let depth = 0; el && el !== document.body && depth < 14; depth++, el = el.parentElement) {
        const css = getComputedStyle(el);
        if (css.position === 'fixed' || (css.position === 'absolute' &&
            el.getBoundingClientRect().height >= innerHeight * .65)) candidates.add(el);
      }
    }
    let found = false;
    for (const el of candidates) {
      if (!isAuthPrompt(el)) continue;
      let target = el;
      // Hide a containing backdrop only if it contains no page or other dialog.
      for (let i = 0; i < 10 && target.parentElement; i++) {
        const parent = target.parentElement;
        if (parent === document.body || parent.querySelector('main,article,header,nav')) break;
        if (parent.querySelectorAll('[role="dialog"],[aria-modal="true"]').length > 1) break;
        // Instagram puts the dimmer beside the dialog inside static wrappers.
        // Climb the isolated portal even when those wrappers aren't fixed.
        if (!isAuthPrompt(parent)) break;
        target = parent;
      }
      if (!target.hasAttribute(marker)) target.setAttribute(marker, '');
      found = true;
    }
    const hidden = document.querySelector(`[${marker}]`);
    const otherDialog = [...document.querySelectorAll('[role="dialog"],[aria-modal="true"]')]
      .some(el => !el.closest(`[${marker}]`) && getComputedStyle(el).display !== 'none' && el.getClientRects().length);
    if ((found || hidden) && !otherDialog) {
      for (const el of [document.documentElement, document.body]) {
        if (!el) continue;
        set(el, 'overflow-y', 'auto');
        set(el, 'pointer-events', 'auto');
        if (getComputedStyle(el).position === 'fixed') set(el, 'position', 'static');
      }
      // Modal libraries can mark the underlying page inert.
      for (const el of document.querySelectorAll('[inert]')) {
        if (!el.closest(`[${marker}]`)) { el.removeAttribute('inert'); el.setAttribute('data-ig-popup-toggle-inert', ''); }
      }
    } else restore();
  }
  function schedule() {
    if (!enabled || queued) return;
    queued = true;
    requestAnimationFrame(scan);
  }
  function toggle(value) {
    enabled = value;
    clearInterval(heartbeat);
    if (enabled) {
      observer.observe(document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style','class','inert','role','aria-modal','href']});
      // Covers delayed Load More responses, CSS animations, and SPA navigation.
      heartbeat = setInterval(schedule, 1000);
      scan();
    }
    else {
      observer.disconnect();
      document.querySelectorAll(`[${marker}]`).forEach(el => el.removeAttribute(marker));
      document.querySelectorAll('[data-ig-popup-toggle-inert]').forEach(el => {el.setAttribute('inert', ''); el.removeAttribute('data-ig-popup-toggle-inert');});
      restore();
      style.remove();
    }
  }
  const observer = new MutationObserver(schedule);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) toggle(changes.enabled.newValue !== false);
  });
  chrome.storage.local.get('enabled').then(({enabled = true}) => toggle(enabled));
  addEventListener('popstate', schedule);
  addEventListener('pageshow', schedule);
  document.addEventListener('click', schedule, true);
})();
