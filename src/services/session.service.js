import { ENV } from '../config/env.config.js';

/**
 * Checks backend health and Gemini API key status.
 */
export async function GetSystemHealth() {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/health`);
    if (!response.ok) throw new Error('Health check endpoint failed');
    return await response.json();
  } catch (err) {
    console.warn('Backend health check error:', err);
    return {
      status: 'offline',
      isApiKeyConfigured: false,
      model: 'Unknown'
    };
  }
}

/**
 * Retrieves all active sessions.
 */
export async function GetAllSessions() {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/sessions`);
    if (!response.ok) throw new Error('Failed to load active sessions');
    return await response.json();
  } catch (err) {
    console.warn('Get sessions error:', err);
    return [];
  }
}

/**
 * Retrieves detailed message history for a specific session ID.
 */
export async function GetSessionDetails(sessionId) {
  if (!sessionId) return null;
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/sessions/${encodeURIComponent(sessionId)}`);
    if (!response.ok) throw new Error(`Session ${sessionId} not found`);
    return await response.json();
  } catch (err) {
    console.error('Failed to get session details:', err);
    return null;
  }
}

/**
 * Deletes a session by ID.
 */
export async function DeleteSession(sessionId) {
  if (!sessionId) return false;
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE'
    });
    return response.ok;
  } catch (err) {
    console.error('Delete session error:', err);
    return false;
  }
}
