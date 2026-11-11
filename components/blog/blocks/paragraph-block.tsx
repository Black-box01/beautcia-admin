'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Textarea, Input, Select } from '@/components/ui';

interface ParagraphBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function ParagraphBlock({ block, onUpdate }: ParagraphBlockProps) {
  const [text, setText] = React.useState(block.content.text || '');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <Textarea
        label="Paragraph Text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          handleUpdate({ text: e.target.value });
        }}
        className="min-h-[120px]"
      />
      <div className="grid grid-cols-2 gap-4">
        <Select
          label="Font Size"
          options={['sm', 'md', 'lg'].map((v) => ({ value: v, label: v }))}
          value={block.meta.fontSize || 'md'}
          onChange={(e) => handleUpdate({ fontSize: e.target.value })}
        />
        <Select
          label="Alignment"
          options={['left', 'center', 'right', 'justify'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
          value={block.meta.alignment || 'left'}
          onChange={(e) => handleUpdate({ alignment: e.target.value as any })}
        />
      </div>
      <Select
        label="Font Family"
        options={['inherit', 'serif', 'mono'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
        value={block.meta.fontFamily || 'inherit'}
        onChange={(e) => handleUpdate({ fontFamily: e.target.value as any })}
      />
    </div>
  );
}
