// Robust Screen Capture Manager supporting parent-popup communication & window.opener delegation
let persistentStream = null;
let hiddenVideoEl = null;

/**
 * Check if running inside Chrome Extension
 */
export function isChromeExtension() {
  return typeof chrome !== 'undefined' && chrome?.runtime && chrome?.tabs;
}

/**
 * Get or create a hidden video element attached to DOM
 */
function getHiddenVideoElement() {
  if (!hiddenVideoEl || !document.body.contains(hiddenVideoEl)) {
    hiddenVideoEl = document.createElement('video');
    hiddenVideoEl.id = 'dsa-screen-stream-video';
    hiddenVideoEl.muted = true;
    hiddenVideoEl.playsInline = true;
    hiddenVideoEl.autoplay = true;
    hiddenVideoEl.style.position = 'fixed';
    hiddenVideoEl.style.top = '-9999px';
    hiddenVideoEl.style.left = '-9999px';
    hiddenVideoEl.style.width = '1px';
    hiddenVideoEl.style.height = '1px';
    hiddenVideoEl.style.opacity = '0';
    hiddenVideoEl.style.pointerEvents = 'none';
    document.body.appendChild(hiddenVideoEl);
  }
  return hiddenVideoEl;
}

/**
 * Connect to Screen Stream
 */
export async function connectScreenStream(forceNew = false) {
  if (isChromeExtension()) return true;

  // If in a popup window, delegate stream connect to parent opener
  if (window.opener && !window.opener.closed && typeof window.opener.__dsaConnectStream === 'function') {
    return await window.opener.__dsaConnectStream(forceNew);
  }

  if (!persistentStream || forceNew || !persistentStream.active) {
    persistentStream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        displaySurface: 'monitor',
        cursor: 'always',
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });

    const video = getHiddenVideoElement();
    video.srcObject = persistentStream;

    await new Promise((resolve) => {
      video.onloadedmetadata = () => {
        video.play().then(resolve).catch(resolve);
      };
      setTimeout(resolve, 800);
    });

    persistentStream.getVideoTracks()[0].onended = () => {
      persistentStream = null;
      if (hiddenVideoEl) hiddenVideoEl.srcObject = null;
    };
  }

  return true;
}

/**
 * Capture current active screen frame
 */
export async function captureCurrentScreenFrame(options = {}) {
  const { delaySeconds = 0, forceNew = false } = options;

  if (delaySeconds > 0) {
    await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
  }

  // 1. Chrome Extension Context
  if (isChromeExtension()) {
    return new Promise((resolve, reject) => {
      try {
        chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else if (!dataUrl) {
            reject(new Error('Failed to capture active tab.'));
          } else {
            resolve(dataUrl);
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  // 2. If running inside a Popup Window, ask the parent opener window to capture the frame!
  if (window.opener && !window.opener.closed && typeof window.opener.__dsaCaptureFrame === 'function') {
    try {
      const dataUrl = await window.opener.__dsaCaptureFrame(options);
      if (dataUrl) return dataUrl;
    } catch (err) {
      console.warn('Parent window capture delegation failed, trying local capture:', err);
    }
  }

  // 3. Web Mode (Local capture)
  await connectScreenStream(forceNew);

  const video = getHiddenVideoElement();

  if (video.videoWidth === 0 || video.readyState < 2) {
    await new Promise((resolve) => {
      const checkReady = () => {
        if (video.videoWidth > 0 && video.readyState >= 2) {
          resolve();
        } else {
          setTimeout(checkReady, 50);
        }
      };
      checkReady();
      setTimeout(resolve, 600);
    });
  }

  const width = video.videoWidth || 1920;
  const height = video.videoHeight || 1080;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, width, height);

  return canvas.toDataURL('image/png', 0.92);
}

export function isStreamConnected() {
  if (isChromeExtension()) return true;
  if (window.opener && !window.opener.closed && typeof window.opener.__dsaIsStreamConnected === 'function') {
    return window.opener.__dsaIsStreamConnected();
  }
  return persistentStream !== null && persistentStream.active;
}

export function disconnectStream() {
  if (persistentStream) {
    persistentStream.getTracks().forEach((track) => track.stop());
    persistentStream = null;
  }
  if (hiddenVideoEl) {
    hiddenVideoEl.srcObject = null;
  }
}

// Expose on window for popup delegation
if (typeof window !== 'undefined') {
  window.__dsaCaptureFrame = captureCurrentScreenFrame;
  window.__dsaConnectStream = connectScreenStream;
  window.__dsaIsStreamConnected = isStreamConnected;
}
