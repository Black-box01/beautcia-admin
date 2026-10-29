'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { AlertDialog } from '@/components/ui/confirm-dialog';
import {
  Bell, Send, Users, UserCheck, AlertCircle, CheckCircle, Loader2, Mail, UserX, Search,
  History, Clock, ChevronLeft, ChevronRight, CalendarClock, Pause, Play, Ban, Zap,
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

interface ScheduleFormData {
  channels: 'push' | 'email' | 'both';
  title: string;
  body: string;
  targetType: 'all' | 'role' | 'specific' | 'unverified';
  targetRole?: string;
  recurrence: 'once' | 'daily' | 'weekly' | 'monthly';
  nextRunAt: string;
}

interface ScheduledNotification {
  id: string;
  title: string;
  body: string;
  channels: 'push' | 'email' | 'both';
  targetType: 'all' | 'role' | 'specific' | 'unverified';
  targetRole?: string | null;
  targetUsers?: string[] | null;
  recurrence: 'once' | 'daily' | 'weekly' | 'monthly';
  nextRunAt: string;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  lastRunAt?: string | null;
  lastRunStatus?: string | null;
  runCount: number;
  createdByName?: string | null;
  createdAt: string;
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'push' | 'email' | 'history' | 'schedule'>('push');
  const [isSendingPush, setIsSendingPush] = useState(false);
  const [pushResult, setPushResult] = useState<any>(null);
  const [selectedPushUsers, setSelectedPushUsers] = useState<string[]>([]);
  const [pushUserSearch, setPushUserSearch] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<any>(null);
  const [selectedEmailUsers, setSelectedEmailUsers] = useState<string[]>([]);
  const [emailUserSearch, setEmailUserSearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [historySearch, setHistorySearch] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState('all');
  const [isCreatingSchedule, setIsCreatingSchedule] = useState(false);
  const [scheduleResult, setScheduleResult] = useState<any>(null);
  const [selectedScheduleUsers, setSelectedScheduleUsers] = useState<string[]>([]);
  const [scheduleUserSearch, setScheduleUserSearch] = useState('');
  const [scheduleActionBusy, setScheduleActionBusy] = useState<string | null>(null);

  const pushForm = useForm<PushFormData>({ mode: 'onChange', defaultValues: { targetType: 'all' } });
  const emailForm = useForm<EmailFormData>({ mode: 'onChange', defaultValues: { targetType: 'all' } });
  const scheduleForm = useForm<ScheduleFormData>({
    mode: 'onChange',
    defaultValues: { channels: 'push', targetType: 'all', recurrence: 'once' },
  });

  const pushTargetType = pushForm.watch('targetType');
  const emailTargetType = emailForm.watch('targetType');
  const scheduleTargetType = scheduleForm.watch('targetType');

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data || [];
    },
  });

  // Notification history query
  const { data: historyData, isLoading: historyLoading, refetch: refetchHistory } = useQuery({
    queryKey: ['notification-history', historyPage, historyTypeFilter, historySearch],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(historyPage), limit: '10' });
      if (historyTypeFilter !== 'all') params.set('type', historyTypeFilter);
      if (historySearch) params.set('search', historySearch);
      const response = await apiClient.get(`/notifications/history?${params.toString()}`);
      return response.data;
    },
    enabled: activeTab === 'history',
  });

  // Notification stats query
  const { data: notifStats } = useQuery({
    queryKey: ['notification-stats'],
    queryFn: async () => {
      const response = await apiClient.get('/notifications/stats');
      return response.data;
    },
    enabled: activeTab === 'history',
  });

  // Scheduled notifications query
  const { data: schedulesData, isLoading: schedulesLoading } = useQuery({
    queryKey: ['scheduled-notifications'],
    queryFn: async () => {
      const response = await apiClient.get('/notifications/admin/schedules');
      return response.data;
    },
    enabled: activeTab === 'schedule',
  });
  const schedules: ScheduledNotification[] = schedulesData?.schedules || [];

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

  const onScheduleSubmit = scheduleForm.handleSubmit(async (data) => {
    setIsCreatingSchedule(true);
    setScheduleResult(null);
    try {
      const payload: any = {
        channels: data.channels,
        title: data.title,
        body: data.body,
        targetType: data.targetType,
        recurrence: data.recurrence,
        // datetime-local is browser wall-clock; Date parses locally, toISOString sends the UTC instant
        nextRunAt: new Date(data.nextRunAt).toISOString(),
      };
      if (data.targetType === 'role') payload.targetRole = data.targetRole;
      else if (data.targetType === 'specific') payload.targetUsers = selectedScheduleUsers;

      const response = await apiClient.post('/notifications/admin/schedules', payload);
      setScheduleResult(response.data);
      if (response.data.success) {
        scheduleForm.reset({ channels: 'push', targetType: 'all', recurrence: 'once' });
        setSelectedScheduleUsers([]);
        queryClient.invalidateQueries({ queryKey: ['scheduled-notifications'] });
      }
    } catch (error: any) {
      setScheduleResult({ success: false, message: error.response?.data?.message || 'Failed to create schedule' });
    } finally {
      setIsCreatingSchedule(false);
    }
  });

  const handleScheduleAction = async (
    id: string,
    action: 'pause' | 'resume' | 'cancel' | 'run-now',
  ) => {
    setScheduleActionBusy(`${id}:${action}`);
    setScheduleResult(null);
    try {
      const response = action === 'run-now'
        ? await apiClient.post(`/notifications/admin/schedules/${id}/run-now`)
        : action === 'cancel'
          ? await apiClient.delete(`/notifications/admin/schedules/${id}`)
          : await apiClient.patch(`/notifications/admin/schedules/${id}`, { action });
      setScheduleResult(response.data);
      if (response.data.success) {
        queryClient.invalidateQueries({ queryKey: ['scheduled-notifications'] });
      }
    } catch (error: any) {
      setScheduleResult({ success: false, message: error.response?.data?.message || `Failed to ${action} schedule` });
    } finally {
      setScheduleActionBusy(null);
    }
  };

  const pushErrors = pushForm.formState.errors;
  const emailErrors = emailForm.formState.errors;
  const scheduleErrors = scheduleForm.formState.errors;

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
    const isSuccess = result.success;
    const title = isSuccess
      ? `${type === 'push' ? 'Notification' : 'Email'} Sent Successfully`
      : 'Failed to Send';
    const message = result.message + (isSuccess && result.results
      ? ` (Targeted: ${result.totalTargeted}, Successful: ${result.successCount}, Failed: ${result.errorCount})`
      : '');
    return (
      <AlertDialog
        isOpen={!!result}
        onClose={() => type === 'push' ? setPushResult(null) : setEmailResult(null)}
        title={title}
        message={message}
        variant={isSuccess ? 'success' : 'error'}
      />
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

  const kpis = activeTab === 'push' ? pushKpis : activeTab === 'email' ? emailKpis : [];

  // Earliest selectable datetime-local value (now, in browser wall-clock)
  const minDateTimeLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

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
        <button
          onClick={() => setActiveTab('history')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-2',
            activeTab === 'history'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'
          )}
        >
          <History className="w-4 h-4" />
          History
        </button>
        <button
          onClick={() => setActiveTab('schedule')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-2',
            activeTab === 'schedule'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'
          )}
        >
          <CalendarClock className="w-4 h-4" />
          Schedule
        </button>
      </div>

      {/* KPI Cards — only show for push/email tabs */}
      {activeTab !== 'history' && activeTab !== 'schedule' && (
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
      )}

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

      {/* History Tab */}
      {activeTab === 'history' && (
        <>
          {/* History KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: 'Total Sent', value: notifStats?.totalAll || 0, icon: Send, color: '#795825', bg: '#B28B53' },
              { title: 'Push Sent', value: notifStats?.totalPush || 0, icon: Bell, color: '#2563eb', bg: '#eff6ff' },
              { title: 'Emails Sent', value: notifStats?.totalEmail || 0, icon: Mail, color: '#16a34a', bg: '#dcfce7' },
              { title: 'Successful', value: (parseInt(notifStats?.pushSuccess || '0') + parseInt(notifStats?.emailSuccess || '0')), icon: CheckCircle, color: '#16a34a', bg: '#dcfce7' },
            ].map((kpi) => (
              <div key={kpi.title} className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-4 h-32 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#807568] uppercase tracking-wider">{kpi.title}</span>
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: kpi.bg }}>
                    <kpi.icon className="w-5 h-5" style={{ color: kpi.color }} />
                  </div>
                </div>
                <div className="text-2xl font-bold text-[#0b1c30]">{kpi.value.toLocaleString()}</div>
              </div>
            ))}
          </div>

          {/* History Table */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#d2c4b5]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#0b1c30]">Notification Log</h2>
                <p className="text-sm text-[#5f5e5e] mt-1">All notifications sent to users</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#807568]" />
                  <input
                    type="text"
                    placeholder="Search recipient or title..."
                    value={historySearch}
                    onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }}
                    className="pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] w-64"
                  />
                </div>
                <select
                  value={historyTypeFilter}
                  onChange={(e) => { setHistoryTypeFilter(e.target.value); setHistoryPage(1); }}
                  className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53]"
                >
                  <option value="all">All Types</option>
                  <option value="push">Push</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              {historyLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-[#B28B53]" />
                  <span className="ml-2 text-sm text-[#807568]">Loading history...</span>
                </div>
              ) : !historyData?.logs?.length ? (
                <div className="text-center py-16">
                  <Clock className="w-10 h-10 text-[#d2c4b5] mx-auto mb-3" />
                  <p className="text-sm text-[#807568]">No notifications sent yet</p>
                  <p className="text-xs text-[#807568] mt-1">Notification history will appear here once you send push or email notifications.</p>
                </div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#d2c4b5]/10">
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Date</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Type</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Recipient</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Title / Subject</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Sent By</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2c4b5]/10">
                    {historyData.logs.map((log: any) => (
                      <tr key={log.id} className="hover:bg-[#B28B53]/5 transition-colors">
                        <td className="px-6 py-3">
                          <div className="text-xs font-medium text-[#0b1c30]">
                            {new Date(log.createdAt).toLocaleDateString()}
                          </div>
                          <div className="text-[10px] text-[#807568]">
                            {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </td>
                        <td className="px-6 py-3">
                          <span className={cn(
                            'inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-1 rounded-full',
                            log.type === 'push' ? 'bg-blue-50 text-blue-700' : 'bg-green-50 text-green-700'
                          )}>
                            {log.type === 'push' ? <Bell className="w-3 h-3" /> : <Mail className="w-3 h-3" />}
                            {log.type}
                          </span>
                        </td>
                        <td className="px-6 py-3">
                          <div className="text-xs font-medium text-[#0b1c30]">{log.recipientName || 'Unknown'}</div>
                          <div className="text-[10px] text-[#807568]">{log.recipientEmail || ''}</div>
                        </td>
                        <td className="px-6 py-3">
                          <div className="text-xs text-[#0b1c30] max-w-xs truncate" title={log.title || ''}>
                            {log.title || 'No title'}
                          </div>
                        </td>
                        <td className="px-6 py-3">
                          <div className="text-xs font-medium text-[#0b1c30]">{log.sentByName || 'Admin'}</div>
                          <div className="text-[10px] text-[#807568]">{log.sentByEmail || ''}</div>
                        </td>
                        <td className="px-6 py-3">
                          <span className={cn(
                            'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full',
                            log.status === 'success'
                              ? 'bg-green-50 text-green-700'
                              : 'bg-red-50 text-red-700'
                          )}>
                            {log.status === 'success' ? <CheckCircle className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {historyData?.total > 10 && (
              <div className="flex items-center justify-between px-6 py-3 border-t border-[#d2c4b5]/10">
                <span className="text-xs text-[#807568]">
                  Showing {((historyPage - 1) * 10) + 1}–{Math.min(historyPage * 10, historyData.total)} of {historyData.total}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                    disabled={historyPage === 1}
                    className="p-1.5 rounded-lg border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#B28B53]/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold text-[#0b1c30] px-2">
                    Page {historyPage} of {Math.ceil(historyData.total / 10)}
                  </span>
                  <button
                    onClick={() => setHistoryPage(p => p + 1)}
                    disabled={historyPage >= Math.ceil(historyData.total / 10)}
                    className="p-1.5 rounded-lg border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#B28B53]/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Schedule Tab */}
      {activeTab === 'schedule' && (
        <>
          {/* Create Schedule Form */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#d2c4b5]/10">
              <h2 className="text-lg font-bold text-[#0b1c30]">Create Scheduled Notification</h2>
              <p className="text-sm text-[#5f5e5e] mt-1">
                Automatically send push and/or email notifications at a chosen time — once or recurring.
                Delivery fires within the scheduled cron window (up to ~15 minutes after the chosen time).
              </p>
            </div>

            <form onSubmit={onScheduleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Delivery Channel *</label>
                <Select
                  {...scheduleForm.register('channels', { required: 'Channel is required' })}
                  error={scheduleErrors.channels?.message}
                  options={[
                    { value: 'push', label: 'Push only' },
                    { value: 'email', label: 'Email only' },
                    { value: 'both', label: 'Push + Email' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Title / Subject *</label>
                <Input
                  {...scheduleForm.register('title', {
                    required: 'Title is required',
                    maxLength: { value: 100, message: 'Title must be less than 100 characters' },
                  })}
                  placeholder="Used as the push title and email subject"
                  error={scheduleErrors.title?.message}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Message *</label>
                <Textarea
                  {...scheduleForm.register('body', {
                    required: 'Message is required',
                    maxLength: { value: 500, message: 'Message must be less than 500 characters' },
                  })}
                  placeholder="Notification message (email body for email delivery)"
                  rows={4}
                  error={scheduleErrors.body?.message}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Target Audience *</label>
                <Select
                  {...scheduleForm.register('targetType', { required: 'Target audience is required' })}
                  error={scheduleErrors.targetType?.message}
                  options={[
                    { value: 'all', label: 'All Users' },
                    { value: 'role', label: 'By Role' },
                    { value: 'specific', label: 'Specific Users' },
                    { value: 'unverified', label: 'Unverified Users' },
                  ]}
                />
              </div>

              {scheduleTargetType === 'role' && (
                <div>
                  <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Select Role</label>
                  <Select
                    {...scheduleForm.register('targetRole', {
                      required: scheduleTargetType === 'role' ? 'Role is required' : false,
                    })}
                    error={scheduleErrors.targetRole?.message}
                    options={[
                      { value: 'client', label: 'Clients only' },
                      { value: 'business', label: 'Vendors only' },
                    ]}
                  />
                </div>
              )}

              {scheduleTargetType === 'specific' && renderUserSelection(
                selectedScheduleUsers, setSelectedScheduleUsers, users, usersLoading,
                'No users available', scheduleUserSearch, setScheduleUserSearch
              )}

              {scheduleTargetType === 'unverified' && (
                <div className="flex items-start gap-2 p-3 bg-[#fffbeb] border border-[#f59e0b]/20 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-[#f59e0b] mt-0.5 shrink-0" />
                  <p className="text-xs text-[#5f5e5e]">
                    Recipients are resolved when the notification fires — users who verify before then will not receive it.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0b1c30] mb-2">First Run Time *</label>
                  <Input
                    type="datetime-local"
                    min={minDateTimeLocal}
                    {...scheduleForm.register('nextRunAt', {
                      required: 'First run time is required',
                      validate: (value) =>
                        new Date(value).getTime() > Date.now() || 'First run time must be in the future',
                    })}
                    error={scheduleErrors.nextRunAt?.message}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0b1c30] mb-2">Recurrence *</label>
                  <Select
                    {...scheduleForm.register('recurrence', { required: 'Recurrence is required' })}
                    error={scheduleErrors.recurrence?.message}
                    options={[
                      { value: 'once', label: 'Once (one-time)' },
                      { value: 'daily', label: 'Daily (same time)' },
                      { value: 'weekly', label: 'Weekly (same day & time)' },
                      { value: 'monthly', label: 'Monthly (same day & time)' },
                    ]}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#d2c4b5]/10">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    scheduleForm.reset({ channels: 'push', targetType: 'all', recurrence: 'once' });
                    setSelectedScheduleUsers([]);
                    setScheduleResult(null);
                  }}
                  disabled={isCreatingSchedule}
                >
                  Clear Form
                </Button>
                <Button
                  type="submit"
                  disabled={isCreatingSchedule || (scheduleTargetType === 'specific' && selectedScheduleUsers.length === 0)}
                >
                  {isCreatingSchedule ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</>
                  ) : (
                    <><CalendarClock className="w-4 h-4 mr-2" /> Create Schedule
                  </>)}
                </Button>
              </div>
            </form>
          </div>

          {/* Schedules List */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#d2c4b5]/10">
              <h2 className="text-lg font-bold text-[#0b1c30]">Scheduled Notifications</h2>
              <p className="text-sm text-[#5f5e5e] mt-1">Active, paused and past schedules — delivered runs appear in History</p>
            </div>

            <div className="overflow-x-auto">
              {schedulesLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-[#B28B53]" />
                  <span className="ml-2 text-sm text-[#807568]">Loading schedules...</span>
                </div>
              ) : schedules.length === 0 ? (
                <div className="text-center py-16">
                  <CalendarClock className="w-10 h-10 text-[#d2c4b5] mx-auto mb-3" />
                  <p className="text-sm text-[#807568]">No scheduled notifications yet</p>
                  <p className="text-xs text-[#807568] mt-1">Create one above and it will fire automatically at the scheduled time.</p>
                </div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#d2c4b5]/10">
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Title</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Channels</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Audience</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Recurrence</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Next Run</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Status</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Last Result</th>
                      <th className="text-right text-[10px] font-bold text-[#807568] uppercase tracking-wider px-6 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2c4b5]/10">
                    {schedules.map((s) => {
                      const audience = s.targetType === 'all' ? 'All Users'
                        : s.targetType === 'role' ? (s.targetRole === 'business' ? 'Vendors' : 'Clients')
                        : s.targetType === 'specific' ? `${s.targetUsers?.length || 0} user(s)`
                        : 'Unverified Users';
                      const editable = s.status === 'active' || s.status === 'paused';
                      return (
                        <tr key={s.id} className="hover:bg-[#B28B53]/5 transition-colors">
                          <td className="px-6 py-3">
                            <div className="text-xs font-medium text-[#0b1c30] max-w-xs truncate" title={s.title}>{s.title}</div>
                            <div className="text-[10px] text-[#807568]">by {s.createdByName || 'Admin'}</div>
                          </td>
                          <td className="px-6 py-3">
                            <span className={cn(
                              'inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-1 rounded-full',
                              s.channels === 'both' ? 'bg-purple-50 text-purple-700'
                                : s.channels === 'email' ? 'bg-green-50 text-green-700'
                                : 'bg-blue-50 text-blue-700'
                            )}>
                              {s.channels === 'email' ? <Mail className="w-3 h-3" /> : <Bell className="w-3 h-3" />}
                              {s.channels === 'both' ? 'Push + Email' : s.channels}
                            </span>
                          </td>
                          <td className="px-6 py-3 text-xs text-[#0b1c30]">{audience}</td>
                          <td className="px-6 py-3 text-xs text-[#0b1c30] capitalize">{s.recurrence}</td>
                          <td className="px-6 py-3">
                            {s.status === 'active' || s.status === 'paused' ? (
                              <>
                                <div className="text-xs font-medium text-[#0b1c30]">
                                  {new Date(s.nextRunAt).toLocaleDateString()}
                                </div>
                                <div className="text-[10px] text-[#807568]">
                                  {new Date(s.nextRunAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </>
                            ) : (
                              <span className="text-xs text-[#807568]">—</span>
                            )}
                          </td>
                          <td className="px-6 py-3">
                            <span className={cn(
                              'inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-1 rounded-full',
                              s.status === 'active' ? 'bg-[#B28B53]/10 text-[#795825]'
                                : s.status === 'paused' ? 'bg-amber-50 text-amber-700'
                                : s.status === 'completed' ? 'bg-blue-50 text-blue-700'
                                : 'bg-red-50 text-red-700'
                            )}>
                              {s.status}
                            </span>
                          </td>
                          <td className="px-6 py-3">
                            <div className="text-[10px] text-[#807568] max-w-[180px] truncate" title={s.lastRunStatus || ''}>
                              {s.lastRunStatus || 'Not run yet'}
                            </div>
                            {s.runCount > 0 && (
                              <div className="text-[10px] text-[#807568]">Runs: {s.runCount}</div>
                            )}
                          </td>
                          <td className="px-6 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {editable && (
                                <>
                                  <button
                                    onClick={() => handleScheduleAction(s.id, s.status === 'active' ? 'pause' : 'resume')}
                                    disabled={scheduleActionBusy === `${s.id}:${s.status === 'active' ? 'pause' : 'resume'}`}
                                    title={s.status === 'active' ? 'Pause' : 'Resume'}
                                    className="p-1.5 rounded-lg border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#B28B53]/5 disabled:opacity-40 transition-colors"
                                  >
                                    {scheduleActionBusy === `${s.id}:${s.status === 'active' ? 'pause' : 'resume'}` ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : s.status === 'active' ? (
                                      <Pause className="w-3.5 h-3.5" />
                                    ) : (
                                      <Play className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    onClick={() => handleScheduleAction(s.id, 'run-now')}
                                    disabled={scheduleActionBusy === `${s.id}:run-now`}
                                    title="Send on next cron tick"
                                    className="p-1.5 rounded-lg border border-[#d2c4b5]/30 text-[#795825] hover:bg-[#B28B53]/5 disabled:opacity-40 transition-colors"
                                  >
                                    {scheduleActionBusy === `${s.id}:run-now` ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Zap className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    onClick={() => handleScheduleAction(s.id, 'cancel')}
                                    disabled={scheduleActionBusy === `${s.id}:cancel`}
                                    title="Cancel schedule"
                                    className="p-1.5 rounded-lg border border-[#d2c4b5]/30 text-red-600 hover:bg-red-50 disabled:opacity-40 transition-colors"
                                  >
                                    {scheduleActionBusy === `${s.id}:cancel` ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Ban className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Schedule result alert */}
          <AlertDialog
            isOpen={!!scheduleResult}
            onClose={() => setScheduleResult(null)}
            title={scheduleResult?.success ? 'Success' : 'Failed'}
            message={scheduleResult?.message || ''}
            variant={scheduleResult?.success ? 'success' : 'error'}
          />
        </>
      )}
    </div>
  );
}
