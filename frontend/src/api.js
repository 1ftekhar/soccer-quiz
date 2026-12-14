// One small helper for every call to the backend.
//
// Why a helper instead of calling fetch() everywhere?
// - The "/api" prefix, JSON handling and the login token live in one place.
// - Errors are turned into one kind of exception (ApiError) with the server's
//   message, so pages can simply show `error.message`.

const TOKEN_KEY = "soccer-quiz-token";

// --- The login token (used from Step 11) ---------------------------------------
// Stored in localStorage: simple, but readable by any script on the page.
// See "Authentication" in the README for the tradeoff.
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// Called when the server rejects our token (expired or invalid), so the app
// can log the user out wherever they are. AuthContext registers it.
let onUnauthorized = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

// --- Errors -------------------------------------------------------------------
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status; // the HTTP status code, e.g. 401 or 409
  }
}

const SERVER_DOWN = "Can't reach the server. Is the backend running?";

// FastAPI sends errors as {"detail": "..."}. For validation errors (422),
// "detail" is a list of problems; we show the first one's message.
function errorMessage(body, status) {
  const detail = body?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) return detail[0].msg;
  // 502/503/504 with no FastAPI message: a proxy couldn't reach the backend.
  if (status >= 502 && status <= 504) return SERVER_DOWN;
  return `Request failed (${status})`;
}

// Parses a response body as JSON, or returns null if it's empty or not JSON
// (for example, an error page from a proxy).
function parseJson(text) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

// --- The request helper -------------------------------------------------------
/**
 * Calls the API and returns the parsed JSON response.
 *
 * Examples:
 *   await api("/categories")
 *   await api("/quizzes", { method: "POST", json: { league_id: 1 } })
 *   await api("/auth/login", { method: "POST", form: { username, password } })
 */
export async function api(path, { method = "GET", json, form } = {}) {
  const headers = {};
  let body;

  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form !== undefined) {
    // The login endpoint expects a form, not JSON (the OAuth2 standard).
    body = new URLSearchParams(form);
  }

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body });
  } catch {
    // fetch only throws when there's no response at all (e.g. no network).
    throw new ApiError(0, SERVER_DOWN);
  }

  const data = parseJson(await response.text());

  if (!response.ok) {
    // We sent a token and the server said 401: the token is no good any more.
    if (response.status === 401 && token) {
      clearToken();
      onUnauthorized?.();
    }
    throw new ApiError(response.status, errorMessage(data, response.status));
  }
  return data;
}
