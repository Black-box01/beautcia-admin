'use client';

import { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Star, Upload, X } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

interface TestimonialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { name: string; role: string; avatar?: string; rating: number; quote: string; order: number; isActive: boolean }) => void;
  initialData?: {
    name: string;
    role: string;
    avatar: string | null;
    rating: number;
    quote: string;
    order: number;
    isActive: boolean;
  };
  isSaving: boolean;
  title: string;
}

export function TestimonialModal({ isOpen, onClose, onSave, initialData, isSaving, title }: TestimonialModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [avatar, setAvatar] = useState('');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [order, setOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setRole(initialData.role || '');
      setAvatar(initialData.avatar || '');
      setRating(initialData.rating ?? 5);
      setQuote(initialData.quote || '');
      setOrder(initialData.order ?? 0);
      setIsActive(initialData.isActive ?? true);
    } else {
      setName('');
      setRole('');
      setAvatar('');
      setRating(5);
      setQuote('');
      setOrder(0);
      setIsActive(true);
    }
  }, [initialData, isOpen]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('type', 'testimonial');

      const res = await apiClient.post('/cloudinary/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAvatar(res.data.url);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ name, role, avatar: avatar || undefined, rating, quote, order, isActive });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Client name"
              required
              className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role *</label>
            <Input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. CEO, Client"
              required
              className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Quote *</label>
          <Textarea
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="What did the client say?"
            required
            className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20 min-h-[100px]"
          />
        </div>

        {/* Rating */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Rating</label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-0.5 transition-colors"
              >
                <Star
                  className={`w-6 h-6 ${star <= rating ? 'text-[#B28B53] fill-[#B28B53]' : 'text-gray-300'}`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Avatar Upload */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Avatar</label>
          {avatar ? (
            <div className="relative w-16 h-16 rounded-full overflow-hidden border border-[#d2c4b5]/30">
              <img src={avatar} alt={name} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setAvatar('')}
                className="absolute top-0.5 right-0.5 p-0.5 bg-black/50 rounded-full text-white hover:bg-black/70"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-500 hover:text-[#B28B53] transition-colors">
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Upload avatar'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
                disabled={uploading}
              />
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Order</label>
            <Input
              type="number"
              value={order}
              onChange={(e) => setOrder(parseInt(e.target.value) || 0)}
              min={0}
              className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-[#B28B53] focus:ring-[#B28B53]/20"
              />
              <span className="text-sm text-gray-700">Active</span>
            </label>
          </div>
        </div>

        <div className="flex gap-3 justify-end pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-[#d2c4b5]/50 text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="bg-gradient-to-r from-[#B28B53] to-[#9A7540] hover:from-[#9A7540] hover:to-[#795825] text-white border-0 shadow-lg shadow-[#B28B53]/20"
          >
            {isSaving ? 'Saving...' : 'Save Testimonial'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
