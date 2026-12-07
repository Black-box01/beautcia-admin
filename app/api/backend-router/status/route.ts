import { NextRequest, NextResponse } from 'next/server';
import { callGatewayAdmin, isAuthorizedAdmin } from '@/lib/gateway-admin';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const authorized = await isAuthorizedAdmin(request.headers.get('authorization'));
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const response = await callGatewayAdmin('status');
    const data = await response.json().catch(() => ({}));

    return NextResponse.json(data, { status: response.ok ? 200 : response.status });
  } catch {
    return NextResponse.json(
      { error: 'Gateway unreachable. Check GATEWAY_ADMIN_URL and try again.' },
      { status: 502 },
    );
  }
}
