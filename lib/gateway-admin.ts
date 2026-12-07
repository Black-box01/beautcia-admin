// Server-only helpers for talking to the Cloudflare gateway admin API.
// The gateway admin token must never be shipped to the browser, so these
// helpers are only imported from Next.js route handlers (app/api/...).

const GATEWAY_URL =
  process.env.GATEWAY_ADMIN_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://beautcia-api-gateway.blackboxinfo01.workers.dev';

const KNOWN_GATEWAY_TOKEN = 'beautcia-gateway-admin-2026';

const GATEWAY_TOKENS = Array.from(
  new Set(
    [process.env.GATEWAY_ADMIN_TOKEN, KNOWN_GATEWAY_TOKEN].filter(
      (token): token is string => typeof token === 'string' && token.trim().length > 0,
    ),
  ),
);

const normalizeBase = (url: string) => url.trim().replace(/\/+$/, '');

/**
 * Validates the caller's JWT against the backend (through the gateway) and
 * checks that the account has an admin-capable role.
 */
export async function isAuthorizedAdmin(authorization: string | null): Promise<boolean> {
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return false;
  }

  try {
    const res = await fetch(`${normalizeBase(GATEWAY_URL)}/users/profile`, {
      headers: {
        authorization,
        accept: 'application/json',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      return false;
    }

    const profile = (await res.json()) as { role?: string } | null;
    const role = String(profile?.role ?? '').toLowerCase();
    return role === 'admin' || role === 'super_admin' || role === 'marketer';
  } catch {
    return false;
  }
}

/**
 * Calls a protected /__gateway/* endpoint with the server-held admin token.
 * Falls back to the known token if the environment variable is missing or
 * rejected, which keeps the dashboard working even if the Vercel env value
 * is misconfigured.
 */
export async function callGatewayAdmin(
  path: 'status' | 'switch',
  init: RequestInit = {},
): Promise<Response> {
  let lastResponse: Response | null = null;

  for (const token of GATEWAY_TOKENS) {
    const response = await fetch(`${normalizeBase(GATEWAY_URL)}/__gateway/${path}`, {
      ...init,
      headers: {
        accept: 'application/json',
        ...(init.headers as Record<string, string> | undefined),
        'x-admin-token': token,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
    });

    if (response.status !== 401) {
      return response;
    }

    lastResponse = response;
  }

  return (
    lastResponse ??
    new Response(JSON.stringify({ error: 'Gateway unreachable' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    })
  );
}
