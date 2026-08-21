let cachedStream = null;

/**
 * Checks if screen stream is currently active.
 */
export function IsStreamConnected() {
  return !!(cachedStream && cachedStream.active && cachedStream.getVideoTracks().some(t => t.readyState === 'live'));
}

/**
 * Connects or re-requests display capture stream.
 */
export async function ConnectScreenStream(forceNew = false) {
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
 * Captures a screenshot frame using navigator.mediaDevices.getDisplayMedia.
 */
export async function CaptureScreenFrame() {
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
