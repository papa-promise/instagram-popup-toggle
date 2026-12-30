// This script only runs on the Instagram URLs declared in the manifest.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'ig-popup-status') sendResponse({ready: true});
});

function notifyReady() {
  chrome.runtime.sendMessage({type: 'ig-popup-ready'}).catch(() => {});
}

notifyReady();
addEventListener('pageshow', notifyReady);
