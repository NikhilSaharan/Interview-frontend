import { ENV } from '../config/env.config.js';

/**
 * Stream problem analysis via Server-Sent Events (SSE).
 * Handles multimodal screenshot analysis or direct text interview problems.
 */
export async function StreamProblemAnalysis({
  targetLanguage,
  imageBase64,
  additionalInstructions,
  sessionId,
  message,
  onInit,
  onChunk,
  onError,
  onDone,
  signal
}) {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/analyze-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target_language: targetLanguage || 'C++',
        image_base64: imageBase64 || null,
        additional_instructions: additionalInstructions || message || null,
        session_id: sessionId || null,
        message: message || additionalInstructions || null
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
            if (currentEvent === 'init') {
              if (onInit) onInit(dataObj);
            } else if (currentEvent === 'done') {
              if (onDone) onDone();
            } else if (currentEvent === 'error') {
              if (onError) onError(dataObj.error || 'Unknown streaming error');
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
      console.log('Stream aborted by user.');
    } else {
      if (onError) onError(err.message);
    }
  }
}

/**
 * Stream follow-up chat message via Server-Sent Events (SSE).
 */
export async function StreamChatFollowUp({
  sessionId,
  message,
  targetLanguage,
  onInit,
  onChunk,
  onError,
  onDone,
  signal
}) {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/followup-stream`, {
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
            if (currentEvent === 'init') {
              if (onInit) onInit(dataObj);
            } else if (currentEvent === 'done') {
              if (onDone) onDone();
            } else if (currentEvent === 'error') {
              if (onError) onError(dataObj.error || 'Unknown streaming error');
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
      console.log('Stream aborted by user.');
    } else {
      if (onError) onError(err.message);
    }
  }
}

/**
 * Stream document (Resume, Project Spec, Technical Document) upload and analysis via Server-Sent Events (SSE).
 */
export async function StreamDocumentContext({
  sessionId,
  fileName,
  mimeType,
  textContent,
  fileBase64,
  documentType,
  targetLanguage,
  message,
  onInit,
  onChunk,
  onError,
  onDone,
  signal
}) {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/upload-context-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session_id: sessionId || null,
        file_name: fileName,
        mime_type: mimeType || null,
        text_content: textContent || null,
        file_base64: fileBase64 || null,
        document_type: documentType || null,
        target_language: targetLanguage || null,
        message: message || null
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
            if (currentEvent === 'init') {
              if (onInit) onInit(dataObj);
            } else if (currentEvent === 'done') {
              if (onDone) onDone(dataObj);
            } else if (currentEvent === 'error') {
              if (onError) onError(dataObj.error || 'Unknown streaming error');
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
      console.log('Stream aborted by user.');
    } else {
      if (onError) onError(err.message);
    }
  }
}


