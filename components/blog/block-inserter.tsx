'use client';

import { BLOCK_TYPES, BlockType } from '@/components/blog/lib/block-types';
import { Plus, PlusCircle } from 'lucide-react';

interface BlockInserterProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBlock: (type: BlockType, order: number) => void;
}

export function BlockInserter({ isOpen, onClose, onAddBlock }: BlockInserterProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md border border-gray-100">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Add Block</h2>
          <p className="text-sm text-gray-500 mt-1">Choose a block type to insert</p>
        </div>
        <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
          {BLOCK_TYPES.map((blockType) => (
            <button
              key={blockType.type}
              onClick={(e) => {
                e.stopPropagation();
                onAddBlock(blockType.type, 999999);
                onClose();
              }}
              className="flex items-center justify-between w-full px-4 py-3 rounded-xl border border-gray-100 bg-gray-50 hover:bg-[#B28B53]/10 hover:border-[#B28B53]/30 transition-all text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-white border border-gray-100">
                  <span className="text-gray-600">{blockType.label.charAt(0)}</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{blockType.label}</p>
                  <p className="text-xs text-gray-500">{blockType.description}</p>
                </div>
              </div>
              <PlusCircle className="w-4 h-4 text-gray-400" />
            </button>
          ))}
        </div>
        <div className="p-4 border-t border-gray-100 bg-gray-50">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
