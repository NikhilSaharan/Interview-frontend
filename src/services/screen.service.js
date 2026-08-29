let cachedStream = null;

/**
 * Checks if the application is running inside the native Desktop EXE (WebView2).
 */
export function isNativeHostAvailable() {
  if (typeof window === 'undefined') return false;
  return !!(
    window.__IS_NATIVE_DESKTOP_EXE__ ||
    (window.chrome && window.chrome.webview) ||
    (window.parent && window.parent !== window && window.parent.chrome && window.parent.chrome.webview)
  );
}

/**
 * Captures screen invisibly using the native Desktop EXE (C# CopyFromScreen).
 * Generates ZERO browser notifications, ZERO screen-sharing banners, and ZERO taskbar items.
 */
export async function captureNativeScreen() {
  if (!isNativeHostAvailable()) return null;

  // 1. Direct COM Host Object Bridge (Instant, synchronous / direct Task<string>)
  try {
    const hostObj = window.chrome?.webview?.hostObjects?.nativeHost || 
                    window.parent?.chrome?.webview?.hostObjects?.nativeHost;
    if (hostObj) {
      const base64 = await hostObj.CaptureScreen();
      if (base64 && base64.length > 50) {
        return base64;
      }
    }
  } catch (err) {
    console.warn('[NativeHostBridge] HostObject error, falling back to WebMessage:', err);
  }

  // 2. WebMessage bridge fallback
  return new Promise((resolve) => {
    const requestId = 'req_' + Math.random().toString(36).substring(2, 9);
    const webviewObj = window.chrome?.webview || window.parent?.chrome?.webview;
    if (!webviewObj) return resolve(null);

    const timeout = setTimeout(() => {
      try {
        webviewObj.removeEventListener('message', messageHandler);
        window.removeEventListener('message', messageHandler);
      } catch {}
      resolve(null);
    }, 4000);

    const messageHandler = (event) => {
      try {
        let data = event.data;
        if (typeof data === 'string') {
          try { data = JSON.parse(data); } catch {}
        }
        if (data && data.type === 'NATIVE_SCREEN_CAPTURE_RESPONSE' && (data.requestId === requestId || !data.requestId)) {
          clearTimeout(timeout);
          try {
            webviewObj.removeEventListener('message', messageHandler);
            window.removeEventListener('message', messageHandler);
          } catch {}
          resolve(data.base64);
        }
      } catch (err) {
        // Ignore parse errors from other messages
      }
    };

    try {
      webviewObj.addEventListener('message', messageHandler);
      window.addEventListener('message', messageHandler);

      webviewObj.postMessage({
        type: 'NATIVE_SCREEN_CAPTURE_REQUEST',
        requestId
      });
    } catch (err) {
      clearTimeout(timeout);
      resolve(null);
    }
  });
}

/**
 * Checks if screen stream is currently active.
 */
export function IsStreamConnected() {
  if (isNativeHostAvailable()) return true;
  return !!(cachedStream && cachedStream.active && cachedStream.getVideoTracks().some(t => t.readyState === 'live'));
}

/**
 * Connects or re-requests display capture stream.
 */
export async function ConnectScreenStream(forceNew = false) {
  if (isNativeHostAvailable()) {
    return true;
  }

  if (!forceNew && IsStreamConnected()) {
    return cachedStream;
  }

  if (cachedStream) {
    cachedStream.getTracks().forEach(t => t.stop());
    cachedStream = null;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    throw new Error('Screen capture is not supported in this browser.');
  }

  cachedStream = await navigator.mediaDevices.getDisplayMedia({
    video: {
      displaySurface: 'monitor',
      logicalSurface: true,
      cursor: 'never'
    },
    audio: false
  });

  cachedStream.getVideoTracks()[0].onended = () => {
    cachedStream = null;
  };

  return cachedStream;
}

/**
 * Captures a screenshot frame.
 * If running in Desktop EXE, uses 100% silent native capture without browser banners.
 */
export async function CaptureScreenFrame() {
  // 1. Silent native capture for Desktop EXE (Zero screen share banner!)
  if (isNativeHostAvailable()) {
    const nativeBase64 = await captureNativeScreen();
    if (nativeBase64) {
      return nativeBase64;
    }
    throw new Error('Desktop screen capture could not be completed. Please try again.');
  }

  // 2. Standalone browser fallback ONLY
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    throw new Error('Screen capture is not supported in this browser environment.');
  }

  let stream = null;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        displaySurface: 'monitor',
        logicalSurface: true,
        cursor: 'never'
      },
      audio: false
    });

    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack) {
      throw new Error('No video track available from display capture stream.');
    }

    const video = document.createElement('video');
    video.srcObject = stream;
    video.playsInline = true;
    video.muted = true;

    await new Promise((resolve, reject) => {
      video.onloadedmetadata = () => {
        video.play().then(resolve).catch(reject);
      };
      video.onerror = (e) => reject(new Error(`Video stream error: ${e}`));
      setTimeout(() => reject(new Error('Screen capture stream timed out.')), 5000);
    });

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1920;
    canvas.height = video.videoHeight || 1080;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const base64Image = canvas.toDataURL('image/png');
    return base64Image;
  } finally {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  }
}

/**
 * Crops an image base64 data URL according to percentage crop rectangle coordinates.
 */
export async function CropBase64Image(base64DataUrl, cropRect) {
  if (!cropRect) return base64DataUrl;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const cropX = Math.round((cropRect.x / 100) * img.naturalWidth);
        const cropY = Math.round((cropRect.y / 100) * img.naturalHeight);
        const cropWidth = Math.round((cropRect.width / 100) * img.naturalWidth);
        const cropHeight = Math.round((cropRect.height / 100) * img.naturalHeight);

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, cropWidth);
        canvas.height = Math.max(1, cropHeight);

        const ctx = canvas.getContext('2d');
        ctx.drawImage(
          img,
          cropX, cropY, cropWidth, cropHeight,
          0, 0, cropWidth, cropHeight
        );

        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load image for cropping.'));
    img.src = base64DataUrl;
  });
}
