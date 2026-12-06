'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, platformSettingsApi, backendRouterApi, type PlatformSettings, type BackendRouterStatus } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store';
import { calculatePlatformFee, cn, formatCurrency, formatDate, roundMoney } from '@/lib/utils';
import {
  User, Lock, Bell, Settings as SettingsIcon, Camera, Eye, EyeOff,
  Save, ChevronDown, Percent, CheckCircle, Server, RefreshCw,
} from 'lucide-react';

type TabKey = 'profile' | 'security' | 'notifications' | 'system';

interface ProfileData {
  name: string;
  email: string;
  phoneNumber: string;
  role: string;
  profileImage?: string;
}

interface NotificationPrefs {
  newBookings: { email: boolean; push: boolean };
  paymentSuccess: { email: boolean; push: boolean };
  systemAlerts: { email: boolean; push: boolean };
}

const tabs: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: 'profile', label: 'Profile', icon: User },
  { key: 'security', label: 'Security', icon: Lock },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'system', label: 'System Preferences', icon: SettingsIcon },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('profile');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);

  // Profile form state
  const [profileForm, setProfileForm] = useState<Partial<ProfileData>>({});
  const [profileInitialized, setProfileInitialized] = useState(false);

  // Security form state
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });

  // Notification state
  const [notifications, setNotifications] = useState<NotificationPrefs>({
    newBookings: { email: true, push: true },
    paymentSuccess: { email: true, push: false },
    systemAlerts: { email: true, push: true },
  });

  // System preferences state
  const [systemPrefs, setSystemPrefs] = useState({
    currency: 'NGN',
    language: 'en',
    timezone: 'Africa/Lagos',
  });
  const [companyProfitDraft, setCompanyProfitDraft] = useState<{ updatedAt?: string; value: string }>({ value: '' });
  const [selectedBackend, setSelectedBackend] = useState('');

  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  // Fetch profile
  const { data: profileData } = useQuery({
    queryKey: ['admin-profile'],
    queryFn: async () => {
      const res = await apiClient.get('/users/profile');
      return res.data;
    },
  });

  const {
    data: platformSettings,
    isLoading: platformSettingsLoading,
    error: platformSettingsError,
  } = useQuery<PlatformSettings>({
    queryKey: ['platform-settings'],
    queryFn: platformSettingsApi.get,
    enabled: activeTab === 'system',
  });

  const {
    data: backendRouterStatus,
    isLoading: backendRouterLoading,
    isFetching: backendRouterFetching,
    error: backendRouterError,
    refetch: refetchBackendRouter,
  } = useQuery<BackendRouterStatus>({
    queryKey: ['backend-router-status'],
    queryFn: backendRouterApi.status,
    enabled: activeTab === 'system',
    refetchInterval: 30_000,
    retry: 1,
  });

  const switchBackendMutation = useMutation({
    mutationFn: backendRouterApi.switch,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backend-router-status'] });
    },
  });

  useEffect(() => {
    if (!selectedBackend && backendRouterStatus?.activeBackend) {
      setSelectedBackend(backendRouterStatus.activeBackend);
    }
  }, [backendRouterStatus?.activeBackend, selectedBackend]);

  const handleSwitchBackend = () => {
    if (!selectedBackend || selectedBackend === backendRouterStatus?.activeBackend) {
      return;
    }
    if (!window.confirm(`Switch all API traffic to ${selectedBackend}?`)) {
      return;
    }
    switchBackendMutation.mutate(selectedBackend);
  };

  const backendSwitchError =
    switchBackendMutation.error instanceof Error
      ? (switchBackendMutation.error as Error & { response?: { data?: { message?: string } } }).response?.data?.message ||
        switchBackendMutation.error.message
      : '';

  const companyProfitInput = companyProfitDraft.updatedAt === platformSettings?.updatedAt
    ? companyProfitDraft.value
    : String(platformSettings?.companyProfitPercentage ?? '');

  const updatePlatformSettingsMutation = useMutation({
    mutationFn: platformSettingsApi.update,
    onSuccess: (data) => {
      queryClient.setQueryData<PlatformSettings>(['platform-settings'], data);
      setCompanyProfitDraft({
        updatedAt: data.updatedAt,
        value: String(data.companyProfitPercentage),
      });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
    },
  });

  const companyProfitNumber = Number(companyProfitInput);
  const companyProfitError = companyProfitInput.trim() === ''
    ? 'Enter a company profit percentage.'
    : !/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(companyProfitInput)
      ? 'Use a number with no more than two decimal places.'
      : !Number.isFinite(companyProfitNumber) || companyProfitNumber < 0 || companyProfitNumber > 100
        ? 'Percentage must be between 0 and 100.'
        : '';

  const previewRate = companyProfitError
    ? Number(platformSettings?.companyProfitPercentage ?? 10)
    : companyProfitNumber;
  const sampleBookingAmount = 10000;
  const samplePlatformFee = calculatePlatformFee(sampleBookingAmount, previewRate);
  const sampleBusinessPayout = roundMoney(sampleBookingAmount - samplePlatformFee);

  const handleSaveCompanyProfit = () => {
    if (companyProfitError) return;
    updatePlatformSettingsMutation.mutate(companyProfitNumber);
  };

  // Initialize profile form when data loads
  if (profileData && !profileInitialized) {
    setProfileForm({
      name: profileData.name || '',
      email: profileData.email || '',
      phoneNumber: profileData.phoneNumber || '',
      role: profileData.role || 'Admin',
      profileImage: profileData.profileImage || '',
    });
    setProfileInitialized(true);
  }

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: (data: Partial<ProfileData>) =>
      apiClient.put('/users/profile', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-profile'] });
    },
  });

  // Upload profile image mutation
  const uploadImageMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiClient.post('/users/profile/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.imageUrl) {
        setProfileForm((prev) => ({ ...prev, profileImage: data.imageUrl }));
        setProfileImagePreview(null);
        queryClient.invalidateQueries({ queryKey: ['admin-profile'] });
      }
    },
  });

  const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setProfileImagePreview(URL.createObjectURL(file));
      uploadImageMutation.mutate(file);
    }
  };

  const handleSaveProfile = () => {
    updateProfileMutation.mutate({
      name: profileForm.name,
      email: profileForm.email,
      phoneNumber: profileForm.phoneNumber,
    });
  };

  const handleUpdatePassword = () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword) return;
    // Use forgot-password flow or direct password update
    apiClient.post('/auth/forgot-password', { email: user?.email || profileForm.email })
      .then(() => {
        setPasswordForm({ currentPassword: '', newPassword: '' });
      });
  };

  const displayName = profileForm.name || user?.name || 'Administrator';
  const displayRole = profileForm.role || 'Admin';
  const displayImage = profileImagePreview || profileForm.profileImage || '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-[#0b1c30]">Global Settings</h1>
        <p className="text-sm text-[#5f5e5e] mt-1">
          Manage your administrator profile, security preferences, and system-wide configurations.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-[#d2c4b5]/30 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex items-center gap-2 pb-3 px-4 text-xs font-semibold uppercase tracking-wide border-b-2 transition-all whitespace-nowrap',
                isActive
                  ? 'text-[#795825] border-[#795825]'
                  : 'text-[#4f453a] border-transparent hover:text-[#795825]'
              )}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'profile' && (
        <section className="space-y-6">
          <div className="bg-white p-8 rounded-xl border border-[#d2c4b5]/10 card-shadow">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5f5e5e] mb-6">Personal Information</h3>
            <div className="flex flex-col md:flex-row items-start gap-8">
              {/* Profile Image */}
              <div className="relative group">
                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-[#d3e4fe] bg-[#f8f9ff]">
                  {displayImage ? (
                    <Image
                      src={displayImage}
                      alt={displayName}
                      width={128}
                      height={128}
                      unoptimized
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#b28b53] text-white text-3xl font-bold">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <label className="absolute bottom-0 right-0 bg-[#795825] p-2 rounded-full text-white shadow-lg cursor-pointer hover:scale-110 transition-transform">
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleProfileImageChange}
                  />
                </label>
              </div>

              {/* Form Fields */}
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[#5f5e5e]">Full Name</label>
                  <input
                    type="text"
                    value={profileForm.name || ''}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full p-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] focus:ring-1 focus:ring-[#795825] outline-none transition-all"
                    placeholder="Enter your full name"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[#5f5e5e]">Email Address</label>
                  <input
                    type="email"
                    value={profileForm.email || ''}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
                    className="w-full p-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] focus:ring-1 focus:ring-[#795825] outline-none transition-all"
                    placeholder="Enter your email"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[#5f5e5e]">Phone Number</label>
                  <input
                    type="tel"
                    value={profileForm.phoneNumber || ''}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, phoneNumber: e.target.value }))}
                    className="w-full p-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] focus:ring-1 focus:ring-[#795825] outline-none transition-all"
                    placeholder="+234 xxx xxx xxxx"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[#5f5e5e]">Role</label>
                  <input
                    type="text"
                    value={displayRole}
                    disabled
                    className="w-full p-3 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm text-[#5f5e5e] cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#d2c4b5]/20 flex justify-end">
              <button
                onClick={handleSaveProfile}
                disabled={updateProfileMutation.isPending}
                className="flex items-center gap-2 bg-[#795825] text-white px-8 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {updateProfileMutation.isPending ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'security' && (
        <section className="space-y-6">
          <div className="bg-white p-8 rounded-xl border border-[#d2c4b5]/10 card-shadow">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5f5e5e] mb-6">Change Password</h3>
            <div className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#5f5e5e]">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                    className="w-full p-3 pr-10 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none transition-all"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5f5e5e] hover:text-[#795825]"
                  >
                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#5f5e5e]">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                    className="w-full p-3 pr-10 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none transition-all"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5f5e5e] hover:text-[#795825]"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                onClick={handleUpdatePassword}
                className="w-full bg-[#795825] text-white py-3 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors"
              >
                Update Password
              </button>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'notifications' && (
        <section className="space-y-6">
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-[#f8f9ff]">
                <tr>
                  <th className="p-6 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Notification Type</th>
                  <th className="p-6 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e] text-center">Email</th>
                  <th className="p-6 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e] text-center">Push</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d2c4b5]/20">
                {([
                  { key: 'newBookings' as const, title: 'New Bookings', desc: 'Alerts for every new appointment created.' },
                  { key: 'paymentSuccess' as const, title: 'Payment Success', desc: 'Confirmed transaction notifications.' },
                  { key: 'systemAlerts' as const, title: 'System Alerts', desc: 'Critical infrastructure and security updates.' },
                ]).map((item) => (
                  <tr key={item.key}>
                    <td className="p-6">
                      <p className="text-sm font-semibold text-[#0b1c30]">{item.title}</p>
                      <p className="text-[11px] text-[#5f5e5e] mt-0.5">{item.desc}</p>
                    </td>
                    <td className="p-6 text-center">
                      <input
                        type="checkbox"
                        checked={notifications[item.key].email}
                        onChange={(e) =>
                          setNotifications((prev) => ({
                            ...prev,
                            [item.key]: { ...prev[item.key], email: e.target.checked },
                          }))
                        }
                        className="w-5 h-5 rounded border-[#d2c4b5] text-[#795825] focus:ring-[#795825]"
                      />
                    </td>
                    <td className="p-6 text-center">
                      <input
                        type="checkbox"
                        checked={notifications[item.key].push}
                        onChange={(e) =>
                          setNotifications((prev) => ({
                            ...prev,
                            [item.key]: { ...prev[item.key], push: e.target.checked },
                          }))
                        }
                        className="w-5 h-5 rounded border-[#d2c4b5] text-[#795825] focus:ring-[#795825]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'system' && (
        <section className="space-y-6">
          <div className="bg-white p-8 rounded-xl border border-[#d2c4b5]/10 card-shadow">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-[#eef4ff] text-[#2b5a9e]">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0b1c30]">Backend Server</h3>
                  <p className="text-[11px] text-[#5f5e5e] mt-1 max-w-2xl leading-relaxed">
                    Choose which Vercel deployment receives all API traffic. Both deployments share the same database, so only the active one should serve requests.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => refetchBackendRouter()}
                disabled={backendRouterFetching}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#d2c4b5]/30 text-[11px] font-semibold text-[#795825] hover:bg-[#faf8f5] transition-colors disabled:opacity-50"
              >
                <RefreshCw className={cn('w-3.5 h-3.5', backendRouterFetching && 'animate-spin')} />
                Refresh
              </button>
            </div>

            {backendRouterLoading ? (
              <div className="py-6 text-center text-xs text-[#5f5e5e]">Checking the backend router...</div>
            ) : backendRouterError ? (
              <div className="p-4 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700">
                Unable to reach the backend router. Make sure <code className="font-mono">GATEWAY_ADMIN_URL</code> and{' '}
                <code className="font-mono">GATEWAY_ADMIN_TOKEN</code> are configured on the backend.
              </div>
            ) : backendRouterStatus ? (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-xl border border-[#d2c4b5]/20 bg-[#faf8f5] p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Active backend</p>
                    <p className="text-xs font-medium text-[#0b1c30] mt-2 break-all">{backendRouterStatus.activeBackend}</p>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full text-[10px] font-semibold',
                        backendRouterStatus.healthy ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                      )}
                    >
                      <span className={cn('w-1.5 h-1.5 rounded-full', backendRouterStatus.healthy ? 'bg-green-600' : 'bg-red-600')} />
                      {backendRouterStatus.healthy ? 'Healthy' : 'Unhealthy'}
                    </span>
                  </div>

                  <div>
                    <label htmlFor="active-backend" className="block text-[11px] font-medium text-[#5f5e5e] mb-1.5">
                      Switch to
                    </label>
                    <div className="relative">
                      <select
                        id="active-backend"
                        value={selectedBackend}
                        onChange={(e) => {
                          setSelectedBackend(e.target.value);
                          switchBackendMutation.reset();
                        }}
                        className="w-full p-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none bg-white appearance-none pr-10"
                      >
                        {backendRouterStatus.allowedBackends.map((url) => (
                          <option key={url} value={url}>
                            {url}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e] pointer-events-none" />
                    </div>
                    <p className="text-[10px] text-[#5f5e5e] mt-2 leading-relaxed">
                      The router checks the selected deployment&apos;s health before switching. Existing requests may take up to 30 seconds to use the new backend.
                    </p>
                    <button
                      type="button"
                      onClick={handleSwitchBackend}
                      disabled={
                        !selectedBackend ||
                        selectedBackend === backendRouterStatus.activeBackend ||
                        switchBackendMutation.isPending
                      }
                      className="mt-4 flex items-center gap-2 bg-[#795825] text-white px-6 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {switchBackendMutation.isPending ? 'Switching...' : 'Switch Backend'}
                    </button>
                  </div>
                </div>

                {switchBackendMutation.isSuccess && (
                  <div className="mt-5 flex items-center gap-2 text-xs font-medium text-green-700">
                    <CheckCircle className="w-4 h-4" />
                    Traffic is now routed to {switchBackendMutation.data?.activeBackend}.
                  </div>
                )}
                {backendSwitchError && (
                  <div className="mt-5 p-3 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700">
                    {backendSwitchError}
                  </div>
                )}
              </>
            ) : null}
          </div>

          <div className="bg-white p-8 rounded-xl border border-[#d2c4b5]/10 card-shadow">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-[#f5ecdd] text-[#795825]">
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0b1c30]">Company Profit Percentage</h3>
                  <p className="text-[11px] text-[#5f5e5e] mt-1 max-w-2xl leading-relaxed">
                    Set the percentage Beautcia retains from eligible paid bookings. The first three completed paid bookings for each business remain commission-free.
                  </p>
                </div>
              </div>
              {platformSettings && (
                <div className="px-3 py-2 rounded-lg bg-[#f8f9ff] border border-[#d2c4b5]/20 whitespace-nowrap">
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Current saved rate</p>
                  <p className="text-sm font-bold text-[#795825] mt-0.5">{platformSettings.companyProfitPercentage}%</p>
                </div>
              )}
            </div>

            {platformSettingsLoading ? (
              <div className="py-8 text-center text-xs text-[#5f5e5e]">Loading company profit settings...</div>
            ) : platformSettingsError ? (
              <div className="p-4 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700">
                Unable to load the saved company profit percentage. Please refresh and try again.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div>
                    <label htmlFor="company-profit-percentage" className="block text-[11px] font-medium text-[#5f5e5e] mb-1.5">
                      Company profit percentage
                    </label>
                    <div className="relative">
                      <input
                        id="company-profit-percentage"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="100"
                        step="0.01"
                        value={companyProfitInput}
                        onChange={(e) => {
                          setCompanyProfitDraft({
                            updatedAt: platformSettings?.updatedAt,
                            value: e.target.value,
                          });
                          updatePlatformSettingsMutation.reset();
                        }}
                        aria-invalid={Boolean(companyProfitError)}
                        aria-describedby="company-profit-help"
                        className={cn(
                          'w-full p-3 pr-10 border rounded-lg text-sm text-[#0b1c30] focus:ring-1 outline-none transition-all',
                          companyProfitError
                            ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                            : 'border-[#d2c4b5]/30 focus:border-[#795825] focus:ring-[#795825]'
                        )}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#795825]">%</span>
                    </div>
                    <p id="company-profit-help" className={cn('text-[10px] mt-2', companyProfitError ? 'text-red-600' : 'text-[#5f5e5e]')}>
                      {companyProfitError || 'Enter a value from 0 to 100 with up to two decimal places.'}
                    </p>
                    <p className="text-[10px] text-[#5f5e5e] mt-2 leading-relaxed">
                      Changes apply to new bookings. Existing bookings keep the percentage captured when they were booked, and recorded payouts are never recalculated.
                    </p>
                    {platformSettings?.updatedAt && (
                      <p className="text-[10px] text-[#5f5e5e] mt-3">
                        Last updated {formatDate(platformSettings.updatedAt)}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#d2c4b5]/20 bg-[#faf8f5] p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Sample booking preview</p>
                    <div className="mt-4 space-y-3 text-xs">
                      <div className="flex justify-between gap-4 text-[#5f5e5e]">
                        <span>Booking amount</span>
                        <span className="font-medium text-[#0b1c30]">{formatCurrency(sampleBookingAmount)}</span>
                      </div>
                      <div className="flex justify-between gap-4 text-[#5f5e5e]">
                        <span>Company profit ({previewRate}%)</span>
                        <span className="font-medium text-[#0b1c30]">−{formatCurrency(samplePlatformFee)}</span>
                      </div>
                      <div className="flex justify-between gap-4 pt-3 border-t border-[#d2c4b5]/20 text-[#0b1c30]">
                        <span className="font-semibold">Business payout</span>
                        <span className="font-bold text-[#795825]">{formatCurrency(sampleBusinessPayout)}</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#5f5e5e] mt-4 leading-relaxed">
                      Preview assumes a chargeable booking after the first-three-bookings waiver. Monetary values are rounded to two decimal places.
                    </p>
                  </div>
                </div>

                {updatePlatformSettingsMutation.isSuccess && (
                  <div className="mt-5 flex items-center gap-2 text-xs font-medium text-green-700">
                    <CheckCircle className="w-4 h-4" />
                    Company profit percentage saved successfully.
                  </div>
                )}
                {updatePlatformSettingsMutation.isError && (
                  <div className="mt-5 p-3 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700">
                    Unable to save the company profit percentage. Please try again.
                  </div>
                )}
                <div className="mt-6 pt-5 border-t border-[#d2c4b5]/20 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveCompanyProfit}
                    disabled={Boolean(companyProfitError) || updatePlatformSettingsMutation.isPending}
                    className="flex items-center gap-2 bg-[#795825] text-white px-6 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Save className="w-4 h-4" />
                    {updatePlatformSettingsMutation.isPending ? 'Saving...' : 'Save Percentage'}
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="bg-white p-8 rounded-xl border border-[#d2c4b5]/10 card-shadow">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5f5e5e] mb-6">Regional Preferences</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#5f5e5e]">Default Currency</label>
                <div className="relative">
                  <select
                    value={systemPrefs.currency}
                    onChange={(e) => setSystemPrefs((prev) => ({ ...prev, currency: e.target.value }))}
                    className="w-full p-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none bg-white appearance-none pr-10"
                  >
                    <option value="NGN">Nigerian Naira (NGN)</option>
                    <option value="USD">US Dollar (USD)</option>
                    <option value="GBP">British Pound (GBP)</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e] pointer-events-none" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#5f5e5e]">System Language</label>
                <div className="relative">
                  <select
                    value={systemPrefs.language}
                    onChange={(e) => setSystemPrefs((prev) => ({ ...prev, language: e.target.value }))}
                    className="w-full p-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none bg-white appearance-none pr-10"
                  >
                    <option value="en">English (UK)</option>
                    <option value="fr">French</option>
                    <option value="yo">Yoruba</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e] pointer-events-none" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#5f5e5e]">Timezone</label>
                <div className="relative">
                  <select
                    value={systemPrefs.timezone}
                    onChange={(e) => setSystemPrefs((prev) => ({ ...prev, timezone: e.target.value }))}
                    className="w-full p-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none bg-white appearance-none pr-10"
                  >
                    <option value="Africa/Lagos">(GMT+01:00) West Central Africa</option>
                    <option value="GMT">(GMT+00:00) Greenwich Mean Time</option>
                    <option value="America/New_York">(GMT-05:00) Eastern Time</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e] pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
