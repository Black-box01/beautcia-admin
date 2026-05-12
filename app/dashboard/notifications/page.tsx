'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Bell, Send, Users, UserCheck, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  pushToken?: string;
}

interface NotificationFormData {
  title: string;
  body: string;
  targetType: 'all' | 'role' | 'specific';
  targetRole?: string;
  selectedUsers?: string[];
}

export default function NotificationsPage() {
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<any>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<NotificationFormData>({
    mode: 'onChange',
    defaultValues: {
      targetType: 'all',
    }
  });

  const targetType = watch('targetType');

  // Fetch all users
  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data || [];
    },
  });

  // Filter users with push tokens
  const usersWithPushTokens = users.filter((u: User) => u.pushToken);
  const clientsWithTokens = usersWithPushTokens.filter((u: User) => u.role === 'client');
  const businessesWithTokens = usersWithPushTokens.filter((u: User) => u.role === 'business');

  const onSubmit = async (data: NotificationFormData) => {
    setIsSending(true);
    setSendResult(null);

    try {
      const payload: any = {
        title: data.title,
        body: data.body,
      };

      if (data.targetType === 'all') {
        payload.sendToAll = true;
      } else if (data.targetType === 'role') {
        payload.targetRole = data.targetRole;
      } else if (data.targetType === 'specific') {
        payload.targetUsers = selectedUsers;
      }

      const response = await apiClient.post('/notifications/admin/send-push', payload);
      setSendResult(response.data);
      
      if (response.data.success) {
        reset();
        setSelectedUsers([]);
      }
    } catch (error: any) {
      setSendResult({
        success: false,
        message: error.response?.data?.message || 'Failed to send notifications',
      });
    } finally {
      setIsSending(false);
    }
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUsers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const selectAllUsers = () => {
    setSelectedUsers(usersWithPushTokens.map((u: User) => u.id));
  };

  const clearSelection = () => {
    setSelectedUsers([]);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Push Notifications</h1>
        <p className="text-gray-600 mt-1">Send push notifications to app users</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
      </div>

      {/* Notification Form */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Send Push Notification</h2>
          <p className="text-sm text-gray-500 mt-1">Compose and send notifications to users</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notification Title *
            </label>
            <Input
              {...register('title', { 
                required: 'Title is required',
                maxLength: { value: 100, message: 'Title must be less than 100 characters' }
              })}
              placeholder="Enter notification title"
              error={errors.title?.message}
            />
          </div>

          {/* Message */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notification Message *
            </label>
            <Textarea
              {...register('body', { 
                required: 'Message is required',
                maxLength: { value: 500, message: 'Message must be less than 500 characters' }
              })}
              placeholder="Enter notification message"
              rows={4}
              error={errors.body?.message}
            />
          </div>

          {/* Target Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Target Audience *
            </label>
            <Select
              {...register('targetType', { required: 'Target audience is required' })}
              error={errors.targetType?.message}
              options={[
                { value: 'all', label: `All Users (${usersWithPushTokens.length})` },
                { value: 'role', label: 'By Role' },
                { value: 'specific', label: 'Specific Users' },
              ]}
            />
          </div>

          {/* Role Selection */}
          {targetType === 'role' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Role
              </label>
              <Select
                {...register('targetRole', { 
                  required: targetType === 'role' ? 'Role is required' : false 
                })}
                error={errors.targetRole?.message}
                options={[
                  { value: 'client', label: `Clients (${clientsWithTokens.length})` },
                  { value: 'business', label: `Businesses (${businessesWithTokens.length})` },
                ]}
              />
            </div>
          )}

          {/* Specific Users Selection */}
          {targetType === 'specific' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Select Users ({selectedUsers.length} selected)
                </label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={selectAllUsers}
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={clearSelection}
                  >
                    Clear
                  </Button>
                </div>
              </div>
              
              <div className="border rounded-lg max-h-64 overflow-y-auto">
                {usersLoading ? (
                  <div className="p-4 text-center text-gray-500">Loading users...</div>
                ) : usersWithPushTokens.length === 0 ? (
                  <div className="p-4 text-center text-gray-500">No users with push tokens</div>
                ) : (
                  <div className="divide-y">
                    {usersWithPushTokens.map((user: User) => (
                      <label
                        key={user.id}
                        className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedUsers.includes(user.id)}
                          onChange={() => toggleUserSelection(user.id)}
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
          )}

          {/* Submit Button */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                setSelectedUsers([]);
                setSendResult(null);
              }}
              disabled={isSending}
            >
              Clear Form
            </Button>
            <Button
              type="submit"
              disabled={isSending || (targetType === 'specific' && selectedUsers.length === 0)}
            >
              {isSending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send Notification
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* Result Display */}
      {sendResult && (
        <div className={`rounded-lg shadow p-6 ${
          sendResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
        }`}>
          <div className="flex items-start gap-3">
            {sendResult.success ? (
              <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <h3 className={`text-lg font-semibold ${
                sendResult.success ? 'text-green-900' : 'text-red-900'
              }`}>
                {sendResult.success ? 'Notification Sent Successfully' : 'Failed to Send'}
              </h3>
              <p className={`text-sm mt-1 ${
                sendResult.success ? 'text-green-700' : 'text-red-700'
              }`}>
                {sendResult.message}
              </p>
              
              {sendResult.success && sendResult.results && (
                <div className="mt-4 space-y-2">
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div className="bg-white rounded p-3">
                      <p className="text-gray-600">Total Targeted</p>
                      <p className="text-lg font-bold text-gray-900">{sendResult.totalTargeted}</p>
                    </div>
                    <div className="bg-white rounded p-3">
                      <p className="text-gray-600">Successful</p>
                      <p className="text-lg font-bold text-green-600">{sendResult.successCount}</p>
                    </div>
                    <div className="bg-white rounded p-3">
                      <p className="text-gray-600">Failed</p>
                      <p className="text-lg font-bold text-red-600">{sendResult.errorCount}</p>
                    </div>
                  </div>
                  
                  {sendResult.errorCount > 0 && (
                    <details className="mt-4">
                      <summary className="cursor-pointer text-sm font-medium text-red-700 hover:text-red-800">
                        View failed notifications ({sendResult.errorCount})
                      </summary>
                      <div className="mt-2 space-y-2 max-h-48 overflow-y-auto">
                        {sendResult.results
                          .filter((r: any) => r.status === 'error')
                          .map((result: any, index: number) => (
                            <div key={index} className="bg-white rounded p-3 text-sm">
                              <p className="font-medium text-gray-900">{result.userId}</p>
                              <p className="text-red-600 text-xs mt-1">{result.message}</p>
                            </div>
                          ))}
                      </div>
                    </details>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
