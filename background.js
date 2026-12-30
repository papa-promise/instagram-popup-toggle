async function badge() {
  const {enabled = true} = await chrome.storage.local.get('enabled');
  await chrome.action.setBadgeText({text: enabled ? 'ON' : 'OFF'});
  await chrome.action.setBadgeBackgroundColor({color: enabled ? '#16794b' : '#666666'});
  await chrome.action.setTitle({title: `Instagram Popup Toggle: ${enabled ? 'enabled' : 'disabled'}. Click to toggle.`});
}
chrome.runtime.onInstalled.addListener(badge);
chrome.runtime.onStartup.addListener(badge);
let pending = Promise.resolve();
chrome.action.onClicked.addListener(() => {
  pending = pending.then(async () => {
    const {enabled = true} = await chrome.storage.local.get('enabled');
    await chrome.storage.local.set({enabled: !enabled});
    await badge();
  }).catch(console.error);
});
chrome.storage.onChanged.addListener(badge);
badge();
