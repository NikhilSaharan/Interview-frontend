import { isNativeHostAvailable, captureNativeScreen } from './screen.service';

// Screen Capture — LOCAL-FIRST, no parent window dependency
let persistentStream = null;
let hiddenVideoEl = null;

export function isChromeExtension() {
  return typeof chrome !== 'undefined' && chrome?.runtime && chrome?.tabs;
}

function getHiddenVideoElement() {
  if (!hiddenVideoEl || !document.body.contains(hiddenVideoEl)) {
    hiddenVideoEl = document.createElement('video');
    hiddenVideoEl.id = 'dsa-screen-stream-video';
    hiddenVideoEl.muted = true;
    hiddenVideoEl.playsInline = true;
    hiddenVideoEl.autoplay = true;
    hiddenVideoEl.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
    document.body.appendChild(hiddenVideoEl);
  }
  return hiddenVideoEl;
}

/**
 * Connect screen stream — always local, no parent delegation
 */
export async function connectScreenStream(forceNew = false) {
  if (isNativeHostAvailable()) return true;
  if (isChromeExtension()) return true;

  if (!persistentStream || forceNew || !persistentStream.active) {
    persistentStream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: 'monitor', cursor: 'always', width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false
    });

    const video = getHiddenVideoElement();
    video.srcObject = persistentStream;
    await new Promise(r => { video.onloadedmetadata = () => video.play().then(r).catch(r); setTimeout(r, 500); });

    persistentStream.getVideoTracks()[0].onended = () => {
      persistentStream = null;
      if (hiddenVideoEl) hiddenVideoEl.srcObject = null;
    };
  }
  return true;
}

/**
 * Capture current screen frame — LOCAL FIRST, ImageCapture for background immunity
 */
export async function captureCurrentScreenFrame(options = {}) {
  // 1. Silent native capture for Desktop EXE (Zero screen share banner!)
  if (isNativeHostAvailable()) {
    const nativeBase64 = await captureNativeScreen();
    if (nativeBase64) {
      return nativeBase64;
    }
  }

  if (isChromeExtension()) {
    return new Promise((resolve, reject) => {
      chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else if (!dataUrl) reject(new Error('Failed to capture'));
        else resolve(dataUrl);
      });
    });
  }

  // IMMEDIATELY ensure we have a local stream (preserves user gesture!)
  if (!persistentStream || !persistentStream.active) {
    await connectScreenStream(true);
  }

  const track = persistentStream.getVideoTracks()[0];
  if (!track || track.readyState !== 'live') {
    throw new Error('Screen track is not live. Click "Link Screen" again.');
  }

  // ImageCapture API — hardware-level, immune to background tab throttling
  if (typeof ImageCapture !== 'undefined') {
    try {
      const ic = new ImageCapture(track);
      const bitmap = await ic.grabFrame();
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      return canvas.toDataURL('image/jpeg', 0.88);
    } catch (e) {
      console.warn('ImageCapture failed, using video fallback:', e);
    }
  }

  // Fallback: draw from video element
  const video = getHiddenVideoElement();
  if (video.videoWidth === 0) {
    await new Promise(r => setTimeout(r, 300));
  }
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 1920;
  canvas.height = video.videoHeight || 1080;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.88);
}

export function isStreamConnected() {
  if (isChromeExtension()) return true;
  return persistentStream !== null && persistentStream.active;
}

export function disconnectStream() {
  if (persistentStream) { persistentStream.getTracks().forEach(t => t.stop()); persistentStream = null; }
  if (hiddenVideoEl) hiddenVideoEl.srcObject = null;
}
