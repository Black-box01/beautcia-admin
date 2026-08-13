'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { FaqModal } from './faq-modal';
import { 
  Plus, Edit2, Trash2, HelpCircle, ArrowUpDown, CheckCircle, XCircle 
} from 'lucide-react';

interface FAQ {
  id: string;
  question: string;
  answer: string;
  order: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function FaqsPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: faqs = [], isLoading } = useQuery({
    queryKey: ['faqs'],
    queryFn: async () => {
      const res = await apiClient.get('/faqs');
      return res.data.data || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiClient.post('/faqs', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs'] });
      setModalOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiClient.put(`/faqs/${id}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs'] });
      setEditingFaq(null);
      setModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/faqs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs'] });
      setDeleteId(null);
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await apiClient.put(`/faqs/${id}`, { isActive });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs'] });
    },
  });

  const handleSave = (data: { question: string; answer: string; order: number; isActive: boolean }) => {
    if (editingFaq) {
      updateMutation.mutate({ id: editingFaq.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const openCreateModal = () => {
    setEditingFaq(null);
    setModalOpen(true);
  };

  const openEditModal = (faq: FAQ) => {
    setEditingFaq(faq);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            FAQs
          </h1>
          <p className="text-sm text-gray-500 mt-1">Manage frequently asked questions on your website</p>
        </div>
        <Button
          onClick={openCreateModal}
          className="bg-gradient-to-r from-[#B28B53] to-[#9A7540] hover:from-[#9A7540] hover:to-[#795825] text-white border-0 shadow-lg shadow-[#B28B53]/20"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add FAQ
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#B28B53]/10 flex items-center justify-center">
              <HelpCircle className="w-5 h-5 text-[#B28B53]" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{(faqs as FAQ[]).length}</p>
              <p className="text-xs text-gray-500">Total FAQs</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {(faqs as FAQ[]).filter((f) => f.isActive).length}
              </p>
              <p className="text-xs text-gray-500">Active</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-gray-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {(faqs as FAQ[]).filter((f) => !f.isActive).length}
              </p>
              <p className="text-xs text-gray-500">Inactive</p>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ List */}
      <div className="bg-white rounded-xl border border-[#d2c4b5]/30 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#B28B53]" />
          </div>
        ) : (faqs as FAQ[]).length === 0 ? (
          <div className="text-center py-16">
            <HelpCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No FAQs yet</p>
            <p className="text-gray-400 text-sm mt-1">Add your first FAQ to help your users</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {(faqs as FAQ[]).map((faq, index) => (
              <div key={faq.id} className="p-5 hover:bg-[#f8f9ff]/50 transition-colors">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-[#B28B53]/10 flex items-center justify-center">
                    <span className="text-xs font-bold text-[#B28B53]">{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-gray-900">{faq.question}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${faq.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                        {faq.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 line-clamp-2">{faq.answer}</p>
                    <div className="flex items-center gap-1 mt-2 text-xs text-gray-400">
                      <ArrowUpDown className="w-3 h-3" />
                      <span>Order: {faq.order}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => toggleActiveMutation.mutate({ id: faq.id, isActive: !faq.isActive })}
                      className={`p-2 rounded-lg transition-colors ${faq.isActive ? 'hover:bg-emerald-50 text-emerald-500' : 'hover:bg-gray-50 text-gray-400'}`}
                      title={faq.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {faq.isActive ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => openEditModal(faq)}
                      className="p-2 rounded-lg hover:bg-[#B28B53]/10 text-gray-400 hover:text-[#B28B53] transition-colors"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteId(faq.id)}
                      className="p-2 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <FaqModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingFaq(null); }}
        onSave={handleSave}
        initialData={editingFaq ? { question: editingFaq.question, answer: editingFaq.answer, order: editingFaq.order, isActive: editingFaq.isActive } : undefined}
        isSaving={createMutation.isPending || updateMutation.isPending}
        title={editingFaq ? 'Edit FAQ' : 'Add New FAQ'}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete FAQ"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Are you sure you want to delete this FAQ? This action cannot be undone.
          </p>
          <div className="flex gap-3 justify-end">
            <Button
              variant="outline"
              onClick={() => setDeleteId(null)}
              className="border-[#d2c4b5]/50 text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </Button>
            <Button
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              disabled={deleteMutation.isPending}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
