const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY;

export class ApiError extends Error {
  constructor(public status: number, public payload: unknown) {
    super(`API request failed with status ${status}`);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers ?? {});
  if (!headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (API_KEY && !headers.has("x-api-key")) {
    headers.set("x-api-key", API_KEY);
  }
  // Inject JWT Bearer token from auth store if available
  if (!headers.has("authorization") && typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("leanai-portal-auth");
      if (stored) {
        const token = JSON.parse(stored)?.state?.token;
        if (token) headers.set("authorization", `Bearer ${token}`);
      }
    } catch { /* ignore */ }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, payload);
  }

  return payload as T;
}
