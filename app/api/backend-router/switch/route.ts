import { NextRequest, NextResponse } from 'next/server';
import { callGatewayAdmin, isAuthorizedAdmin } from '@/lib/gateway-admin';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const authorized = await isAuthorizedAdmin(request.headers.get('authorization'));
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { url?: unknown } | null = null;
  try {
    body = (await request.json()) as { url?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const url = typeof body?.url === 'string' ? body.url.trim() : '';
  if (!url) {
    return NextResponse.json({ error: 'Missing backend URL' }, { status: 400 });
  }

  try {
    const response = await callGatewayAdmin('switch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const data = await response.json().catch(() => ({}));

    return NextResponse.json(data, { status: response.ok ? 200 : response.status });
  } catch {
    return NextResponse.json(
      { error: 'Gateway unreachable. Check GATEWAY_ADMIN_URL and try again.' },
      { status: 502 },
    );
  }
}
