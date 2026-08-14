'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import {
  User, Lock, Bell, Settings as SettingsIcon, Camera, Eye, EyeOff,
  Save, Shield, Laptop, Moon, Sun, ChevronDown,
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
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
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
    theme: 'light' as 'light' | 'dark',
  });

  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  // Fetch profile
  const { data: profileData, isLoading: profileLoading } = useQuery({
    queryKey: ['admin-profile'],
    queryFn: async () => {
      const res = await apiClient.get('/users/profile');
      return res.data;
    },
  });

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
        setProfileImageFile(null);
        queryClient.invalidateQueries({ queryKey: ['admin-profile'] });
      }
    },
  });

  const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setProfileImageFile(file);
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
  const displayEmail = profileForm.email || user?.email || '';
  const displayPhone = profileForm.phoneNumber || '';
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
                    <img src={displayImage} alt={displayName} className="w-full h-full object-cover" />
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Change Password */}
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

            {/* Authentication & Sessions */}
            <div className="bg-white p-8 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5f5e5e] mb-6">Authentication</h3>

              {/* 2FA Toggle */}
              <div className="flex items-center justify-between p-4 bg-[#f8f9ff] rounded-lg mb-6">
                <div>
                  <p className="text-sm font-semibold text-[#0b1c30]">Two-Factor Authentication</p>
                  <p className="text-[11px] text-[#5f5e5e] mt-0.5">Add an extra layer of security</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" defaultChecked />
                  <div className="w-11 h-6 bg-[#d2c4b5]/40 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#795825]"></div>
                </label>
              </div>

              {/* Active Sessions */}
              <div className="mt-auto">
                <p className="text-[11px] font-medium text-[#5f5e5e] mb-3">Active Sessions</p>
                <div className="flex items-center justify-between py-3 border-b border-[#d2c4b5]/20">
                  <div className="flex items-center gap-3">
                    <Laptop className="w-4 h-4 text-[#795825]" />
                    <span className="text-sm text-[#0b1c30]">Current Device</span>
                  </div>
                  <span className="text-[10px] text-[#795825] font-bold uppercase">Active</span>
                </div>
              </div>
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

            {/* Appearance */}
            <div className="mt-8 pt-6 border-t border-[#d2c4b5]/20">
              <h4 className="text-sm font-semibold text-[#0b1c30] mb-4">Appearance</h4>
              <div className="flex gap-4">
                <button
                  onClick={() => setSystemPrefs((prev) => ({ ...prev, theme: 'light' }))}
                  className={cn(
                    'flex items-center gap-3 p-4 rounded-lg border-2 transition-all',
                    systemPrefs.theme === 'light'
                      ? 'border-[#795825] bg-[#f8f9ff]'
                      : 'border-[#d2c4b5]/30 hover:border-[#795825]/50'
                  )}
                >
                  <Sun className={cn('w-5 h-5', systemPrefs.theme === 'light' ? 'text-[#795825]' : 'text-[#5f5e5e]')} />
                  <span className={cn('text-sm font-medium', systemPrefs.theme === 'light' ? 'text-[#0b1c30]' : 'text-[#5f5e5e]')}>
                    Light Mode
                  </span>
                </button>
                <button
                  onClick={() => setSystemPrefs((prev) => ({ ...prev, theme: 'dark' }))}
                  className={cn(
                    'flex items-center gap-3 p-4 rounded-lg border-2 transition-all',
                    systemPrefs.theme === 'dark'
                      ? 'border-[#795825] bg-[#f8f9ff]'
                      : 'border-[#d2c4b5]/30 hover:border-[#795825]/50'
                  )}
                >
                  <Moon className={cn('w-5 h-5', systemPrefs.theme === 'dark' ? 'text-[#795825]' : 'text-[#5f5e5e]')} />
                  <span className={cn('text-sm font-medium', systemPrefs.theme === 'dark' ? 'text-[#0b1c30]' : 'text-[#5f5e5e]')}>
                    Dark Mode
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
