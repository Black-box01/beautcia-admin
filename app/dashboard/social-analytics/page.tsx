'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Twitter, Users, MousePointerClick, Target, Link2, RefreshCw,
  ExternalLink, Unlink, Loader2, TrendingUp, CheckCircle2, AlertTriangle,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';

const SOURCE_OPTIONS = [
  { value: 'x', label: 'X (Twitter)' },
];

const PERIOD_OPTIONS = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
];

interface SocialStats {
  summary: {
    totalAttributed: number;
    withTwclid: number;
    withAdServices: number;
    campaignCount: number;
  };
  campaigns: { campaign: string; signups: number; lastAttributed: string }[];
  dailyMetrics: {
    date: string; campaignId: string; campaignName: string;
    impressions: number; clicks: number; spend: number;
    conversions: number; ctr: number;
  }[];
}

interface Attribution {
  id: string;
  userId: string;
  userName?: string;
  email?: string;
  source: string;
  twclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  landingUrl?: string;
  platform?: string;
  hasAdServices: boolean;
  matchedAds: boolean;
  createdAt: string;
}

interface SocialAccount {
  id: string;
  provider: string;
  providerAccountId: string;
  accountName?: string;
  status: string;
  adsAccountId?: string;
  connected: boolean;
  expiresAt?: string;
  updatedAt?: string;
}

export default function SocialAnalyticsPage() {
  const [source, setSource] = useState('x');
  const [period, setPeriod] = useState('30d');
  const [activeTab, setActiveTab] = useState<'overview' | 'attributions' | 'accounts'>('overview');

  const [stats, setStats] = useState<SocialStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [attributions, setAttributions] = useState<Attribution[]>([]);
  const [attrTotal, setAttrTotal] = useState(0);
  const [attrPage, setAttrPage] = useState(1);
  const [loadingAttr, setLoadingAttr] = useState(false);

  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await apiClient.get(`/social-analytics/stats?source=${source}&period=${period}`);
      if (res.data?.success) setStats(res.data.data);
    } catch (err) {
      console.error('Failed to fetch social stats:', err);
    }
    setLoadingStats(false);
  }, [source, period]);

  const fetchAttributions = useCallback(async () => {
    setLoadingAttr(true);
    try {
      const res = await apiClient.get(
        `/social-analytics/attributions?source=${source}&page=${attrPage}&limit=25`,
      );
      if (res.data?.success) {
        setAttributions(res.data.data.data);
        setAttrTotal(res.data.data.total);
      }
    } catch (err) {
      console.error('Failed to fetch attributions:', err);
    }
    setLoadingAttr(false);
  }, [source, attrPage]);

  const fetchAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const res = await apiClient.get(`/social-analytics/accounts?provider=${source}`);
      if (res.data?.success) setAccounts(res.data.data || []);
    } catch (err) {
      console.error('Failed to fetch accounts:', err);
    }
    setLoadingAccounts(false);
  }, [source]);

  useEffect(() => { fetchStats(); }, [fetchStats]);
  useEffect(() => { fetchAttributions(); }, [fetchAttributions]);
  useEffect(() => { fetchAccounts(); }, [fetchAccounts]);

  // Listen for the X OAuth popup callback
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'x_oauth_callback') {
        setConnecting(false);
        if (event.data.payload?.ok) {
          fetchAccounts();
          fetchStats();
        } else {
          alert(`Could not connect X account: ${event.data.payload?.error || 'unknown error'}`);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [fetchAccounts, fetchStats]);

  const connectX = async () => {
    setConnecting(true);
    try {
      const base = apiClient.defaults.baseURL || '';
      const redirectUri = `${base}/social-analytics/x/callback`;
      const res = await apiClient.get(`/social-analytics/x/connect-url?redirectUri=${encodeURIComponent(redirectUri)}`);
      if (res.data?.success && res.data.data?.url) {
        window.open(res.data.data.url, 'x_oauth', 'width=600,height=720');
      } else {
        alert(res.data?.message || 'Could not start X connect flow. Check backend credentials.');
        setConnecting(false);
      }
    } catch (err: any) {
      console.error('Connect failed:', err);
      alert(err?.response?.data?.message || 'Could not start X connect flow.');
      setConnecting(false);
    }
  };

  const unlinkAccount = async (id: string) => {
    if (!confirm('Disconnect this X account? Attribution history is kept.')) return;
    try {
      await apiClient.delete(`/social-analytics/accounts/${id}`);
      fetchAccounts();
    } catch (err) {
      console.error('Unlink failed:', err);
    }
  };

  const refreshMetrics = async () => {
    setRefreshing(true);
    try {
      await apiClient.post(`/social-analytics/refresh?source=${source}&days=${parseInt(period)}`);
      await fetchStats();
      await fetchAccounts();
    } catch (err) {
      console.error('Refresh failed:', err);
    }
    setRefreshing(false);
  };

  const totalPages = Math.ceil(attrTotal / 25);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Social Analytics
          </h1>
          <p className="text-sm text-[#5f5e5e] mt-1">Track users acquired through social media ads and link ad accounts</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={source}
            onChange={(e) => { setSource(e.target.value); setAttrPage(1); }}
            className="text-sm border border-[#d2c4b5]/40 rounded-lg px-3 py-2 bg-white text-[#0b1c30]"
          >
            {SOURCE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="text-sm border border-[#d2c4b5]/40 rounded-lg px-3 py-2 bg-white text-[#0b1c30]"
          >
            {PERIOD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button
            onClick={refreshMetrics}
            disabled={refreshing}
            className="p-2 rounded-lg border border-[#d2c4b5]/40 hover:bg-gray-50 disabled:opacity-50"
            title="Refresh campaign metrics from X"
          >
            {refreshing ? <Loader2 className="w-4 h-4 text-[#795825] animate-spin" /> : <RefreshCw className="w-4 h-4 text-[#795825]" />}
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={<Users className="w-5 h-5 text-[#795825]" />} label="Attributed Signups" value={stats?.summary.totalAttributed ?? 0} loading={loadingStats} />
        <StatCard icon={<Target className="w-5 h-5 text-[#795825]" />} label="With Click ID (twclid)" value={stats?.summary.withTwclid ?? 0} loading={loadingStats} />
        <StatCard icon={<TrendingUp className="w-5 h-5 text-[#795825]" />} label="AdServices Matches" value={stats?.summary.withAdServices ?? 0} loading={loadingStats} />
        <StatCard icon={<MousePointerClick className="w-5 h-5 text-[#795825]" />} label="Campaigns" value={stats?.summary.campaignCount ?? 0} loading={loadingStats} />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#d2c4b5]/30">
        {([
          { key: 'overview', label: 'Overview' },
          { key: 'attributions', label: `Attributions (${attrTotal})` },
          { key: 'accounts', label: 'Accounts' },
        ] as const).map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === t.key ? 'border-[#B28B53] text-[#B28B53]' : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 xl:col-span-6 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Signups by Campaign</h4>
            <div className="space-y-2">
              {(stats?.campaigns || []).length === 0 && <p className="text-xs text-[#807568]">No attributed signups yet.</p>}
              {(stats?.campaigns || []).map((c, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-[#d2c4b5]/10 last:border-0">
                  <span className="text-xs font-medium text-[#0b1c30] truncate max-w-[60%]">{c.campaign}</span>
                  <span className="text-xs font-bold text-[#B28B53]">{c.signups}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="col-span-12 xl:col-span-6 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Campaign Metrics (from X Ads)</h4>
            {(stats?.dailyMetrics || []).length === 0 ? (
              <p className="text-xs text-[#807568]">No metrics yet. Connect an X account with Ads access, then Refresh.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[#807568] uppercase text-[10px] border-b border-[#d2c4b5]/30">
                      <th className="text-left py-2 font-semibold">Date</th>
                      <th className="text-left py-2 font-semibold">Campaign</th>
                      <th className="text-right py-2 font-semibold">Impr.</th>
                      <th className="text-right py-2 font-semibold">Clicks</th>
                      <th className="text-right py-2 font-semibold">CTR</th>
                      <th className="text-right py-2 font-semibold">Spend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(stats?.dailyMetrics || []).slice(0, 30).map((m, i) => (
                      <tr key={i} className="border-b border-[#d2c4b5]/10 last:border-0">
                        <td className="py-2 text-[#807568] whitespace-nowrap">{new Date(m.date).toLocaleDateString()}</td>
                        <td className="py-2 text-[#0b1c30] font-medium truncate max-w-[160px]">{m.campaignName || m.campaignId}</td>
                        <td className="py-2 text-right text-[#0b1c30]">{m.impressions.toLocaleString()}</td>
                        <td className="py-2 text-right text-[#0b1c30]">{m.clicks.toLocaleString()}</td>
                        <td className="py-2 text-right text-[#0b1c30]">{(m.ctr * 100).toFixed(2)}%</td>
                        <td className="py-2 text-right text-[#0b1c30]">${Number(m.spend).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Attributions */}
      {activeTab === 'attributions' && (
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[#807568] uppercase text-[10px] border-b border-[#d2c4b5]/30 bg-[#faf8f5]">
                  <th className="text-left py-3 px-4 font-semibold">User</th>
                  <th className="text-left py-3 px-4 font-semibold">Campaign</th>
                  <th className="text-left py-3 px-4 font-semibold">Medium</th>
                  <th className="text-left py-3 px-4 font-semibold">Click ID</th>
                  <th className="text-center py-3 px-4 font-semibold">Platform</th>
                  <th className="text-center py-3 px-4 font-semibold">AdServices</th>
                  <th className="text-right py-3 px-4 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody>
                {loadingAttr && (
                  <tr><td colSpan={7} className="py-8 text-center text-[#807568]">Loading…</td></tr>
                )}
                {!loadingAttr && attributions.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-[#807568]">No attributions recorded yet.</td></tr>
                )}
                {!loadingAttr && attributions.map((a) => (
                  <tr key={a.id} className="border-b border-[#d2c4b5]/10 last:border-0 hover:bg-[#faf8f5]">
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-[#0b1c30]">{a.userName || '—'}</p>
                      <p className="text-[#807568] truncate max-w-[180px]">{a.email}</p>
                    </td>
                    <td className="py-2.5 px-4 text-[#0b1c30]">{a.utmCampaign || '—'}</td>
                    <td className="py-2.5 px-4 text-[#807568]">{a.utmMedium || '—'}</td>
                    <td className="py-2.5 px-4 font-mono text-[#B28B53] truncate max-w-[140px]" title={a.twclid || ''}>
                      {a.twclid ? a.twclid.slice(0, 16) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-center text-[#0b1c30] capitalize">{a.platform || '—'}</td>
                    <td className="py-2.5 px-4 text-center">
                      {a.hasAdServices ? <CheckCircle2 className="w-4 h-4 text-green-600 inline" /> : <span className="text-[#c9c1b6]">—</span>}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[#807568] whitespace-nowrap">{new Date(a.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#d2c4b5]/20">
              <button onClick={() => setAttrPage((p) => Math.max(1, p - 1))} disabled={attrPage <= 1} className="text-xs text-[#795825] disabled:opacity-40">Previous</button>
              <span className="text-xs text-[#807568]">Page {attrPage} of {totalPages}</span>
              <button onClick={() => setAttrPage((p) => Math.min(totalPages, p + 1))} disabled={attrPage >= totalPages} className="text-xs text-[#795825] disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      )}

      {/* Accounts */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          <div className="bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold text-[#0b1c30]">Link your X (Twitter) account</h4>
              <p className="text-xs text-[#5f5e5e] mt-1 max-w-lg">Connect the account that runs your ads so campaign spend and impressions are pulled into this dashboard, and to send conversion events back to X.</p>
            </div>
            <button
              onClick={connectX}
              disabled={connecting}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0b1c30] text-white text-sm font-medium hover:bg-[#1a3050] disabled:opacity-60"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Twitter className="w-4 h-4" />}
              Connect X
            </button>
          </div>

          <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
            <div className="px-6 py-3 border-b border-[#d2c4b5]/20">
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Connected Accounts</h4>
            </div>
            {loadingAccounts ? (
              <div className="py-8 text-center text-[#807568] text-xs">Loading…</div>
            ) : accounts.length === 0 ? (
              <div className="py-8 text-center text-[#807568] text-xs">No accounts linked yet.</div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[#807568] uppercase text-[10px] border-b border-[#d2c4b5]/30 bg-[#faf8f5]">
                    <th className="text-left py-3 px-4 font-semibold">Account</th>
                    <th className="text-left py-3 px-4 font-semibold">Ads Account</th>
                    <th className="text-center py-3 px-4 font-semibold">Status</th>
                    <th className="text-right py-3 px-4 font-semibold">Updated</th>
                    <th className="text-right py-3 px-4 font-semibold"></th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acc) => (
                    <tr key={acc.id} className="border-b border-[#d2c4b5]/10 last:border-0">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <Link2 className="w-3.5 h-3.5 text-[#807568]" />
                          <span className="font-medium text-[#0b1c30]">{acc.accountName || acc.providerAccountId}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-[#807568] font-mono">{acc.adsAccountId || '—'}</td>
                      <td className="py-2.5 px-4 text-center">
                        {acc.status === 'connected' && acc.connected ? (
                          <span className="inline-flex items-center gap-1 text-green-600"><CheckCircle2 className="w-3.5 h-3.5" />Connected</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#b91c1c]"><AlertTriangle className="w-3.5 h-3.5" />{acc.status}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#807568]">{acc.updatedAt ? new Date(acc.updatedAt).toLocaleString() : '—'}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                          {acc.adsAccountId && (
                            <a href={`https://ads.x.com/linear/advertise/campaigns`} target="_blank" rel="noopener noreferrer" className="text-[#795825] inline-flex items-center gap-1 hover:underline">
                              <ExternalLink className="w-3.5 h-3.5" />Ads
                            </a>
                          )}
                          {acc.status === 'connected' && (
                            <button onClick={() => unlinkAccount(acc.id)} className="text-[#b91c1c] inline-flex items-center gap-1 hover:underline">
                              <Unlink className="w-3.5 h-3.5" />Disconnect
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Helper Components ──────────────────────────────────────────────

function StatCard({ icon, label, value, loading }: { icon: React.ReactNode; label: string; value: number; loading?: boolean }) {
  return (
    <div className="bg-white p-4 rounded-xl border border-[#d2c4b5]/30 card-shadow">
      <div className="flex items-center gap-2 mb-2">
        <div className="bg-[#795825]/10 p-1.5 rounded-lg">{icon}</div>
      </div>
      <p className="text-[10px] text-[#5f5e5e] uppercase font-semibold">{label}</p>
      {loading ? (
        <div className="h-7 w-12 bg-[#d2c4b5]/20 rounded mt-1 animate-pulse" />
      ) : (
        <p className="text-xl font-bold mt-0.5 text-[#0b1c30]">{value.toLocaleString()}</p>
      )}
    </div>
  );
}
