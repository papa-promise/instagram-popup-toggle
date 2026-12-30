async function badge() {
  const {enabled = true} = await chrome.storage.local.get('enabled');
  const state = enabled ? 'on' : 'off';
  const path = Object.fromEntries([16, 24, 32, 48, 128].map(size => [size, 'icons/' + state + '-' + size + '.png']));
  await chrome.action.setIcon({path});
  await chrome.action.setBadgeText({text: ''});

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
