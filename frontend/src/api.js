
const API_URL = import.meta.env.VITE_API_URL;

export async function api(path, options = {}) {
  const res = await fetch(`${API_URL}/api${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    body: options.body === undefined
      ? undefined
      : JSON.stringify(options.body)
  });

  let data;

  try {
    data = await res.json();
  } catch {
    throw Error('Server unavailable. Is the backend running?');
  }

  if (!res.ok) {
    throw Object.assign(
      Error(data.message || 'Request failed.'),
      { status: res.status }
    );
  }

  return data;
}

export const money = paise =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format((paise || 0) / 100);

export const date = value =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : '—';
