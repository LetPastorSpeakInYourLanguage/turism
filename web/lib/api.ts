/* The only place that knows the API exists.

   Works on both sides of the render boundary: server components need an
   absolute URL (there is no origin during SSR), the browser wants a relative
   one so the session cookie and the Next rewrite both apply. */

import type {
  Basemap,
  Comment,
  FeatureCollection,
  MyContributions,
  Session,
  SiteCard,
  SiteDetail,
  SiteFeature,
  Taxonomy,
} from './types';

const SERVER_ORIGIN = process.env.DJANGO_ORIGIN ?? 'http://127.0.0.1:8000';

const isServer = typeof window === 'undefined';

function url(path: string, params?: Record<string, string | number | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  const base = isServer ? `${SERVER_ORIGIN}/api/v1` : '/api/v1';
  return `${base}${path}${qs ? `?${qs}` : ''}`;
}

class ApiError extends Error {
  constructor(readonly status: number, readonly body: unknown, message: string) {
    super(message);
  }
}

async function get<T>(path: string, params?: Parameters<typeof url>[1], init?: RequestInit): Promise<T> {
  const response = await fetch(url(path, params), {
    // Read endpoints are cached briefly on the server; the map refetches on
    // the client anyway, and a stale marker for 60s costs nothing.
    next: isServer ? { revalidate: 60 } : undefined,
    credentials: 'include',
    ...init,
  });
  if (!response.ok) {
    throw new ApiError(response.status, null, `GET ${path} failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

/* -- CSRF ---------------------------------------------------------------
   Django sets the cookie; every write echoes it back in the header. */
function csrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

export async function ensureCsrf(): Promise<void> {
  if (!csrfToken()) await fetch('/api/v1/auth/csrf/', { credentials: 'include' });
}

async function send<T>(path: string, body: unknown, method = 'POST'): Promise<T> {
  await ensureCsrf();
  const isFormData = body instanceof FormData;
  const response = await fetch(url(path), {
    method,
    credentials: 'include',
    headers: {
      'X-CSRFToken': csrfToken(),
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    },
    body: isFormData ? body : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, payload, `${method} ${path} failed`);
  }
  return payload as T;
}

/* -- reads -------------------------------------------------------------- */
export const api = {
  taxonomy: (lang: string) => get<Taxonomy>('/taxonomy/', { lang }),

  strings: (lang: string) =>
    get<{ lang: string; strings: Record<string, string> }>('/strings/', { lang }),

  basemap: () => get<Basemap>('/basemap/'),

  /** Map markers. Excludes sites with no coordinates by definition. */
  siteFeatures: (params: { lang: string; q?: string; category?: string; woreda?: string }) =>
    get<FeatureCollection<SiteFeature>>('/sites/', params),

  /** Search rows and the crawlable list. **Includes** unpinned sites. */
  searchSites: (params: { lang: string; q?: string; category?: string; woreda?: string }) =>
    get<{ count: number; results: SiteCard[] }>('/sites/search/', params),

  site: (slug: string, lang: string) => get<SiteDetail>(`/sites/${slug}/`, { lang }),

  comments: (slug: string) =>
    get<{ count: number; results: Comment[] }>(`/sites/${slug}/comments/`),

  session: () => get<Session>('/me/'),

  myContributions: () => get<MyContributions>('/me/contributions/'),

  /* -- writes ----------------------------------------------------------- */
  postComment: (slug: string, body: string) =>
    send<Comment>(`/sites/${slug}/comments/`, { body }),

  likeComment: (id: number, on: boolean) =>
    send<{ like_count: number }>(`/comments/${id}/like/`, {}, on ? 'POST' : 'DELETE'),

  reportComment: (id: number, reason: string, detail = '') =>
    send<{ reported: boolean }>(`/comments/${id}/report/`, { reason, detail }),

  uploadPhotos: (slug: string, files: File[], captions: string[]) => {
    const form = new FormData();
    files.forEach((file) => form.append('photos', file));
    captions.forEach((caption) => form.append('captions', caption));
    return send<{ submitted: number; detail: string }>(`/sites/${slug}/photos/`, form);
  },

  suggest: (payload: Record<string, unknown>) => send<unknown>('/suggestions/', payload),

  login: (email: string, password: string) =>
    send<Session>('/auth/login/', { email, password }),

  register: (data: {
    email: string;
    password: string;
    display_name?: string;
    home_town?: string;
    lang?: string;
  }) => send<Session>('/auth/register/', data),

  logout: () => send<Session>('/auth/logout/', {}),

  verifyEmail: (token: string) =>
    send<{ verified: boolean; email: string }>('/auth/verify-email/', { token }),

  resendVerification: (lang?: string) =>
    send<{ sent: boolean }>('/auth/resend-verification/', { lang }),

  requestPasswordReset: (email: string, lang?: string) =>
    send<{ sent: boolean }>('/auth/request-password-reset/', { email, lang }),

  confirmPasswordReset: (uid: string, token: string, password: string) =>
    send<Session>('/auth/confirm-password-reset/', { uid, token, password }),

  updateProfile: (data: { display_name?: string; home_town?: string }) =>
    send<Session>('/me/', data, 'PATCH'),

  updateAvatar: (file: File) => {
    const form = new FormData();
    form.append('avatar', file);
    return send<{ avatar: string }>('/me/avatar/', form);
  },

  changePassword: (currentPassword: string, newPassword: string) =>
    send<{ changed: boolean }>('/me/change-password/', {
      current_password: currentPassword,
      new_password: newPassword,
    }),
};

export { ApiError };
