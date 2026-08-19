// Chrome Extension Background Service Worker
chrome.runtime.onInstalled.addListener(() => {
  // Configure side panel to open on action click
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => console.error('SidePanel setup error:', error));
  }
});

// Capture active tab screenshot on request
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'CAPTURE_ACTIVE_TAB') {
    chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ imageBase64: dataUrl });
      }
    });
    return true; // Keep channel open for async response
  }
});
