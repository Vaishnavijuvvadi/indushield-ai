/**
 * Demo-only session handling. Stores a display profile in localStorage so the
 * UI is navigable. Replace with backend authentication (FastAPI) before real use.
 */
const KEY = "iids-demo-session";

export interface DemoUser {
  name: string;
  email: string;
  role: string;
}

export function getSession(): DemoUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DemoUser) : null;
  } catch {
    return null;
  }
}

export function signInDemo(user: DemoUser) {
  localStorage.setItem(KEY, JSON.stringify(user));
}

export function signOutDemo() {
  localStorage.removeItem(KEY);
}
