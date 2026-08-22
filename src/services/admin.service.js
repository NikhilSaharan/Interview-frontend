import { ENV } from '../config/env.config.js';

// Base administrative URL on Render cloud backend
const ADMIN_API_BASE = ENV.API_BASE_URL.replace('/nijex/chat', '/admin/devices');

/**
 * Fetches the live list of all registered candidate machines.
 */
export async function fetchAdminDevices(pin) {
  const url = `${ADMIN_API_BASE}/list?pin=${encodeURIComponent(pin.trim())}`;
  const response = await fetch(url);
  
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Invalid Master Admin PIN! Access denied.');
    }
    throw new Error(`Server error: ${response.statusText}`);
  }
  
  return await response.json();
}

/**
 * Generates a cryptographic hardware license key for a target machine.
 */
export async function generateLicenseKey(deviceId, pin) {
  const response = await fetch(`${ADMIN_API_BASE}/generate-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pin: pin.trim(),
      device_id: deviceId.trim()
    })
  });

  if (!response.ok) {
    throw new Error('Failed to generate license key. Check Master PIN.');
  }

  return await response.json();
}

/**
 * Remotely blocks or unblocks access for a target machine.
 */
export async function toggleDeviceAccess(deviceId, isRevoked, pin, reason = '') {
  const response = await fetch(`${ADMIN_API_BASE}/toggle-access`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pin: pin.trim(),
      device_id: deviceId.trim(),
      is_revoked: isRevoked,
      reason: reason || (isRevoked ? 'Access revoked by Administrator' : null)
    })
  });

  if (!response.ok) {
    throw new Error('Failed to update device authorization status.');
  }

  return await response.json();
}

/**
 * Permanently deletes a device from the cloud registry.
 */
export async function deleteAdminDevice(deviceId, pin) {
  const url = `${ADMIN_API_BASE}/${encodeURIComponent(deviceId.trim())}?pin=${encodeURIComponent(pin.trim())}`;
  const response = await fetch(url, {
    method: 'DELETE'
  });

  if (!response.ok) {
    throw new Error('Failed to delete device record.');
  }

  return await response.json();
}
