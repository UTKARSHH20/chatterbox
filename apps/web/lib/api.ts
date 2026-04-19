import { useAuthStore } from "../stores/authStore";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

type FetchOptions = RequestInit & {
  requiresAuth?: boolean;
};

export async function fetchApi<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { requiresAuth = true, ...customOptions } = options;
  
  const headers = new Headers(customOptions.headers);
  headers.set("Content-Type", "application/json");

  if (requiresAuth) {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...customOptions,
    headers,
  });

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Unable to parse API response");
  }

  if (!response.ok || !data.success) {
    if (response.status === 401 && requiresAuth) {
      useAuthStore.getState().logout();
    }
    throw new Error(data.error?.message || "An error occurred");
  }

  return data;
}
