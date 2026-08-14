'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { TestimonialModal } from './testimonial-modal';
import { 
  Plus, Edit2, Trash2, Star, MessageSquareQuote, CheckCircle, XCircle, User
} from 'lucide-react';

interface Testimonial {
  id: string;
  name: string;
  role: string;
  avatar: string | null;
  rating: number;
  quote: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export default function TestimonialsPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<Testimonial | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: testimonials = [], isLoading } = useQuery({
    queryKey: ['testimonials'],
    queryFn: async () => {
      const res = await apiClient.get('/testimonials');
      return res.data.data || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiClient.post('/testimonials', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['testimonials'] });
      setModalOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiClient.put(`/testimonials/${id}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['testimonials'] });
      setEditingTestimonial(null);
      setModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/testimonials/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['testimonials'] });
      setDeleteId(null);
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await apiClient.put(`/testimonials/${id}`, { isActive });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['testimonials'] });
    },
  });

  const handleSave = (data: { name: string; role: string; avatar?: string; rating: number; quote: string; order: number; isActive: boolean }) => {
    if (editingTestimonial) {
      updateMutation.mutate({ id: editingTestimonial.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const openCreateModal = () => {
    setEditingTestimonial(null);
    setModalOpen(true);
  };

  const openEditModal = (testimonial: Testimonial) => {
    setEditingTestimonial(testimonial);
    setModalOpen(true);
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`w-3.5 h-3.5 ${i < rating ? 'text-[#B28B53] fill-[#B28B53]' : 'text-gray-300'}`}
      />
    ));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Testimonials
          </h1>
          <p className="text-sm text-gray-500 mt-1">Manage client testimonials displayed on your website</p>
        </div>
        <Button
          onClick={openCreateModal}
          className="bg-gradient-to-r from-[#B28B53] to-[#9A7540] hover:from-[#9A7540] hover:to-[#795825] text-white border-0 shadow-lg shadow-[#B28B53]/20"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Testimonial
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#B28B53]/10 flex items-center justify-center">
              <MessageSquareQuote className="w-5 h-5 text-[#B28B53]" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{(testimonials as Testimonial[]).length}</p>
              <p className="text-xs text-gray-500">Total Testimonials</p>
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
                {(testimonials as Testimonial[]).filter((t) => t.isActive).length}
              </p>
              <p className="text-xs text-gray-500">Active</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#B28B53]/10 flex items-center justify-center">
              <Star className="w-5 h-5 text-[#B28B53]" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {(testimonials as Testimonial[]).length > 0
                  ? ((testimonials as Testimonial[]).reduce((sum, t) => sum + t.rating, 0) / (testimonials as Testimonial[]).length).toFixed(1)
                  : '0'}
              </p>
              <p className="text-xs text-gray-500">Avg Rating</p>
            </div>
          </div>
        </div>
      </div>

      {/* Testimonials Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#B28B53]" />
        </div>
      ) : (testimonials as Testimonial[]).length === 0 ? (
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 text-center py-16">
          <MessageSquareQuote className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No testimonials yet</p>
          <p className="text-gray-400 text-sm mt-1">Add your first client testimonial</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(testimonials as Testimonial[]).map((testimonial) => (
            <div
              key={testimonial.id}
              className="bg-white rounded-xl border border-[#d2c4b5]/30 p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  {testimonial.avatar ? (
                    <img
                      src={testimonial.avatar}
                      alt={testimonial.name}
                      className="w-10 h-10 rounded-full object-cover border border-[#d2c4b5]/20"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#B28B53]/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-[#B28B53]" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">{testimonial.name}</h3>
                    <p className="text-xs text-gray-500">{testimonial.role}</p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${testimonial.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                  {testimonial.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="flex gap-0.5 mb-3">{renderStars(testimonial.rating)}</div>

              <p className="text-sm text-gray-600 line-clamp-3 mb-4 italic">"{testimonial.quote}"</p>

              <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                <span className="text-xs text-gray-400">Order: {testimonial.order}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleActiveMutation.mutate({ id: testimonial.id, isActive: !testimonial.isActive })}
                    className={`p-1.5 rounded-lg transition-colors ${testimonial.isActive ? 'hover:bg-emerald-50 text-emerald-500' : 'hover:bg-gray-50 text-gray-400'}`}
                    title={testimonial.isActive ? 'Deactivate' : 'Activate'}
                  >
                    {testimonial.isActive ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => openEditModal(testimonial)}
                    className="p-1.5 rounded-lg hover:bg-[#B28B53]/10 text-gray-400 hover:text-[#B28B53] transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteId(testimonial.id)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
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

      {/* Create/Edit Modal */}
      <TestimonialModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingTestimonial(null); }}
        onSave={handleSave}
        initialData={editingTestimonial ? {
          name: editingTestimonial.name,
          role: editingTestimonial.role,
          avatar: editingTestimonial.avatar,
          rating: editingTestimonial.rating,
          quote: editingTestimonial.quote,
          order: editingTestimonial.order,
          isActive: editingTestimonial.isActive,
        } : undefined}
        isSaving={createMutation.isPending || updateMutation.isPending}
        title={editingTestimonial ? 'Edit Testimonial' : 'Add New Testimonial'}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete Testimonial"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Are you sure you want to delete this testimonial? This action cannot be undone.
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
