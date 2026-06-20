'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Bell, Send, Users, UserCheck, AlertCircle, CheckCircle, Loader2, Mail, UserX } from 'lucide-react';
import { useForm } from 'react-hook-form';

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
  
  // Push notification state
  const [isSendingPush, setIsSendingPush] = useState(false);
  const [pushResult, setPushResult] = useState<any>(null);
  const [selectedPushUsers, setSelectedPushUsers] = useState<string[]>([]);
  const [pushUserSearch, setPushUserSearch] = useState('');
  
  // Email state
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<any>(null);
  const [selectedEmailUsers, setSelectedEmailUsers] = useState<string[]>([]);
  const [emailUserSearch, setEmailUserSearch] = useState('');
  
  const pushForm = useForm<PushFormData>({
    mode: 'onChange',
    defaultValues: { targetType: 'all' }
  });

  const emailForm = useForm<EmailFormData>({
    mode: 'onChange',
    defaultValues: { targetType: 'all' }
  });

  const pushTargetType = pushForm.watch('targetType');
  const emailTargetType = emailForm.watch('targetType');

  // Fetch all users
  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data || [];
    },
  });

  // Filter users
  const usersWithPushTokens = users.filter((u: User) => u.pushToken);
  const clientsWithTokens = usersWithPushTokens.filter((u: User) => u.role === 'client');
  const businessesWithTokens = usersWithPushTokens.filter((u: User) => u.role === 'business');
  const unverifiedUsers = users.filter((u: User) => !u.isEmailVerified);
  
  // Email-specific stats
  const verifiedUsers = users.filter((u: User) => u.isEmailVerified);
  const emailClients = verifiedUsers.filter((u: User) => u.role === 'client');
  const emailBusinesses = verifiedUsers.filter((u: User) => u.role === 'business');

  // Push submit handler
  const onPushSubmit = pushForm.handleSubmit(async (data) => {
    setIsSendingPush(true);
    setPushResult(null);

    try {
      const payload: any = { title: data.title, body: data.body };

      if (data.targetType === 'all') {
        payload.sendToAll = true;
      } else if (data.targetType === 'role') {
        payload.targetRole = data.targetRole;
      } else if (data.targetType === 'specific') {
        payload.targetUsers = selectedPushUsers;
      } else if (data.targetType === 'unverified') {
        payload.targetUsers = unverifiedUsers.map((u: User) => u.id);
      }

      const response = await apiClient.post('/notifications/admin/send-push', payload);
      setPushResult(response.data);
      
      if (response.data.success) {
        pushForm.reset();
        setSelectedPushUsers([]);
      }
    } catch (error: any) {
      setPushResult({
        success: false,
        message: error.response?.data?.message || 'Failed to send notifications',
      });
    } finally {
      setIsSendingPush(false);
    }
  });

  // Email submit handler
  const onEmailSubmit = emailForm.handleSubmit(async (data) => {
    setIsSendingEmail(true);
    setEmailResult(null);

    try {
      const payload: any = { subject: data.subject, body: data.body };

      if (data.targetType === 'all') {
        payload.sendToAll = true;
      } else if (data.targetType === 'role') {
        payload.targetRole = data.targetRole;
      } else if (data.targetType === 'specific') {
        payload.targetUsers = selectedEmailUsers;
      } else if (data.targetType === 'unverified') {
        payload.targetUsers = unverifiedUsers.map((u: User) => u.id);
      }

      const response = await apiClient.post('/notifications/admin/send-email', payload);
      setEmailResult(response.data);
      
      if (response.data.success) {
        emailForm.reset();
        setSelectedEmailUsers([]);
      }
    } catch (error: any) {
      setEmailResult({
        success: false,
        message: error.response?.data?.message || 'Failed to send emails',
      });
    } finally {
      setIsSendingEmail(false);
    }
  });

  const pushErrors = pushForm.formState.errors;
  const emailErrors = emailForm.formState.errors;

  // Render user selection component
  const renderUserSelection = (
    userType: 'push' | 'email',
    users: User[],
    selectedUsers: string[],
    toggleSelection: (userId: string) => void,
    selectAll: () => void,
    clearSelection: () => void,
    loading: boolean,
    emptyMessage: string,
    searchQuery: string,
    onSearchChange: (value: string) => void
  ) => {
    // Filter users based on search query
    const filteredUsers = searchQuery
      ? users.filter((u: User) => 
          u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.role.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : users;

    return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="block text-sm font-medium text-gray-700">
          Select Users ({selectedUsers.length} selected)
        </label>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={selectAll}>
            Select All
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={clearSelection}>
            Clear
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="mb-3">
        <Input
          type="text"
          placeholder="Search by name, email, or role..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full"
        />
      </div>
      
      <div className="border rounded-lg max-h-64 overflow-y-auto">
        {loading ? (
          <div className="p-4 text-center text-gray-500">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            {searchQuery ? 'No users match your search' : emptyMessage}
          </div>
        ) : (
          <div className="divide-y">
            {filteredUsers.map((user: User) => (
              <label
                key={user.id}
                className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedUsers.includes(user.id)}
                  onChange={() => toggleSelection(user.id)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{user.name}</p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </div>
                <span className="text-xs px-2 py-1 bg-gray-100 rounded-full text-gray-600">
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

  // Render result component
  const renderResult = (result: any, type: 'push' | 'email') => {
    if (!result) return null;
    
    return (
      <div className={`rounded-lg shadow p-6 ${
        result.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
      }`}>
        <div className="flex items-start gap-3">
          {result.success ? (
            <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <h3 className={`text-lg font-semibold ${
              result.success ? 'text-green-900' : 'text-red-900'
            }`}>
              {result.success ? `${type === 'push' ? 'Notification' : 'Email'} Sent Successfully` : 'Failed to Send'}
            </h3>
            <p className={`text-sm mt-1 ${
              result.success ? 'text-green-700' : 'text-red-700'
            }`}>
              {result.message}
            </p>
            
            {result.success && result.results && (
              <div className="mt-4 space-y-2">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div className="bg-white rounded p-3">
                    <p className="text-gray-600">Total Targeted</p>
                    <p className="text-lg font-bold text-gray-900">{result.totalTargeted}</p>
                  </div>
                  <div className="bg-white rounded p-3">
                    <p className="text-gray-600">Successful</p>
                    <p className="text-lg font-bold text-green-600">{result.successCount}</p>
                  </div>
                  <div className="bg-white rounded p-3">
                    <p className="text-gray-600">Failed</p>
                    <p className="text-lg font-bold text-red-600">{result.errorCount}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
        <p className="text-gray-600 mt-1">Send push notifications and emails to users</p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab('push')}
          className={`px-6 py-3 font-medium transition-colors ${
            activeTab === 'push'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Push Notifications
          </div>
        </button>
        <button
          onClick={() => setActiveTab('email')}
          className={`px-6 py-3 font-medium transition-colors ${
            activeTab === 'email'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Email Notifications
          </div>
        </button>
      </div>

      {/* Stats Cards - Push Notifications */}
      {activeTab === 'push' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Users with Push Tokens</p>
                <p className="text-2xl font-bold text-gray-900">{usersWithPushTokens.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-green-100 rounded-lg">
                <UserCheck className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Clients</p>
                <p className="text-2xl font-bold text-gray-900">{clientsWithTokens.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-100 rounded-lg">
                <Bell className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Businesses</p>
                <p className="text-2xl font-bold text-gray-900">{businessesWithTokens.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-100 rounded-lg">
                <UserX className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Unverified Users</p>
                <p className="text-2xl font-bold text-gray-900">{unverifiedUsers.length}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats Cards - Email Notifications */}
      {activeTab === 'email' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Mail className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Verified Users</p>
                <p className="text-2xl font-bold text-gray-900">{verifiedUsers.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-green-100 rounded-lg">
                <UserCheck className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Clients</p>
                <p className="text-2xl font-bold text-gray-900">{emailClients.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-100 rounded-lg">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Businesses</p>
                <p className="text-2xl font-bold text-gray-900">{emailBusinesses.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-100 rounded-lg">
                <UserX className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Unverified Users</p>
                <p className="text-2xl font-bold text-gray-900">{unverifiedUsers.length}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Push Notification Tab */}
      {activeTab === 'push' && (
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b">
            <h2 className="text-xl font-semibold text-gray-900">Send Push Notification</h2>
            <p className="text-sm text-gray-500 mt-1">Compose and send push notifications to app users</p>
          </div>

          <form onSubmit={onPushSubmit} className="p-6 space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notification Title *
              </label>
              <Input
                {...pushForm.register('title', { 
                  required: 'Title is required',
                  maxLength: { value: 100, message: 'Title must be less than 100 characters' }
                })}
                placeholder="Enter notification title"
                error={pushErrors.title?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notification Message *
              </label>
              <Textarea
                {...pushForm.register('body', { 
                  required: 'Message is required',
                  maxLength: { value: 500, message: 'Message must be less than 500 characters' }
                })}
                placeholder="Enter notification message"
                rows={4}
                error={pushErrors.body?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Target Audience *
              </label>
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
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Role
                </label>
                <Select
                  {...pushForm.register('targetRole', { 
                    required: pushTargetType === 'role' ? 'Role is required' : false 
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
              'push',
              usersWithPushTokens,
              selectedPushUsers,
              (id) => setSelectedPushUsers(prev => prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]),
              () => setSelectedPushUsers(usersWithPushTokens.map((u: User) => u.id)),
              () => setSelectedPushUsers([]),
              usersLoading,
              "No users with push tokens",
              pushUserSearch,
              setPushUserSearch
            )}

            {pushTargetType === 'unverified' && renderUserSelection(
              'push',
              unverifiedUsers,
              selectedPushUsers,
              (id) => setSelectedPushUsers(prev => prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]),
              () => setSelectedPushUsers(unverifiedUsers.map((u: User) => u.id)),
              () => setSelectedPushUsers([]),
              usersLoading,
              "No unverified users",
              pushUserSearch,
              setPushUserSearch
            )}

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  pushForm.reset();
                  setSelectedPushUsers([]);
                  setPushResult(null);
                }}
                disabled={isSendingPush}
              >
                Clear Form
              </Button>
              <Button
                type="submit"
                disabled={isSendingPush || (pushTargetType === 'specific' && selectedPushUsers.length === 0)}
              >
                {isSendingPush ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Send Push Notification
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Email Tab */}
      {activeTab === 'email' && (
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b">
            <h2 className="text-xl font-semibold text-gray-900">Send Email</h2>
            <p className="text-sm text-gray-500 mt-1">Compose and send emails to users</p>
          </div>

          <form onSubmit={onEmailSubmit} className="p-6 space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Subject *
              </label>
              <Input
                {...emailForm.register('subject', { 
                  required: 'Subject is required',
                  maxLength: { value: 200, message: 'Subject must be less than 200 characters' }
                })}
                placeholder="Enter email subject"
                error={emailErrors.subject?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Body *
              </label>
              <Textarea
                {...emailForm.register('body', { 
                  required: 'Email body is required',
                })}
                placeholder="Enter email body (HTML or plain text)"
                rows={8}
                error={emailErrors.body?.message}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Target Audience *
              </label>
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
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Role
                </label>
                <Select
                  {...emailForm.register('targetRole', { 
                    required: emailTargetType === 'role' ? 'Role is required' : false 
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
              'email',
              users,
              selectedEmailUsers,
              (id) => setSelectedEmailUsers(prev => prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]),
              () => setSelectedEmailUsers(users.map((u: User) => u.id)),
              () => setSelectedEmailUsers([]),
              usersLoading,
              "No users available",
              emailUserSearch,
              setEmailUserSearch
            )}

            {emailTargetType === 'unverified' && renderUserSelection(
              'email',
              unverifiedUsers,
              selectedEmailUsers,
              (id) => setSelectedEmailUsers(prev => prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]),
              () => setSelectedEmailUsers(unverifiedUsers.map((u: User) => u.id)),
              () => setSelectedEmailUsers([]),
              usersLoading,
              "No unverified users",
              emailUserSearch,
              setEmailUserSearch
            )}

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  emailForm.reset();
                  setSelectedEmailUsers([]);
                  setEmailResult(null);
                }}
                disabled={isSendingEmail}
              >
                Clear Form
              </Button>
              <Button
                type="submit"
                disabled={isSendingEmail || (emailTargetType === 'specific' && selectedEmailUsers.length === 0)}
              >
                {isSendingEmail ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 mr-2" />
                    Send Email
                  </>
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
