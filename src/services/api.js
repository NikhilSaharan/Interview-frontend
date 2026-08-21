const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:5059/nijex/chat'
    : 'https://interview-backend-lr88.onrender.com/nijex/chat');

export async function fetchHealthStatus() {
  try {
    const res = await fetch(`${API_BASE_URL}/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    return {
      status: 'Offline',
      isApiKeyConfigured: false,
      model: 'Unknown',
      error: err.message
    };
  }
}

export async function fetchSessions() {
  try {
    const res = await fetch(`${API_BASE_URL}/sessions`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Failed to fetch sessions:', err);
    return [];
  }
}

export async function fetchSessionDetails(sessionId) {
  const res = await fetch(`${API_BASE_URL}/sessions/${sessionId}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

export async function deleteSession(sessionId) {
  const res = await fetch(`${API_BASE_URL}/sessions/${sessionId}`, { method: 'DELETE' });
  return res.ok;
}

export async function launchStealthWindow() {
  try {
    const res = await fetch(`${API_BASE_URL}/launch-stealth`, { method: 'POST' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Failed to launch stealth window:', err);
    throw err;
  }
}

/**
 * Stream problem analysis via Server-Sent Events (SSE)
 */
export async function streamAnalyzeProblem({
  targetLanguage,
  imageBase64,
  additionalInstructions,
  sessionId,
  onInit,
  onChunk,
  onError,
  onDone,
  signal
}) {
  try {
    const response = await fetch(`${API_BASE_URL}/analyze-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target_language: targetLanguage,
        image_base64: imageBase64 || null,
        additional_instructions: additionalInstructions || null,
        session_id: sessionId || null,
        message: additionalInstructions || null
      }),
      signal
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(errText || `Server returned ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete trailing line in buffer

      let currentEvent = 'message';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        if (trimmed.startsWith('event: ')) {
          currentEvent = trimmed.slice(7).trim();
        } else if (trimmed.startsWith('data: ')) {
          const rawData = trimmed.slice(6).trim();
          try {
            const dataObj = JSON.parse(rawData);
            if (currentEvent === 'init') {
              if (onInit) onInit(dataObj);
            } else if (currentEvent === 'done') {
              if (onDone) onDone();
            } else if (currentEvent === 'error') {
              if (onError) onError(dataObj.error || 'Unknown streaming error');
            } else {
              // Standard chunk
              if (dataObj.chunk && onChunk) {
                onChunk(dataObj.chunk);
              }
            }
          } catch (e) {
            // Raw text chunk fallback
            if (onChunk) onChunk(rawData);
          }
        }
      }
    }

    if (onDone) onDone();
  } catch (err) {
    if (err.name === 'AbortError') {
      console.log('Stream aborted by user.');
    } else {
      if (onError) onError(err.message);
    }
  }
}

/**
 * Stream follow-up chat message via Server-Sent Events
 */
export async function streamChatFollowUp({
  sessionId,
  message,
  targetLanguage,
  onChunk,
  onError,
  onDone,
  signal
}) {
  try {
    const response = await fetch(`${API_BASE_URL}/followup-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session_id: sessionId || null,
        message: message,
        target_language: targetLanguage || null
      }),
      signal
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(errText || `Server returned ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      let currentEvent = 'message';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        if (trimmed.startsWith('event: ')) {
          currentEvent = trimmed.slice(7).trim();
        } else if (trimmed.startsWith('data: ')) {
          const rawData = trimmed.slice(6).trim();
          try {
            const dataObj = JSON.parse(rawData);
            if (currentEvent === 'done') {
              if (onDone) onDone();
            } else if (currentEvent === 'error') {
              if (onError) onError(dataObj.error || 'Unknown error');
            } else {
              if (dataObj.chunk && onChunk) {
                onChunk(dataObj.chunk);
              }
            }
          } catch (e) {
            if (onChunk) onChunk(rawData);
          }
        }
      }
    }

    if (onDone) onDone();
  } catch (err) {
    if (err.name === 'AbortError') {
      console.log('Stream aborted.');
    } else {
      if (onError) onError(err.message);
    }
  }
}
