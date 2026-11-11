'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Textarea, Select } from '@/components/ui';

interface CalloutBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function CalloutBlock({ block, onUpdate }: CalloutBlockProps) {
  const [text, setText] = React.useState(block.content.text || '');
  const [type, setType] = React.useState(block.content.type || 'info');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  const typeStyles: Record<string, { border: string; bg: string; text: string; icon: string }> = {
    info: { border: 'border-blue-500', bg: 'bg-blue-50', text: 'text-blue-700', icon: 'i' },
    warning: { border: 'border-amber-500', bg: 'bg-amber-50', text: 'text-amber-700', icon: '!' },
    error: { border: 'border-red-500', bg: 'bg-red-50', text: 'text-red-700', icon: '!' },
    success: { border: 'border-emerald-500', bg: 'bg-emerald-50', text: 'text-emerald-700', icon: '✓' },
  };

  const style = typeStyles[type];

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Callout Text</label>
        <Textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            handleUpdate({ text: e.target.value });
          }}
          className="min-h-[80px]"
        />
      </div>
      <Select
        label="Type"
        options={['info', 'warning', 'error', 'success'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
        value={type}
        onChange={(e) => {
          setType(e.target.value);
          handleUpdate({ type: e.target.value });
        }}
      />
      <div className={`p-4 rounded-lg ${style.border} ${style.bg} ${style.text}`}>
        <span className="font-bold mr-2">{style.icon}</span>
        {text}
      </div>
    </div>
  );
}
