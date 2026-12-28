const API_HOST = window.location.hostname || 'localhost';
const BASE_URL = import.meta.env.VITE_API_URL || `http://${API_HOST}:3000/api`;

export function getToken() {
  return localStorage.getItem('token');
}

export function setToken(token) {
  if (token) localStorage.setItem('token', token);
  else localStorage.removeItem('token');
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const authToken = token ?? getToken();
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const message =
      (data && (data.message || data.error)) ||
      `Error ${res.status}: ${res.statusText}`;
    const err = new Error(Array.isArray(message) ? message.join(', ') : message);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  login: (email, password) =>
    apiRequest('/auth/login', { method: 'POST', body: { email, password } }),
  profile: () => apiRequest('/auth/profile'),

  // Users (admin)
  listUsers: () => apiRequest('/users'),
  createUser: (payload) => apiRequest('/users', { method: 'POST', body: payload }),
  updateUser: (id, payload) => apiRequest(`/users/${id}`, { method: 'PATCH', body: payload }),
  deleteUser: (id) => apiRequest(`/users/${id}`, { method: 'DELETE' }),

  // Raffles
  listRaffles: () => apiRequest('/raffles'),
  getRaffle: (id) => apiRequest(`/raffles/${id}`),
  createRaffle: (payload) => apiRequest('/raffles', { method: 'POST', body: payload }),
  updateRaffle: (id, payload) => apiRequest(`/raffles/${id}`, { method: 'PATCH', body: payload }),
  deleteRaffle: (id) => apiRequest(`/raffles/${id}`, { method: 'DELETE' }),
  addParticipant: (id, name) =>
    apiRequest(`/raffles/${id}/participants`, { method: 'POST', body: { name } }),
  removeParticipant: (id, name) =>
    apiRequest(`/raffles/${id}/participants`, { method: 'DELETE', body: { name } }),
  drawRaffle: (id) => apiRequest(`/raffles/${id}/draw`, { method: 'POST' }),
  drawRandom: (id, payload) => apiRequest(`/raffles/${id}/draw-random`, { method: 'POST', body: payload }),
  drawMany: (raffleIds, location, winnerCount) =>
    apiRequest('/raffles/draw-many', { method: 'POST', body: { raffleIds, location, winnerCount } }),
  rerollRaffle: (id, location) =>
    apiRequest(`/raffles/${id}/reroll`, { method: 'POST', body: { location } }),
  finalizeRaffleWinners: (id) =>
    apiRequest(`/raffles/${id}/finalize-winners`, { method: 'POST' }),
  pickWinners: (id, payload) =>
    apiRequest(`/raffles/${id}/pick-winners`, { method: 'POST', body: payload }),

  // Clients (registered by managers)
  listClients: () => apiRequest('/clients'),
  createClient: (payload) => apiRequest('/clients', { method: 'POST', body: payload }),
  updateClient: (id, payload) => apiRequest(`/clients/${id}`, { method: 'PATCH', body: payload }),
  deleteClient: (id) => apiRequest(`/clients/${id}`, { method: 'DELETE' }),

  // Tickets / facturas (registered by managers)
  listTickets: () => apiRequest('/tickets'),
  createTicket: (payload) => apiRequest('/tickets', { method: 'POST', body: payload }),
  updateTicket: (id, payload) => apiRequest(`/tickets/${id}`, { method: 'PATCH', body: payload }),
  deleteTicket: (id) => apiRequest(`/tickets/${id}`, { method: 'DELETE' }),
};
