export const API_BASE_URL = (process.env.REACT_APP_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export function apiUrl(path) {
  return `${API_BASE_URL}${path.startsWith('/') ? path : '/' + path}`;
}

export async function apiFetchJson(path, options = {}, fallbackError = 'Request failed') {
  const response = await fetch(apiUrl(path), options);
  let payload = null;
  try {
    payload = await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw error;
  }

  if (!response.ok) throw new Error(payload?.error || fallbackError);
  return payload;
}
