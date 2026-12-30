(() => {
  'use strict';
  const marker = 'data-ig-popup-toggle-hidden';
  const backdropMarker = 'data-ig-popup-toggle-backdrop';
  const style = document.createElement('style');
  style.textContent = `[${marker}] { display: none !important; pointer-events: none !important; }
    [${backdropMarker}] { opacity: 0 !important; pointer-events: none !important; }
    [${backdropMarker}] * { pointer-events: none !important; }`;
  const edits = new Map();
  const inertEdits = new Map();
  let cleanStyles = new WeakMap();
  let cleanInert = new WeakSet();
  let enabled = false;
  let frame = null;
  const authWords = /\b(log\s*in|sign\s*in|sign\s*up|join instagram|see more on instagram)\b|\u0432\u043e\u0439\u0442\u0438|\u0432\u0445\u043e\u0434|\u0437\u0430\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440|\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446|\u0431\u043e\u043b\u044c\u0448\u0435.*instagram/i;
  const authLink = 'a[href*="/accounts/login"],a[href*="/accounts/signup"],a[href*="/accounts/emailsignup"]';
  function isAuthPrompt(el) {
    // Preserve post viewers, menus, and unrelated dialogs.
    const text = (el.innerText || el.textContent || '').trim();
    const authButton = [...el.querySelectorAll('button,[role="button"]')].some(button =>
      /^(log\s*in|sign\s*in|sign\s*up|\u0432\u043e\u0439\u0442\u0438|\u0432\u0445\u043e\u0434|\u0437\u0430\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440\u043e\u0432\u0430\u0442\u044c\u0441\u044f|\u0441\u043e\u0437\u0434\u0430\u0442\u044c \u0430\u043a\u043a\u0430\u0443\u043d\u0442)$/i.test(button.textContent.trim()));
    const upsell = /continue watching|more photos, videos, and ways to connect|\u043f\u0440\u043e\u0434\u043e\u043b\u0436\u0438\u0442\u044c \u043f\u0440\u043e\u0441\u043c\u043e\u0442\u0440/i.test(text);
    if (authButton && upsell) return true;
    if (el.querySelector('article,time,a[href*="/p/"],a[href*="/reel/"]')) return false;
    if (!text || text.length > 5000 || (!authButton && !authWords.test(text))) return false;
    return authButton || Boolean(el.querySelector(authLink + ',input[type="password"]')) ||
      /see more on instagram|log in to (continue|see)|\u0432\u043e\u0439\u0434\u0438\u0442\u0435.*(\u043f\u0440\u043e\u0434\u043e\u043b\u0436|\u0441\u043c\u043e\u0442\u0440)|\u0432\u043e\u0439\u0442\u0438 \u0432 instagram/i.test(text);
  }
  function set(el, prop, value) {
    const current = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
    let saved = edits.get(el);
    if (!saved) edits.set(el, saved = new Map());
    const previous = saved.get(prop);
    if (previous && current[0] === previous.applied && current[1] === 'important') return;
    if (current[0] === value && current[1] === 'important') return;
    // Keep the latest site-owned value if Instagram rewrites a repaired property.
    saved.set(prop, {before: current, applied: value});
    el.style.setProperty(prop, value, 'important');
  }
  function rememberCleanPage() {
    // Capture only when neither a login prompt nor a genuine modal is present.
    cleanStyles = new WeakMap();
    cleanInert = new WeakSet(document.querySelectorAll('[inert]'));
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      cleanStyles.set(el, new Map(['overflow-y', 'pointer-events', 'position'].map(prop =>
        [prop, [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)]])));
    }
  }
  function isLock(prop, value) {
    return (prop === 'overflow-y' && (value === 'hidden' || value === 'clip')) ||
      (prop === 'pointer-events' && value === 'none') || (prop === 'position' && value === 'fixed');
  }
  function releaseScroll(restoreLocks = true) {
    for (const [el, saved] of edits) for (const [prop, {before, applied}] of saved) {
      // Do not overwrite newer site-owned changes.
      if (el.style.getPropertyValue(prop) !== applied || el.style.getPropertyPriority(prop) !== 'important') continue;
      const [value, priority] = !restoreLocks && isLock(prop, before[0])
        ? (cleanStyles.get(el)?.get(prop) ?? ['', '']) : before;
      if (value) el.style.setProperty(prop, value, priority);
      else el.style.removeProperty(prop);
    }
    edits.clear();
    for (const [el, value] of inertEdits) {
      if (el.isConnected && !el.hasAttribute('inert') && (restoreLocks || cleanInert.has(el))) el.setAttribute('inert', value);
    }
    inertEdits.clear();
  }
  function clearHidden() {
    document.querySelectorAll('[' + marker + ']').forEach(el => el.removeAttribute(marker));
    reconcileBackdrops(false);
    releaseScroll();
  }
  function fullViewport(el) {
    const rect = el.getBoundingClientRect();
    return rect.left <= 10 && rect.top <= 10 &&
      rect.right >= innerWidth - 10 && rect.bottom >= innerHeight - 10;
  }
  function isOrphanBackdrop(el) {
    // Instagram can mount an empty, independent dimmer portal beside the actual
    // login dialog. Never hide a scrollview that contains real content.
    if (!el.matches('#scrollview[aria-hidden="true"]') ||
        el.parentElement?.parentElement !== document.body ||
        el.textContent.trim() ||
        el.querySelector('a,button,[role="button"],input,select,textarea,[tabindex],[contenteditable],form,main,article,header,nav,[role="dialog"],[aria-modal="true"],img,video,iframe') ||
        getComputedStyle(el).position !== 'fixed') return false;
    if (!fullViewport(el)) return false;
    return [...el.querySelectorAll('div')].some(child => {
      const css = getComputedStyle(child);
      const tint = css.backgroundColor.match(/^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/);
      return !child.childElementCount && css.position === 'fixed' && !!tint &&
        Math.max(...tint.slice(1, 4).map(Number)) < 180 && Number(tint[4]) > 0 &&
        Number(tint[4]) < 1 && fullViewport(child);
    });
  }
  function hasLoginOverlay() {
    return [...document.querySelectorAll('[' + marker + ']')].some(el =>
      el.matches('[role="dialog"],[aria-modal="true"]') ||
      el.querySelector('[role="dialog"],[aria-modal="true"]') ||
      /continue watching|more photos, videos, and ways to connect|see photos, videos and more|see more on instagram|log in to (continue|see)|\u0432\u043e\u0439\u0434\u0438\u0442\u0435.*(\u043f\u0440\u043e\u0434\u043e\u043b\u0436|\u0441\u043c\u043e\u0442\u0440)|\u043f\u0440\u043e\u0434\u043e\u043b\u0436\u0438\u0442\u044c \u043f\u0440\u043e\u0441\u043c\u043e\u0442\u0440/i.test(el.textContent));
  }
  function reconcileBackdrops(active) {
    for (const el of document.querySelectorAll('[' + backdropMarker + ']')) {
      if (!active || !isOrphanBackdrop(el)) el.removeAttribute(backdropMarker);
    }
    if (!active) return;
    for (const el of document.querySelectorAll('#scrollview[aria-hidden="true"]')) {
      if (!el.hasAttribute(backdropMarker) && isOrphanBackdrop(el))
        el.setAttribute(backdropMarker, '');
    }
  }
  function scan() {
    frame = null;
    if (!enabled) return;
    if (!style.isConnected) (document.head || document.documentElement).append(style);
    // Never remove the dedicated login page: the user may deliberately open it.
    if (/^\/accounts(?:\/|$)/.test(location.pathname)) {
      clearHidden();
      cleanStyles = new WeakMap();
      cleanInert = new WeakSet();
      return;
    }
    // Reveal a backdrop portal if React has reused it for content.
    for (const el of document.querySelectorAll('[' + backdropMarker + ']')) {
      if (!isOrphanBackdrop(el)) el.removeAttribute(backdropMarker);
    }
    // React can reuse the same portal for a post viewer after a login nag.
    for (const el of document.querySelectorAll(`[${marker}]`)) {
      if (!isAuthPrompt(el)) el.removeAttribute(marker);
    }
    const candidates = new Set(document.querySelectorAll('[role="dialog"],[aria-modal="true"]'));
    // Some login nags are fixed overlays without dialog semantics.
    const triggers = [...document.querySelectorAll(authLink),
      ...[...document.querySelectorAll('button,[role="button"]')].filter(el =>
        /^(log\s*in|sign\s*in|sign\s*up|\u0432\u043e\u0439\u0442\u0438|\u0432\u0445\u043e\u0434|\u0437\u0430\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440\u043e\u0432\u0430\u0442\u044c\u0441\u044f|\u0441\u043e\u0437\u0434\u0430\u0442\u044c \u0430\u043a\u043a\u0430\u0443\u043d\u0442)$/i.test(el.textContent.trim()))];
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
      if (el === document.body || el === document.documentElement || !isAuthPrompt(el)) continue;
      let target = el;
      // Hide a containing backdrop only if it contains no page or other dialog.
      for (let i = 0; i < 10 && target.parentElement; i++) {
        const parent = target.parentElement;
        if (parent === document.body || parent === document.documentElement || parent.querySelector('main,article,header,nav')) break;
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
    reconcileBackdrops(!otherDialog && hasLoginOverlay());
    if ((found || hidden) && !otherDialog) {
      for (const el of [document.documentElement, document.body]) {
        if (!el) continue;
        set(el, 'overflow-y', 'auto');
        set(el, 'pointer-events', 'auto');
        if (getComputedStyle(el).position === 'fixed') set(el, 'position', 'static');
      }
      // Modal libraries can mark the underlying page inert.
      for (const el of document.querySelectorAll('[inert]')) {
        if (!el.closest('[' + marker + ']')) {
          inertEdits.set(el, el.getAttribute('inert'));
          el.removeAttribute('inert');
        }
      }
      for (const el of inertEdits.keys()) if (!el.isConnected) inertEdits.delete(el);
      for (const el of edits.keys()) if (!el.isConnected) edits.delete(el);
    } else {
      // A naturally dismissed prompt must not re-lock the page. A different
      // modal, however, owns its locks and needs them back.
      releaseScroll(otherDialog);
      if (!otherDialog) rememberCleanPage();
    }
  }
  function schedule() {
    if (!enabled || frame !== null) return;
    // Coalesce React mutation bursts into one pass before the next paint.
    frame = requestAnimationFrame(scan);
  }
  function toggle(value) {
    if (enabled === value) return;
    enabled = value;
    if (enabled) {
      observer.observe(document.documentElement, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeFilter: ['style', 'class', 'inert', 'role', 'aria-modal',
          'aria-hidden', 'hidden', 'href', 'type', 'id', 'tabindex', 'contenteditable', marker, backdropMarker]
      });
      // Handle a nag that already exists when enabled; future work is event-driven.
      scan();
    } else {
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      clearHidden();
      cleanStyles = new WeakMap();
      cleanInert = new WeakSet();
      style.remove();
    }
  }
  const observer = new MutationObserver(schedule);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) toggle(changes.enabled.newValue !== false);
  });
  chrome.storage.local.get('enabled').then(({enabled = true}) => toggle(enabled));
  addEventListener('popstate', schedule);
  addEventListener('hashchange', schedule);
  addEventListener('pageshow', schedule);
  addEventListener('resize', schedule);
  // The Navigation API also covers same-document pushState/replaceState.
  globalThis.navigation?.addEventListener('currententrychange', schedule);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) schedule();
  });
  document.addEventListener('transitionend', schedule, true);
  document.addEventListener('animationend', schedule, true);
  // Public profile grids contain real post permalinks. Instagram intercepts
  // ordinary clicks on those links to reopen the hidden signup prompt instead
  // of following the public URL. Restore ordinary link navigation only while
  // a positively detected login overlay is hidden; leave modified clicks,
  // other controls, genuine dialogs and dedicated login routes alone.
  function followPublicPost(event) {
    if (!enabled || !event.isTrusted || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        !/^\/[\w.]+(?:\/(?:reels|tagged))?\/?$/i.test(location.pathname) ||
        /^\/(?:accounts|explore|direct|reels|p|reel)(?:\/|$)/i.test(location.pathname) ||
        !hasLoginOverlay()) return;
    if ([...document.querySelectorAll('[role="dialog"],[aria-modal="true"]')].some(el =>
      !el.closest('[' + marker + ']') && getComputedStyle(el).display !== 'none' && el.getClientRects().length)) return;
    const link = event.composedPath().find(node => node instanceof HTMLAnchorElement && node.closest('main') && node.hasAttribute('href'));
    if (!link || link.closest('[' + marker + ']') || link.hasAttribute('download') ||
        (link.target && link.target.toLowerCase() !== '_self') || (!link.target && document.querySelector('base[target]')?.target.toLowerCase() && document.querySelector('base[target]').target.toLowerCase() !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin ||
        !/^\/(?:[\w.]+\/)?(?:p|reel)\/[\w-]+\/?$/i.test(url.pathname)) return;
    // Keep the browser's native hyperlink default action, without the page's click handler.
    event.stopImmediatePropagation();
  }
  window.addEventListener('click', followPublicPost, true);
  document.addEventListener('click', schedule, true);
})();
