'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';
import {
  Bell, Send, Users, UserCheck, AlertCircle, CheckCircle, Loader2, Mail, UserX, Search,
} from 'lucide-react';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  pushToken?: string;
  isEmailVerified?: boolean;
}

interface PushFormData {
  title: string;
  body: string;
  targetType: 'all' | 'role' | 'specific' | 'unverified';
  targetRole?: string;
  selectedUsers?: string[];
}

interface EmailFormData {
  subject: string;
  body: string;
  targetType: 'all' | 'role' | 'specific' | 'unverified';
  targetRole?: string;
  selectedUsers?: string[];
}

export default function NotificationsPage() {
  const [activeTab, setActiveTab] = useState<'push' | 'email'>('push');
  const [isSendingPush, setIsSendingPush] = useState(false);
  const [pushResult, setPushResult] = useState<any>(null);
  const [selectedPushUsers, setSelectedPushUsers] = useState<string[]>([]);
  const [pushUserSearch, setPushUserSearch] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<any>(null);
  const [selectedEmailUsers, setSelectedEmailUsers] = useState<string[]>([]);
  const [emailUserSearch, setEmailUserSearch] = useState('');

  const pushForm = useForm<PushFormData>({ mode: 'onChange', defaultValues: { targetType: 'all' } });
  const emailForm = useForm<EmailFormData>({ mode: 'onChange', defaultValues: { targetType: 'all' } });

  const pushTargetType = pushForm.watch('targetType');
  const emailTargetType = emailForm.watch('targetType');

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data || [];
    },
  });

  const usersWithPushTokens = users.filter((u: User) => u.pushToken);
  const clientsWithTokens = usersWithPushTokens.filter((u: User) => u.role === 'client');
  const businessesWithTokens = usersWithPushTokens.filter((u: User) => u.role === 'business');
  const unverifiedUsers = users.filter((u: User) => !u.isEmailVerified);
  const verifiedUsers = users.filter((u: User) => u.isEmailVerified);
  const emailClients = verifiedUsers.filter((u: User) => u.role === 'client');
  const emailBusinesses = verifiedUsers.filter((u: User) => u.role === 'business');

  const onPushSubmit = pushForm.handleSubmit(async (data) => {
    setIsSendingPush(true);
    setPushResult(null);
    try {
      const payload: any = { title: data.title, body: data.body };
      if (data.targetType === 'all') payload.sendToAll = true;
      else if (data.targetType === 'role') payload.targetRole = data.targetRole;
      else if (data.targetType === 'specific') payload.targetUsers = selectedPushUsers;
      else if (data.targetType === 'unverified') payload.targetUsers = unverifiedUsers.map((u: User) => u.id);

      const response = await apiClient.post('/notifications/admin/send-push', payload);
      setPushResult(response.data);
      if (response.data.success) {
        pushForm.reset();
        setSelectedPushUsers([]);
      }
    } catch (error: any) {
      setPushResult({ success: false, message: error.response?.data?.message || 'Failed to send notifications' });
    } finally {
      setIsSendingPush(false);
    }
  });

  const onEmailSubmit = emailForm.handleSubmit(async (data) => {
    setIsSendingEmail(true);
    setEmailResult(null);
    try {
      const payload: any = { subject: data.subject, body: data.body };
      if (data.targetType === 'all') payload.sendToAll = true;
      else if (data.targetType === 'role') payload.targetRole = data.targetRole;
      else if (data.targetType === 'specific') payload.targetUsers = selectedEmailUsers;
      else if (data.targetType === 'unverified') payload.targetUsers = unverifiedUsers.map((u: User) => u.id);

      const response = await apiClient.post('/notifications/admin/send-email', payload);
      setEmailResult(response.data);
      if (response.data.success) {
        emailForm.reset();
        setSelectedEmailUsers([]);
      }
    } catch (error: any) {
      setEmailResult({ success: false, message: error.response?.data?.message || 'Failed to send emails' });
    } finally {
      setIsSendingEmail(false);
    }
  });

  const pushErrors = pushForm.formState.errors;
  const emailErrors = emailForm.formState.errors;

  const renderUserSelection = (
    selectedUsers: string[],
    setSelectedUsers: React.Dispatch<React.SetStateAction<string[]>>,
    userList: User[],
    loading: boolean,
    emptyMessage: string,
    searchQuery: string,
    onSearchChange: (value: string) => void
  ) => {
    const filteredUsers = searchQuery
      ? userList.filter((u: User) =>
          u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.role.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : userList;

    const roleColors: Record<string, string> = {
      client: 'bg-blue-50 text-blue-700',
      business: 'bg-purple-50 text-purple-700',
    };

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-[#0b1c30]">
            Select Users ({selectedUsers.length} selected)
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSelectedUsers(userList.map((u: User) => u.id))}
              className="px-3 py-1 text-xs font-medium text-[#795825] border border-[#B28B53]/30 rounded-lg hover:bg-[#B28B53]/5 transition-colors"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => setSelectedUsers([])}
              className="px-3 py-1 text-xs font-medium text-[#5f5e5e] border border-[#d2c4b5]/30 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#807568]" />
          <input
            type="text"
            placeholder="Search by name, email, or role..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53]"
          />
        </div>

        <div className="border border-[#d2c4b5]/20 rounded-xl max-h-64 overflow-y-auto">
          {loading ? (
            <div className="p-6 text-center text-[#807568]">Loading users...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-6 text-center text-[#807568]">
              {searchQuery ? 'No users match your search' : emptyMessage}
            </div>
          ) : (
            <div className="divide-y divide-[#d2c4b5]/10">
              {filteredUsers.map((user: User) => (
                <label
                  key={user.id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-[#B28B53]/5 cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={selectedUsers.includes(user.id)}
                    onChange={() =>
                      setSelectedUsers((prev) =>
                        prev.includes(user.id) ? prev.filter((uid) => uid !== user.id) : [...prev, user.id]
                      )
                    }
                    className="w-4 h-4 text-[#795825] border-gray-300 rounded focus:ring-[#B28B53]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0b1c30]">{user.name}</p>
                    <p className="text-xs text-[#807568]">{user.email}</p>
                  </div>
                  <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-semibold', roleColors[user.role] || 'bg-gray-100 text-gray-600')}>
                    {user.role}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderResult = (result: any, type: 'push' | 'email') => {
    if (!result) return null;
    return (
      <div className={cn(
        'rounded-xl border p-6',
        result.success ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
      )}>
        <div className="flex items-start gap-3">
          {result.success ? (
            <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <h3 className={cn('text-base font-bold', result.success ? 'text-green-900' : 'text-red-900')}>
              {result.success ? `${type === 'push' ? 'Notification' : 'Email'} Sent Successfully` : 'Failed to Send'}
            </h3>
            <p className={cn('text-sm mt-1', result.success ? 'text-green-700' : 'text-red-700')}>
              {result.message}
            </p>
            {result.success && result.results && (
              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="bg-white rounded-lg p-3 border border-green-100">
                  <p className="text-xs text-[#807568]">Total Targeted</p>
                  <p className="text-lg font-bold text-[#0b1c30]">{result.totalTargeted}</p>
                </div>
                <div className="bg-white rounded-lg p-3 border border-green-100">
                  <p className="text-xs text-[#807568]">Successful</p>
                  <p className="text-lg font-bold text-green-600">{result.successCount}</p>
                </div>
                <div className="bg-white rounded-lg p-3 border border-green-100">
                  <p className="text-xs text-[#807568]">Failed</p>
                  <p className="text-lg font-bold text-red-600">{result.errorCount}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const pushKpis = [
    { title: 'Push Tokens', value: usersWithPushTokens.length, icon: Users, color: '#795825', bg: '#B28B53' },
    { title: 'Clients', value: clientsWithTokens.length, icon: UserCheck, color: '#16a34a', bg: '#dcfce7' },
    { title: 'Businesses', value: businessesWithTokens.length, icon: Bell, color: '#2563eb', bg: '#eff6ff' },
    { title: 'Unverified', value: unverifiedUsers.length, icon: UserX, color: '#f59e0b', bg: '#fffbeb' },
  ];

  const emailKpis = [
    { title: 'Verified Users', value: verifiedUsers.length, icon: Mail, color: '#795825', bg: '#B28B53' },
    { title: 'Clients', value: emailClients.length, icon: UserCheck, color: '#16a34a', bg: '#dcfce7' },
    { title: 'Businesses', value: emailBusinesses.length, icon: Users, color: '#2563eb', bg: '#eff6ff' },
    { title: 'Unverified', value: unverifiedUsers.length, icon: UserX, color: '#f59e0b', bg: '#fffbeb' },
  ];

  const kpis = activeTab === 'push' ? pushKpis : emailKpis;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#0b1c30]">Notifications</h1>
        <p className="text-sm text-[#5f5e5e] mt-1">Send push notifications and emails to users</p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#d2c4b5]/20">
        <button
          onClick={() => setActiveTab('push')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-2',
            activeTab === 'push'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'
          )}
        >
          <Bell className="w-4 h-4" />
          Push Notifications
        </button>
        <button
          onClick={() => setActiveTab('email')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-2',
            activeTab === 'email'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'
          )}
        >
          <Mail className="w-4 h-4" />
          Email Notifications
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.title} className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-4 h-32 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#807568] uppercase tracking-wider">{kpi.title}</span>
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: kpi.bg }}>
                <kpi.icon className="w-5 h-5" style={{ color: kpi.color }} />
              </div>
            </div>
            <div className="text-2xl font-bold text-[#0b1c30]">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Push Notification Form */}
      {activeTab === 'push' && (
        <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#d2c4b5]/10">
            <h2 className="text-lg font-bold text-[#0b1c30]">Send Push Notification</h2>
            <p className="text-sm text-[#5f5e5e] mt-1">Compose and send push notifications to app users</p>
          </div>

          <form onSubmit={onPushSubmit} className="p-6 space-y-5">
            <div>
              <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Notification Title *</label>
              <Input
                {...pushForm.register('title', {
                  required: 'Title is required',
                  maxLength: { value: 100, message: 'Title must be less than 100 characters' },
                })}
                placeholder="Enter notification title"
                error={pushErrors.title?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Notification Message *</label>
              <Textarea
                {...pushForm.register('body', {
                  required: 'Message is required',
                  maxLength: { value: 500, message: 'Message must be less than 500 characters' },
                })}
                placeholder="Enter notification message"
                rows={4}
                error={pushErrors.body?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Target Audience *</label>
              <Select
                {...pushForm.register('targetType', { required: 'Target audience is required' })}
                error={pushErrors.targetType?.message}
                options={[
                  { value: 'all', label: `All Users (${usersWithPushTokens.length})` },
                  { value: 'role', label: 'By Role' },
                  { value: 'specific', label: 'Specific Users' },
                  { value: 'unverified', label: `Unverified Users (${unverifiedUsers.length})` },
                ]}
              />
            </div>

            {pushTargetType === 'role' && (
              <div>
                <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Select Role</label>
                <Select
                  {...pushForm.register('targetRole', {
                    required: pushTargetType === 'role' ? 'Role is required' : false,
                  })}
                  error={pushErrors.targetRole?.message}
                  options={[
                    { value: 'client', label: `Clients (${clientsWithTokens.length})` },
                    { value: 'business', label: `Businesses (${businessesWithTokens.length})` },
                  ]}
                />
              </div>
            )}

            {pushTargetType === 'specific' && renderUserSelection(
              selectedPushUsers, setSelectedPushUsers, usersWithPushTokens, usersLoading,
              'No users with push tokens', pushUserSearch, setPushUserSearch
            )}

            {pushTargetType === 'unverified' && renderUserSelection(
              selectedPushUsers, setSelectedPushUsers, unverifiedUsers, usersLoading,
              'No unverified users', pushUserSearch, setPushUserSearch
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-[#d2c4b5]/10">
              <Button
                type="button"
                variant="secondary"
                onClick={() => { pushForm.reset(); setSelectedPushUsers([]); setPushResult(null); }}
                disabled={isSendingPush}
              >
                Clear Form
              </Button>
              <Button
                type="submit"
                disabled={isSendingPush || (pushTargetType === 'specific' && selectedPushUsers.length === 0)}
              >
                {isSendingPush ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...</>
                ) : (
                  <><Send className="w-4 h-4 mr-2" /> Send Push Notification</>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Email Form */}
      {activeTab === 'email' && (
        <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#d2c4b5]/10">
            <h2 className="text-lg font-bold text-[#0b1c30]">Send Email</h2>
            <p className="text-sm text-[#5f5e5e] mt-1">Compose and send emails to users</p>
          </div>

          <form onSubmit={onEmailSubmit} className="p-6 space-y-5">
            <div>
              <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Email Subject *</label>
              <Input
                {...emailForm.register('subject', {
                  required: 'Subject is required',
                  maxLength: { value: 200, message: 'Subject must be less than 200 characters' },
                })}
                placeholder="Enter email subject"
                error={emailErrors.subject?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Email Body *</label>
              <Textarea
                {...emailForm.register('body', { required: 'Email body is required' })}
                placeholder="Enter email body (HTML or plain text)"
                rows={8}
                error={emailErrors.body?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Target Audience *</label>
              <Select
                {...emailForm.register('targetType', { required: 'Target audience is required' })}
                error={emailErrors.targetType?.message}
                options={[
                  { value: 'all', label: `All Users (${users.length})` },
                  { value: 'role', label: 'By Role' },
                  { value: 'specific', label: 'Specific Users' },
                  { value: 'unverified', label: `Unverified Users (${unverifiedUsers.length})` },
                ]}
              />
            </div>

            {emailTargetType === 'role' && (
              <div>
                <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Select Role</label>
                <Select
                  {...emailForm.register('targetRole', {
                    required: emailTargetType === 'role' ? 'Role is required' : false,
                  })}
                  error={emailErrors.targetRole?.message}
                  options={[
                    { value: 'client', label: `Clients (${users.filter((u: User) => u.role === 'client').length})` },
                    { value: 'business', label: `Businesses (${users.filter((u: User) => u.role === 'business').length})` },
                  ]}
                />
              </div>
            )}

            {emailTargetType === 'specific' && renderUserSelection(
              selectedEmailUsers, setSelectedEmailUsers, users, usersLoading,
              'No users available', emailUserSearch, setEmailUserSearch
            )}

            {emailTargetType === 'unverified' && renderUserSelection(
              selectedEmailUsers, setSelectedEmailUsers, unverifiedUsers, usersLoading,
              'No unverified users', emailUserSearch, setEmailUserSearch
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-[#d2c4b5]/10">
              <Button
                type="button"
                variant="secondary"
                onClick={() => { emailForm.reset(); setSelectedEmailUsers([]); setEmailResult(null); }}
                disabled={isSendingEmail}
              >
                Clear Form
              </Button>
              <Button
                type="submit"
                disabled={isSendingEmail || (emailTargetType === 'specific' && selectedEmailUsers.length === 0)}
              >
                {isSendingEmail ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...</>
                ) : (
                  <><Mail className="w-4 h-4 mr-2" /> Send Email</>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Results */}
      {activeTab === 'push' && renderResult(pushResult, 'push')}
      {activeTab === 'email' && renderResult(emailResult, 'email')}
    </div>
  );
}
