'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatDate } from '@/lib/utils';
import { RefreshCw, MessageSquare } from 'lucide-react';

interface SupportMessage {
  id: string;
  userId: string;
  message: string;
  isRead: boolean;
  priority: string;
  timestamp: string;
  user?: { name: string; email: string };
}

export default function SupportPage() {
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<SupportMessage | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['support-messages'],
    queryFn: async () => {
      const response = await apiClient.get('/support/admin/messages');
      return response.data;
    },
  });

  const messages: SupportMessage[] = Array.isArray(data)
    ? (data as SupportMessage[])
    : ((data as any)?.messages as SupportMessage[]) || [];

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

  const columns: Column<SupportMessage>[] = [
    { key: 'user', label: 'User', render: (m) => m.user?.name || 'N/A' },
    { key: 'message', label: 'Message', render: (m) => m.message.slice(0, 50) + (m.message.length > 50 ? '...' : '') },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      render: (m) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          m.priority === 'high' ? 'bg-red-100 text-red-800' :
          m.priority === 'normal' ? 'bg-blue-100 text-blue-800' :
          'bg-gray-100 text-gray-800'
        }`}>
          {m.priority}
        </span>
      ),
    },
    {
      key: 'isRead',
      label: 'Status',
      render: (m) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          m.isRead ? 'bg-gray-100 text-gray-800' : 'bg-green-100 text-green-800'
        }`}>
          {m.isRead ? 'Read' : 'Unread'}
        </span>
      ),
    },
    { key: 'timestamp', label: 'Received', sortable: true, render: (m) => formatDate(m.timestamp) },
  ];

  const handleView = (message: SupportMessage) => {
    setSelectedMessage(message);
    setIsDetailModalOpen(true);
    if (!message.isRead) {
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
          <p className="text-gray-600 mt-1">Manage customer support requests</p>
        </div>
        <Button variant="secondary" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <p className="text-sm text-gray-600">Total Messages</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{messages.length}</p>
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
            {messages.filter((m: SupportMessage) => m.priority === 'high').length}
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
          ) : (
            <DataTable
              data={messages}
              columns={columns}
              onEdit={handleView}
              onDelete={handleDelete}
              searchPlaceholder="Search messages..."
            />
          )}
        </div>
      </div>

      <Modal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} title="Support Message Details" size="md">
        {selectedMessage && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
              <p className="text-gray-900">{selectedMessage.user?.name} ({selectedMessage.user?.email})</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Received</label>
              <p className="text-gray-900">{formatDate(selectedMessage.timestamp)}</p>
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
              <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-gray-900 whitespace-pre-wrap">{selectedMessage.message}</p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
