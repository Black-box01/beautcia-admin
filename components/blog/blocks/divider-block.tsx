'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Select } from '@/components/ui';

interface DividerBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function DividerBlock({ block, onUpdate }: DividerBlockProps) {
  const [style, setStyle] = React.useState(block.content.style || 'solid');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-lg border border-gray-100 bg-gray-50 flex items-center justify-center">
        <div
          className={`w-full h-px ${style === 'solid' ? 'bg-gray-300' : style === 'dashed' ? 'bg-gray-300' : 'bg-gradient-to-r from-transparent via-gray-300 to-transparent'}`}
          style={{ borderBottom: style === 'dashed' ? '1px dashed gray-300' : 'none' }}
        ></div>
      </div>
      <Select
        label="Style"
        options={['solid', 'dashed', 'dotted'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
        value={style}
        onChange={(e) => {
          setStyle(e.target.value);
          handleUpdate({ style: e.target.value });
        }}
      />
      <Select
        label="Alignment"
        options={['left', 'center', 'right'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
        value={block.meta.alignment || 'center'}
        onChange={(e) => handleUpdate({ alignment: e.target.value as any })}
      />
    </div>
  );
}
