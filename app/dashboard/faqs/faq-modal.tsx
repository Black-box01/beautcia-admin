'use client';

import { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface FaqModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { question: string; answer: string; order: number; isActive: boolean }) => void;
  initialData?: {
    question: string;
    answer: string;
    order: number;
    isActive: boolean;
  };
  isSaving: boolean;
  title: string;
}

export function FaqModal({ isOpen, onClose, onSave, initialData, isSaving, title }: FaqModalProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [order, setOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (initialData) {
      setQuestion(initialData.question || '');
      setAnswer(initialData.answer || '');
      setOrder(initialData.order ?? 0);
      setIsActive(initialData.isActive ?? true);
    } else {
      setQuestion('');
      setAnswer('');
      setOrder(0);
      setIsActive(true);
    }
  }, [initialData, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ question, answer, order, isActive });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Question *</label>
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Enter the FAQ question"
            required
            className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Answer *</label>
          <Textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Enter the FAQ answer"
            required
            className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20 min-h-[120px]"
          />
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
            {isSaving ? 'Saving...' : 'Save FAQ'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
