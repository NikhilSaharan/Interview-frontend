/**
 * Extracts and reports errors consistently across API and streaming handlers,
 * following the ErrorModel convention ({ error, message, details }).
 */
export function extractApiErrorMessage(err, fallback = 'Something went wrong') {
  if (!err) return fallback;
  if (typeof err === 'string') {
    try {
      const parsed = JSON.parse(err);
      return parsed.message || parsed.error || err;
    } catch {
      return err;
    }
  }
  if (err.response?.data) {
    return err.response.data.message || err.response.data.error || fallback;
  }
  if (err instanceof Error) {
    return extractApiErrorMessage(err.message, fallback);
  }
  return fallback;
}

export default function handleError({ err, message, onAlert }) {
  const resolved = extractApiErrorMessage(err, message || 'Something went wrong');
  console.error(err);
  if (typeof onAlert === 'function') {
    onAlert(resolved);
  }
  return resolved;
}
