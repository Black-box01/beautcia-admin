'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatDate } from '@/lib/utils';
import { RefreshCw } from 'lucide-react';
import { useAuthStore } from '@/lib/store';

interface SupportMessage {
  id: string;
  userId: string;
  senderId?: string;
  message: string;
  isRead: boolean;
  priority: string;
  timestamp: string;
  user?: { name: string; email: string };
}

export default function SupportPage() {
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<SupportMessage | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [replyText, setReplyText] = useState('');
  const queryClient = useQueryClient();
  const { user: adminUser } = useAuthStore();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['support-messages'],
    queryFn: async () => {
      const response = await apiClient.get('/support/admin/messages');
      return response.data;
    },
  });

  const messages: SupportMessage[] = Array.isArray(data)
    ? (data as SupportMessage[])
    : ((data as { messages?: SupportMessage[] })?.messages as
        | SupportMessage[]
        | undefined) || [];

  useEffect(() => {
    if (error) {
      console.error('[Admin Support] Failed to fetch support messages', error);
    }
  }, [error]);

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SupportMessage> }) => {
      const response = await apiClient.put(`/support/admin/message/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-messages'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/support/admin/message/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-messages'] });
      setIsDetailModalOpen(false);
    },
  });

  const replyMutation = useMutation({
    mutationFn: async ({
      userId,
      message,
    }: {
      userId: string;
      message: string;
    }) => {
      const response = await apiClient.post('/support/admin/message', {
        userId,
        message,
      });
      return response.data;
    },
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['support-messages'] });
    },
  });

  const conversations = useMemo(() => {
    const byUser: Record<
      string,
      {
        userId: string;
        name: string;
        email: string;
        lastMessage: SupportMessage;
        unreadCount: number;
      }
    > = {};

    messages.forEach((m) => {
      const existing = byUser[m.userId];
      if (!existing) {
        byUser[m.userId] = {
          userId: m.userId,
          name: m.user?.name || 'Unknown user',
          email: m.user?.email || '',
          lastMessage: m,
          unreadCount: m.isRead ? 0 : 1,
        };
      } else {
        if (new Date(m.timestamp) > new Date(existing.lastMessage.timestamp)) {
          existing.lastMessage = m;
        }
        if (!m.isRead) {
          existing.unreadCount += 1;
        }
      }
    });

    const list = Object.values(byUser);

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      return list.filter((c) => {
        return (
          c.name.toLowerCase().includes(term) ||
          c.email.toLowerCase().includes(term) ||
          c.lastMessage.message.toLowerCase().includes(term)
        );
      });
    }

    return list.sort(
      (a, b) =>
        new Date(b.lastMessage.timestamp).getTime() -
        new Date(a.lastMessage.timestamp).getTime(),
    );
  }, [messages, searchTerm]);

  const selectedConversation = conversations.find(
    (c) => c.userId === selectedUserId,
  );

  const selectedUserMessages = useMemo(
    () =>
      selectedUserId
        ? messages
            .filter((m) => m.userId === selectedUserId)
            .sort(
              (a, b) =>
                new Date(a.timestamp).getTime() -
                new Date(b.timestamp).getTime(),
            )
        : [],
    [messages, selectedUserId],
  );

  const handleView = (message: SupportMessage) => {
    setSelectedMessage(message);
    setIsDetailModalOpen(true);
    if (!message.isRead) {
      // Update local cache immediately for better UX
      queryClient.setQueryData(['support-messages'], (oldData: any) => {
        if (!oldData) return oldData;
        
        // Handle both array and object responses
        if (Array.isArray(oldData)) {
          return oldData.map((m: SupportMessage) => 
            m.id === message.id ? { ...m, isRead: true } : m
          );
        } else if (typeof oldData === 'object' && oldData.messages) {
          return {
            ...oldData,
            messages: oldData.messages.map((m: SupportMessage) => 
              m.id === message.id ? { ...m, isRead: true } : m
            )
          };
        }
        return oldData;
      });
      
      // Then update server
      updateMutation.mutate({ id: message.id, data: { isRead: true } });
    }
  };

  const handleDelete = (message: SupportMessage) => {
    if (confirm('Delete this support message?')) {
      deleteMutation.mutate(message.id);
    }
  };

  const handlePriorityChange = (priority: string) => {
    if (selectedMessage) {
      setSelectedMessage({ ...selectedMessage, priority });
      updateMutation.mutate({ id: selectedMessage.id, data: { priority } });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Support Messages</h1>
          <p className="text-gray-600 mt-1">
            Chat with users and manage support requests
          </p>
        </div>
        <Button variant="secondary" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <p className="text-sm text-gray-600">Total Messages</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {messages.length}
          </p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <p className="text-sm text-gray-600">Unread Messages</p>
          <p className="text-3xl font-bold text-green-600 mt-2">
            {messages.filter((m: SupportMessage) => !m.isRead).length}
          </p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <p className="text-sm text-gray-600">High Priority</p>
          <p className="text-3xl font-bold text-red-600 mt-2">
            {
              messages.filter(
                (m: SupportMessage) => m.priority === 'high',
              ).length
            }
          </p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : error ? (
            <div className="text-center py-8 text-red-500">
              Failed to load support messages
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              No support messages yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="space-y-4 lg:border-r lg:pr-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Conversations
                  </h2>
                  <span className="text-xs text-gray-500">
                    {conversations.length} users
                  </span>
                </div>
                <div>
                  <input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by user or message..."
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div className="space-y-2 max-h-[480px] overflow-y-auto pr-2">
                  {conversations.map((conv) => (
                    <button
                      key={conv.userId}
                      type="button"
                      onClick={() => setSelectedUserId(conv.userId)}
                      className={`w-full flex items-start gap-3 rounded-lg px-3 py-3 text-left transition ${
                        conv.userId === selectedUserId
                          ? 'bg-indigo-50 border border-indigo-100'
                          : 'hover:bg-gray-50 border border-transparent'
                      }`}
                    >
                      <div className="h-10 w-10 flex items-center justify-center rounded-full bg-indigo-100 text-indigo-700 text-sm font-semibold">
                        {conv.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {conv.name}
                          </p>
                          <span className="text-xs text-gray-400 whitespace-nowrap">
                            {formatDate(conv.lastMessage.timestamp)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-gray-500 truncate">
                          {conv.lastMessage.message}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          {conv.unreadCount > 0 && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-[11px] font-medium">
                              {conv.unreadCount} unread
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              conv.lastMessage.priority === 'high'
                                ? 'bg-red-100 text-red-700'
                                : conv.lastMessage.priority === 'normal'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {conv.lastMessage.priority}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2 flex flex-col">
                {selectedConversation ? (
                  <>
                    <div className="flex items-center justify-between border-b pb-3 mb-4">
                      <div>
                        <h2 className="text-lg font-semibold text-gray-900">
                          {selectedConversation.name}
                        </h2>
                        <p className="text-sm text-gray-500">
                          {selectedConversation.email ||
                            'No email address on file'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">
                          {selectedConversation.unreadCount} unread in this
                          thread
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          Latest:{' '}
                          {formatDate(selectedConversation.lastMessage.timestamp)}
                        </p>
                      </div>
                    </div>

                    <div className="flex-1 flex flex-col justify-end">
                      <div className="space-y-4 max-h-[480px] overflow-y-auto pr-2">
                        {selectedUserMessages.map((m) => {
                          const adminId = adminUser?.id;
                          const isAdminMessage = adminId
                            ? m.senderId === adminId
                            : m.senderId && m.senderId !== m.userId;

                          return (
                            <div
                              key={m.id}
                              className={`flex items-start gap-3 ${
                                isAdminMessage ? 'justify-end' : 'justify-start'
                              }`}
                            >
                              {!isAdminMessage && (
                                <div className="h-8 w-8 flex items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600">
                                  {selectedConversation?.name
                                    ?.charAt(0)
                                    .toUpperCase() || 'U'}
                                </div>
                              )}
                              <div className="flex flex-col max-w-xl">
                                <button
                                  type="button"
                                  onClick={() => handleView(m)}
                                  className={`text-left w-full ${
                                    isAdminMessage ? 'items-end' : 'items-start'
                                  }`}
                                >
                                  <div
                                    className={`inline-block rounded-2xl px-4 py-2 ${
                                      isAdminMessage
                                        ? 'bg-indigo-600 text-white'
                                        : m.isRead
                                        ? 'bg-gray-50 text-gray-900'
                                        : 'bg-indigo-50 text-gray-900'
                                    }`}
                                  >
                                    <p className="text-sm whitespace-pre-wrap">
                                      {m.message}
                                    </p>
                                  </div>
                                  <div
                                    className={`mt-1 flex items-center gap-2 text-xs ${
                                      isAdminMessage
                                        ? 'text-gray-200 justify-end'
                                        : 'text-gray-500'
                                    }`}
                                  >
                                    <span>{formatDate(m.timestamp)}</span>
                                    <span>•</span>
                                    <span>
                                      {m.isRead ? 'Read' : 'Unread'}
                                    </span>
                                    <span>•</span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                        m.priority === 'high'
                                          ? isAdminMessage
                                            ? 'bg-red-500 text-white'
                                            : 'bg-red-100 text-red-700'
                                          : m.priority === 'normal'
                                          ? isAdminMessage
                                            ? 'bg-blue-500 text-white'
                                            : 'bg-blue-100 text-blue-700'
                                          : isAdminMessage
                                          ? 'bg-gray-500 text-white'
                                          : 'bg-gray-100 text-gray-700'
                                      }`}
                                    >
                                      {m.priority}
                                    </span>
                                  </div>
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDelete(m)}
                                className="text-xs text-red-500 hover:text-red-700"
                              >
                                Delete
                              </button>
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-4 border-t pt-3">
                        <div className="flex items-center gap-2">
                          <input
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Type a reply to this user..."
                            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          />
                          <Button
                            type="button"
                            onClick={() => {
                              if (!selectedConversation || !replyText.trim()) {
                                return;
                              }
                              replyMutation.mutate({
                                userId: selectedConversation.userId,
                                message: replyText.trim(),
                              });
                            }}
                            disabled={
                              replyMutation.isPending ||
                              !replyText.trim() ||
                              !selectedConversation
                            }
                          >
                            Send
                          </Button>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-[320px] text-gray-500">
                    Select a conversation to view messages
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title="Support Message Details"
        size="md"
      >
        {selectedMessage && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From
              </label>
              <p className="text-gray-900">
                {selectedMessage.user?.name} ({selectedMessage.user?.email})
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Received
              </label>
              <p className="text-gray-900">
                {formatDate(selectedMessage.timestamp)}
              </p>
            </div>
            <Select
              label="Priority"
              value={selectedMessage.priority}
              onChange={(e) => handlePriorityChange(e.target.value)}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'High' },
              ]}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Message
              </label>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-gray-900 whitespace-pre-wrap">
                  {selectedMessage.message}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
