const sizes = [16, 24, 32, 48, 128];
const icon = state => Object.fromEntries(sizes.map(size => [size, 'icons/' + state + '-' + size + '.png']));
const unavailable = 'Instagram Popup Toggle: available only on Instagram';
const tabs = new Map();

function isInstagram(url) {
  try {
    const {protocol, hostname} = new URL(url);
    return protocol === 'https:' && (hostname === 'instagram.com' || hostname === 'www.instagram.com');
  } catch {
    return false;
  }
}

// No tabs or additional host permission: only our top-frame content script
// on a matching Instagram document can answer this request.
async function isReady(tabId) {
  try {
    return (await chrome.tabs.sendMessage(tabId, {type: 'ig-popup-status'}, {frameId: 0}))?.ready === true;
  } catch {
    return false;
  }
}

function refresh(tabId, clear = false) {
  if (!Number.isInteger(tabId) || tabId < 0) return Promise.resolve();
  let tab = tabs.get(tabId);
  if (!tab) tabs.set(tabId, tab = {revision: 0, writes: Promise.resolve()});
  const revision = ++tab.revision;
  return (async () => {
    const ready = !clear && await isReady(tabId);
    const {enabled = true} = ready ? await chrome.storage.local.get('enabled') : {};
    if (tabs.get(tabId) !== tab || tab.revision !== revision) return;
    // Serialize writes so stale work cannot overwrite a newer navigation state.
    tab.writes = tab.writes.catch(() => {}).then(async () => {
      if (tabs.get(tabId) !== tab || tab.revision !== revision) return;
      await chrome.action.setIcon({tabId, path: icon(ready && enabled ? 'on' : 'off')});
      await chrome.action.setTitle({tabId, title: ready
        ? `Instagram Popup Toggle: ${enabled ? 'enabled' : 'disabled'}. Click to toggle.`
        : unavailable});
    });
    await tab.writes;
  })().catch(() => {}); // The tab may have closed while its state was updating.
}

async function refreshAll() {
  const openTabs = await chrome.tabs.query({});
  await Promise.all(openTabs.map(tab => refresh(tab.id)));
}

async function initialize() {
  await chrome.action.setIcon({path: icon('off')});
  await chrome.action.setBadgeText({text: ''});
  await chrome.action.setTitle({title: unavailable});
  await refreshAll();
}

chrome.runtime.onInstalled.addListener(() => initialize().catch(console.error));
chrome.runtime.onStartup.addListener(() => initialize().catch(console.error));
chrome.tabs.onActivated.addListener(({tabId}) => refresh(tabId));
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === 'loading') refresh(tabId, true);
  else if (change.status === 'complete' || change.url) refresh(tabId);
});
chrome.tabs.onRemoved.addListener(tabId => tabs.delete(tabId));
chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
  tabs.delete(removedTabId);
  refresh(addedTabId);
});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === 'ig-popup-ready' && sender.frameId === 0 && isInstagram(sender.url)) {
    refresh(sender.tab?.id);
  }
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.enabled) refreshAll().catch(console.error);
});

let pending = Promise.resolve();
chrome.action.onClicked.addListener(tab => {
  pending = pending.then(async () => {
    if (!Number.isInteger(tab.id) || !await isReady(tab.id)) {
      await refresh(tab.id, true);
      return;
    }
    const {enabled = true} = await chrome.storage.local.get('enabled');
    await chrome.storage.local.set({enabled: !enabled});
    await refreshAll();
  }).catch(console.error);
});
