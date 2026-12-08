import { ENV } from '../config/env.config.js';
import { extractApiErrorMessage } from '../utilities/handle-error.js';

async function _streamSseEndpoint(endpoint, payload, { onInit, onChunk, onError, onDone, signal }) {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(extractApiErrorMessage(errText, `Server returned ${response.status}`));
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let currentEvent = 'message';
    let hasChunks = false;
    let hasErrored = false;

    const handleLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        currentEvent = 'message';
        return;
      }

      if (trimmed.startsWith('event:')) {
        currentEvent = trimmed.slice(6).trim() || 'message';
        return;
      }

      if (!trimmed.startsWith('data:')) return;

      const rawData = trimmed.slice(5).trim();
      const evt = currentEvent;
      currentEvent = 'message';

      try {
        const dataObj = JSON.parse(rawData);
        if (evt === 'init') {
          if (onInit) onInit(dataObj);
        } else if (evt === 'done') {
          // Handled cleanly after loop once verified non-empty
        } else if (evt === 'error' || dataObj.error) {
          hasErrored = true;
          if (onError) onError(dataObj.message || dataObj.error || 'Unknown streaming error');
        } else if (dataObj.chunk) {
          hasChunks = true;
          if (onChunk) onChunk(dataObj.chunk);
        }
      } catch {
        if (evt === 'error') {
          hasErrored = true;
          if (onError) onError(rawData);
        } else if (rawData) {
          hasChunks = true;
          if (onChunk) onChunk(rawData);
        }
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        handleLine(line);
      }
    }

    if (buffer.trim()) handleLine(buffer);

    if (hasErrored) return;
    if (!hasChunks) {
      if (onError) onError('Gemini API returned an empty response.');
      return;
    }
    if (onDone) onDone();
  } catch (err) {
    if (err.name === 'AbortError') {
      console.log('Stream aborted by user.');
    } else if (onError) {
      onError(extractApiErrorMessage(err));
    }
  }
}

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
  return _streamSseEndpoint(
    'analyze-stream',
    {
      target_language: targetLanguage || 'C++',
      image_base64: imageBase64 || null,
      additional_instructions: additionalInstructions || message || null,
      session_id: sessionId || null,
      message: message || additionalInstructions || null
    },
    { onInit, onChunk, onError, onDone, signal }
  );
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
  return _streamSseEndpoint(
    'followup-stream',
    {
      session_id: sessionId || null,
      message,
      target_language: targetLanguage || null
    },
    { onInit, onChunk, onError, onDone, signal }
  );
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
  return _streamSseEndpoint(
    'upload-context-stream',
    {
      session_id: sessionId || null,
      file_name: fileName,
      mime_type: mimeType || null,
      text_content: textContent || null,
      file_base64: fileBase64 || null,
      document_type: documentType || null,
      target_language: targetLanguage || null,
      message: message || null
    },
    { onInit, onChunk, onError, onDone, signal }
  );
}


