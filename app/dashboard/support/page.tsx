'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select } from '@/components/ui/select';
import { cn, formatDate } from '@/lib/utils';
import { useAuthStore } from '@/lib/store';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import { useRegisterExport } from '@/hooks/use-register-export';
import { downloadCSV } from '@/lib/export-utils';
import { RefreshCw } from 'lucide-react';
import {
  MessageSquare, MailOpen, AlertCircle, Search, Send, Trash2, Eye, ChevronLeft, ChevronRight, X,
} from 'lucide-react';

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
  const [deleteConfirm, setDeleteConfirm] = useState<SupportMessage | null>(null);
  const [convPage, setConvPage] = useState(1);
  const [kpiFilter, setKpiFilter] = useState<'all' | 'unread' | 'high' | 'conversations'>('all');
  const [viewMode, setViewMode] = useState<'conversations' | 'messages'>('conversations');
  const [msgPage, setMsgPage] = useState(1);
  const MSGS_PER_PAGE = 10;
  const queryClient = useQueryClient();
  const { user: adminUser } = useAuthStore();
  const CONVS_PER_PAGE = 8;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['support-messages'],
    queryFn: async () => {
      const response = await apiClient.get('/support/admin/messages');
      return response.data;
    },
  });

  const allMessages: SupportMessage[] = Array.isArray(data)
    ? (data as SupportMessage[])
    : ((data as { messages?: SupportMessage[] })?.messages as SupportMessage[] | undefined) || [];

  const { dateFrom, dateTo } = useDashboardStore();
  const messages: SupportMessage[] = useMemo(
    () => filterByDateRange(allMessages, dateFrom, dateTo, 'timestamp' as any),
    [allMessages, dateFrom, dateTo]
  );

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
    mutationFn: async ({ userId, message }: { userId: string; message: string }) => {
      const response = await apiClient.post('/support/admin/message', { userId, message });
      return response.data;
    },
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['support-messages'] });
    },
  });

  const conversations = useMemo(() => {
    const byUser: Record<string, {
      userId: string;
      name: string;
      email: string;
      lastMessage: SupportMessage;
      unreadCount: number;
      totalMessages: number;
    }> = {};

    messages.forEach((m) => {
      const existing = byUser[m.userId];
      if (!existing) {
        byUser[m.userId] = {
          userId: m.userId,
          name: m.user?.name || 'Unknown user',
          email: m.user?.email || '',
          lastMessage: m,
          unreadCount: m.isRead ? 0 : 1,
          totalMessages: 1,
        };
      } else {
        if (new Date(m.timestamp) > new Date(existing.lastMessage.timestamp)) {
          existing.lastMessage = m;
        }
        if (!m.isRead) existing.unreadCount += 1;
        existing.totalMessages += 1;
      }
    });

    const list = Object.values(byUser);

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      return list.filter((c) =>
        c.name.toLowerCase().includes(term) ||
        c.email.toLowerCase().includes(term) ||
        c.lastMessage.message.toLowerCase().includes(term)
      );
    }

    return list.sort(
      (a, b) => new Date(b.lastMessage.timestamp).getTime() - new Date(a.lastMessage.timestamp).getTime()
    );
  }, [messages, searchTerm]);

  const convTotalPages = Math.ceil(conversations.length / CONVS_PER_PAGE);
  const paginatedConvs = conversations.slice((convPage - 1) * CONVS_PER_PAGE, convPage * CONVS_PER_PAGE);

  useEffect(() => { setConvPage(1); }, [searchTerm, kpiFilter]);

  // KPI-filtered conversations
  const filteredConversations = useMemo(() => {
    if (kpiFilter === 'all') return conversations;
    if (kpiFilter === 'conversations') return conversations; // same as all
    // For 'unread' and 'high', filter the conversations to only those with matching messages
    return conversations.filter((conv) => {
      const userMsgs = messages.filter((m) => m.userId === conv.userId);
      if (kpiFilter === 'unread') return userMsgs.some((m) => !m.isRead);
      if (kpiFilter === 'high') return userMsgs.some((m) => m.priority === 'high');
      return true;
    });
  }, [conversations, messages, kpiFilter]);

  const filteredConvTotalPages = Math.ceil(filteredConversations.length / CONVS_PER_PAGE);
  const filteredPaginatedConvs = filteredConversations.slice((convPage - 1) * CONVS_PER_PAGE, convPage * CONVS_PER_PAGE);

  const kpiFilterLabels: Record<string, string> = {
    all: '',
    unread: 'Unread Messages',
    high: 'High Priority Messages',
    conversations: 'All Conversations',
  };

  // Flat message list (not grouped by user) for the "messages" view mode
  const filteredMessages = useMemo(() => {
    let list = [...messages];
    if (kpiFilter === 'unread') list = list.filter((m) => !m.isRead);
    else if (kpiFilter === 'high') list = list.filter((m) => m.priority === 'high');
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      list = list.filter((m) =>
        m.message.toLowerCase().includes(term) ||
        m.user?.name?.toLowerCase().includes(term) ||
        m.user?.email?.toLowerCase().includes(term)
      );
    }
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [messages, kpiFilter, searchTerm]);

  const msgTotalPages = Math.ceil(filteredMessages.length / MSGS_PER_PAGE);
  const paginatedMessages = filteredMessages.slice((msgPage - 1) * MSGS_PER_PAGE, msgPage * MSGS_PER_PAGE);

  useEffect(() => { setMsgPage(1); }, [searchTerm, kpiFilter]);

  const selectedConversation = conversations.find((c) => c.userId === selectedUserId);

  const selectedUserMessages = useMemo(
    () =>
      selectedUserId
        ? messages
            .filter((m) => m.userId === selectedUserId)
            .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
        : [],
    [messages, selectedUserId]
  );

  const stats = useMemo(() => {
    const total = messages.length;
    const unread = messages.filter((m: SupportMessage) => !m.isRead).length;
    const highPriority = messages.filter((m: SupportMessage) => m.priority === 'high').length;
    return { total, unread, highPriority, activeConversations: conversations.length };
  }, [messages, conversations]);

  const kpiCards = [
    { title: 'Total Messages', value: stats.total, icon: MessageSquare, color: '#795825', bg: '#B28B53', filter: 'all' as const },
    { title: 'Unread', value: stats.unread, icon: MailOpen, color: '#16a34a', bg: '#dcfce7', filter: 'unread' as const },
    { title: 'High Priority', value: stats.highPriority, icon: AlertCircle, color: '#dc2626', bg: '#fef2f2', filter: 'high' as const },
    { title: 'Conversations', value: stats.activeConversations, icon: MessageSquare, color: '#2563eb', bg: '#eff6ff', filter: 'conversations' as const },
  ];

  const handleView = (message: SupportMessage) => {
    setSelectedMessage(message);
    setIsDetailModalOpen(true);
    if (!message.isRead) {
      queryClient.setQueryData(['support-messages'], (oldData: any) => {
        if (!oldData) return oldData;
        if (Array.isArray(oldData)) {
          return oldData.map((m: SupportMessage) => (m.id === message.id ? { ...m, isRead: true } : m));
        } else if (typeof oldData === 'object' && oldData.messages) {
          return { ...oldData, messages: oldData.messages.map((m: SupportMessage) => (m.id === message.id ? { ...m, isRead: true } : m)) };
        }
        return oldData;
      });
      updateMutation.mutate({ id: message.id, data: { isRead: true } });
    }
  };

  const handleExportSupport = () => {
    const headers = ['User', 'Email', 'Message', 'Priority', 'Read', 'Timestamp'];
    const rows = filteredMessages.map((m: SupportMessage) => [
      m.user?.name || 'Unknown',
      m.user?.email || '',
      m.message || '',
      m.priority || 'normal',
      m.isRead ? 'Yes' : 'No',
      m.timestamp ? new Date(m.timestamp).toLocaleString() : '',
    ]);
    downloadCSV('support-messages', headers, rows);
  };

  useRegisterExport('/dashboard/support', handleExportSupport);

  const handleDelete = (message: SupportMessage) => {
    setDeleteConfirm(message);
  };

  const handlePriorityChange = (priority: string) => {
    if (selectedMessage) {
      setSelectedMessage({ ...selectedMessage, priority });
      updateMutation.mutate({ id: selectedMessage.id, data: { priority } });
    }
  };

  const priorityColors: Record<string, string> = {
    high: 'bg-red-50 text-red-700',
    normal: 'bg-blue-50 text-blue-700',
    low: 'bg-gray-100 text-gray-600',
  };

  const getInitial = (name: string) => (name ? name.charAt(0).toUpperCase() : '?');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]">Support</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            Chat with users and manage support requests
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#d2c4b5]/30 text-sm font-medium text-[#795825] hover:bg-[#B28B53]/5 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const isActive = kpiFilter === kpi.filter;
          return (
            <button
              key={kpi.title}
              type="button"
              onClick={() => setKpiFilter(isActive ? 'all' : kpi.filter)}
              className={cn(
                'bg-white border rounded-xl p-4 h-32 flex flex-col justify-between text-left transition-all active:scale-[0.98]',
                isActive
                  ? 'border-[#B28B53] ring-2 ring-[#B28B53]/20 shadow-md'
                  : 'border-[#d2c4b5]/10 card-shadow hover:border-[#B28B53]/30 hover:shadow-sm'
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#807568] uppercase tracking-wider">{kpi.title}</span>
                <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center transition-transform', isActive && 'scale-110')} style={{ backgroundColor: kpi.bg }}>
                  <kpi.icon className="w-5 h-5" style={{ color: kpi.color }} />
                </div>
              </div>
              <div className="flex items-end justify-between">
                <div className="text-2xl font-bold text-[#0b1c30]">{kpi.value}</div>
                {isActive && (
                  <span className="text-[10px] font-semibold text-[#795825] bg-[#B28B53]/10 px-2 py-0.5 rounded-full">Active</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Chat Layout */}
      {isLoading ? (
        <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-12 text-center text-[#807568]">
          Loading support messages...
        </div>
      ) : error ? (
        <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-12 text-center text-red-500">
          Failed to load support messages
        </div>
      ) : messages.length === 0 ? (
        <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-12 text-center text-[#807568]">
          <MessageSquare className="mx-auto w-12 h-12 text-[#d2c4b5] mb-3" />
          <p className="text-lg font-medium text-[#0b1c30]">No support messages yet</p>
          <p className="text-sm text-[#807568] mt-1">Messages from users will appear here</p>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          {/* Conversations Panel */}
          <div className="col-span-12 lg:col-span-4 bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden flex flex-col">
            {/* Search */}
            <div className="px-4 py-3 border-b border-[#d2c4b5]/10">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-[#0b1c30]">
                  {viewMode === 'conversations' ? 'Conversations' : 'All Messages'}
                </h2>
                <span className="text-xs text-[#807568]">
                  {viewMode === 'conversations'
                    ? `${filteredConversations.length} users · ${filteredConversations.reduce((sum, c) => sum + c.totalMessages, 0)} msgs`
                    : `${filteredMessages.length} messages`
                  }
                </span>
              </div>
              {/* View Toggle */}
              <div className="flex items-center gap-1 mb-3 p-0.5 bg-[#f8f9ff] rounded-lg border border-[#d2c4b5]/20">
                <button
                  type="button"
                  onClick={() => setViewMode('conversations')}
                  className={cn(
                    'flex-1 py-1.5 rounded-md text-xs font-medium transition-colors',
                    viewMode === 'conversations' ? 'bg-white text-[#795825] shadow-sm' : 'text-[#807568] hover:text-[#5f5e5e]'
                  )}
                >
                  By Thread
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('messages')}
                  className={cn(
                    'flex-1 py-1.5 rounded-md text-xs font-medium transition-colors',
                    viewMode === 'messages' ? 'bg-white text-[#795825] shadow-sm' : 'text-[#807568] hover:text-[#5f5e5e]'
                  )}
                >
                  All Messages
                </button>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#807568]" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by user or message..."
                  className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53]"
                />
              </div>
              {/* KPI Filter Indicator */}
              {kpiFilter !== 'all' && (
                <div className="mt-2 flex items-center justify-between bg-[#B28B53]/5 border border-[#B28B53]/20 rounded-lg px-3 py-1.5">
                  <span className="text-xs font-medium text-[#795825]">
                    Showing: {kpiFilterLabels[kpiFilter]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setKpiFilter('all')}
                    className="p-0.5 rounded-full hover:bg-[#B28B53]/10 transition-colors"
                  >
                    <X className="w-3.5 h-3.5 text-[#795825]" />
                  </button>
                </div>
              )}
            </div>
          
            {/* List Area */}
            <div className="flex-1 overflow-y-auto max-h-[480px]">
              {viewMode === 'conversations' ? (
                <>
                  {/* Conversation List (grouped by user) */}
                  {filteredPaginatedConvs.length === 0 ? (
                    <div className="p-6 text-center text-[#807568] text-sm">
                      {kpiFilter !== 'all' ? `No ${kpiFilterLabels[kpiFilter].toLowerCase()} found` : 'No conversations found'}
                    </div>
                  ) : (
                    filteredPaginatedConvs.map((conv) => (
                      <button
                        key={conv.userId}
                        type="button"
                        onClick={() => setSelectedUserId(conv.userId)}
                        className={cn(
                          'w-full flex items-start gap-3 px-4 py-3 text-left transition-colors border-b border-[#d2c4b5]/5',
                          conv.userId === selectedUserId
                            ? 'bg-[#B28B53]/10 border-l-2 border-l-[#795825]'
                            : 'hover:bg-[#f8f9ff]'
                        )}
                      >
                        <div className="h-10 w-10 flex items-center justify-center rounded-full bg-[#B28B53]/10 text-[#795825] text-sm font-semibold flex-shrink-0">
                          {getInitial(conv.name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#0b1c30] truncate">{conv.name}</p>
                            <span className="text-[10px] text-[#807568] whitespace-nowrap">
                              {formatDate(conv.lastMessage.timestamp)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#5f5e5e] truncate">{conv.lastMessage.message}</p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#B28B53]/10 text-[#795825] text-[10px] font-semibold">
                              {conv.totalMessages} {conv.totalMessages === 1 ? 'msg' : 'msgs'}
                            </span>
                            {conv.unreadCount > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-[10px] font-semibold">
                                {conv.unreadCount} unread
                              </span>
                            )}
                            <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold', priorityColors[conv.lastMessage.priority] || 'bg-gray-100 text-gray-600')}>
                              {conv.lastMessage.priority}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </>
              ) : (
                <>
                  {/* Flat Message List (all individual messages) */}
                  {paginatedMessages.length === 0 ? (
                    <div className="p-6 text-center text-[#807568] text-sm">No messages found</div>
                  ) : (
                    paginatedMessages.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleView(m)}
                        className={cn(
                          'w-full flex items-start gap-3 px-4 py-3 text-left transition-colors border-b border-[#d2c4b5]/5',
                          !m.isRead ? 'bg-[#B28B53]/5 hover:bg-[#B28B53]/10' : 'hover:bg-[#f8f9ff]'
                        )}
                      >
                        <div className="h-8 w-8 flex items-center justify-center rounded-full bg-[#B28B53]/10 text-[#795825] text-xs font-semibold flex-shrink-0">
                          {getInitial(m.user?.name || 'Unknown')}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#0b1c30] truncate">{m.user?.name || 'Unknown'}</p>
                            <span className="text-[10px] text-[#807568] whitespace-nowrap">{formatDate(m.timestamp)}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#5f5e5e] truncate">{m.message}</p>
                          <div className="mt-1.5 flex items-center gap-2">
                            {!m.isRead && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-[10px] font-semibold">Unread</span>
                            )}
                            <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold', priorityColors[m.priority] || 'bg-gray-100 text-gray-600')}>
                              {m.priority}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </>
              )}
            </div>

            {/* Pagination */}
            {viewMode === 'conversations' ? (
              filteredConvTotalPages > 1 && (
                <div className="px-4 py-2 border-t border-[#d2c4b5]/10 flex items-center justify-center gap-1">
                  <button onClick={() => setConvPage((p) => Math.max(1, p - 1))} disabled={convPage === 1} className="p-1 rounded hover:bg-[#B28B53]/5 disabled:opacity-30">
                    <ChevronLeft className="w-3.5 h-3.5 text-[#795825]" />
                  </button>
                  {Array.from({ length: filteredConvTotalPages }, (_, i) => i + 1).map((p) => (
                    <button key={p} onClick={() => setConvPage(p)} className={cn('w-6 h-6 rounded text-xs font-medium transition-colors', convPage === p ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#B28B53]/10')}>
                      {p}
                    </button>
                  ))}
                  <button onClick={() => setConvPage((p) => Math.min(filteredConvTotalPages, p + 1))} disabled={convPage === filteredConvTotalPages} className="p-1 rounded hover:bg-[#B28B53]/5 disabled:opacity-30">
                    <ChevronRight className="w-3.5 h-3.5 text-[#795825]" />
                  </button>
                </div>
              )
            ) : (
              msgTotalPages > 1 && (
                <div className="px-4 py-2 border-t border-[#d2c4b5]/10 flex items-center justify-center gap-1">
                  <button onClick={() => setMsgPage((p) => Math.max(1, p - 1))} disabled={msgPage === 1} className="p-1 rounded hover:bg-[#B28B53]/5 disabled:opacity-30">
                    <ChevronLeft className="w-3.5 h-3.5 text-[#795825]" />
                  </button>
                  {Array.from({ length: msgTotalPages }, (_, i) => i + 1).map((p) => (
                    <button key={p} onClick={() => setMsgPage(p)} className={cn('w-6 h-6 rounded text-xs font-medium transition-colors', msgPage === p ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#B28B53]/10')}>
                      {p}
                    </button>
                  ))}
                  <button onClick={() => setMsgPage((p) => Math.min(msgTotalPages, p + 1))} disabled={msgPage === msgTotalPages} className="p-1 rounded hover:bg-[#B28B53]/5 disabled:opacity-30">
                    <ChevronRight className="w-3.5 h-3.5 text-[#795825]" />
                  </button>
                </div>
              )
            )}
          </div>

          {/* Chat Panel */}
          <div className="col-span-12 lg:col-span-8 bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden flex flex-col">
            {selectedConversation ? (
              <>
                {/* Chat Header */}
                <div className="px-6 py-4 border-b border-[#d2c4b5]/10 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 flex items-center justify-center rounded-full bg-[#B28B53]/10 text-[#795825] text-sm font-semibold">
                      {getInitial(selectedConversation.name)}
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-[#0b1c30]">{selectedConversation.name}</h2>
                      <p className="text-xs text-[#807568]">{selectedConversation.email || 'No email on file'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#5f5e5e]">{selectedConversation.unreadCount} unread in thread</p>
                    <p className="text-[10px] text-[#807568] mt-0.5">Latest: {formatDate(selectedConversation.lastMessage.timestamp)}</p>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto max-h-[420px] px-6 py-4 space-y-4">
                  {selectedUserMessages.map((m) => {
                    const adminId = adminUser?.id;
                    const isAdminMessage = adminId ? m.senderId === adminId : m.senderId && m.senderId !== m.userId;

                    return (
                      <div key={m.id} className={cn('flex items-start gap-2', isAdminMessage ? 'justify-end' : 'justify-start')}>
                        {!isAdminMessage && (
                          <div className="h-7 w-7 flex items-center justify-center rounded-full bg-[#B28B53]/10 text-[#795825] text-xs font-semibold flex-shrink-0 mt-1">
                            {getInitial(selectedConversation.name)}
                          </div>
                        )}
                        <div className={cn('flex flex-col max-w-md', isAdminMessage ? 'items-end' : 'items-start')}>
                          <button
                            type="button"
                            onClick={() => handleView(m)}
                            className="text-left w-full group"
                          >
                            <div
                              className={cn(
                                'rounded-2xl px-4 py-2.5 transition-colors',
                                isAdminMessage
                                  ? 'bg-[#795825] text-white'
                                  : m.isRead
                                  ? 'bg-[#f8f9ff] text-[#0b1c30] border border-[#d2c4b5]/20'
                                  : 'bg-[#B28B53]/10 text-[#0b1c30] border border-[#B28B53]/20'
                              )}
                            >
                              <p className="text-sm whitespace-pre-wrap">{m.message}</p>
                            </div>
                            <div className={cn('mt-1 flex items-center gap-1.5 text-[10px]', isAdminMessage ? 'text-[#807568] justify-end' : 'text-[#807568]')}>
                              <span>{formatDate(m.timestamp)}</span>
                              <span>·</span>
                              <span>{m.isRead ? 'Read' : 'Unread'}</span>
                              <span>·</span>
                              <span className={cn('px-1.5 py-0.5 rounded-full text-[9px] font-semibold', priorityColors[m.priority] || 'bg-gray-100 text-gray-600')}>
                                {m.priority}
                              </span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            className="text-[10px] text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity mt-0.5"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Reply Input */}
                <div className="px-6 py-4 border-t border-[#d2c4b5]/10">
                  <div className="flex items-center gap-3">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && replyText.trim() && selectedConversation) {
                          replyMutation.mutate({ userId: selectedConversation.userId, message: replyText.trim() });
                        }
                      }}
                      placeholder="Type a reply to this user..."
                      className="flex-1 px-4 py-2.5 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedConversation || !replyText.trim()) return;
                        replyMutation.mutate({ userId: selectedConversation.userId, message: replyText.trim() });
                      }}
                      disabled={replyMutation.isPending || !replyText.trim() || !selectedConversation}
                      className="flex items-center gap-2 px-5 py-2.5 bg-[#795825] text-white rounded-lg text-sm font-semibold hover:bg-[#6a4d20] transition-colors disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      Send
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                  <MessageSquare className="mx-auto w-12 h-12 text-[#d2c4b5] mb-3" />
                  <p className="text-sm font-medium text-[#0b1c30]">Select a conversation</p>
                  <p className="text-xs text-[#807568] mt-1">Choose a user from the list to view messages</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Message Detail Modal */}
      <Modal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} title="Message Details" size="md">
        {selectedMessage && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#807568] uppercase tracking-wider mb-1">From</label>
                <p className="text-sm font-medium text-[#0b1c30]">{selectedMessage.user?.name}</p>
                <p className="text-xs text-[#5f5e5e]">{selectedMessage.user?.email}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#807568] uppercase tracking-wider mb-1">Received</label>
                <p className="text-sm text-[#0b1c30]">{formatDate(selectedMessage.timestamp)}</p>
              </div>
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
              <label className="block text-xs font-semibold text-[#807568] uppercase tracking-wider mb-1">Message</label>
              <div className="p-4 bg-[#f8f9ff] rounded-lg border border-[#d2c4b5]/20">
                <p className="text-sm text-[#0b1c30] whitespace-pre-wrap">{selectedMessage.message}</p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => {
                  if (selectedMessage) handleDelete(selectedMessage);
                }}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Message
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete Message"
        message="Are you sure you want to delete this support message? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />
    </div>
  );
}
