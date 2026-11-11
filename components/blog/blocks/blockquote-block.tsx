'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Textarea, Input } from '@/components/ui';

interface BlockquoteBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function BlockquoteBlock({ block, onUpdate }: BlockquoteBlockProps) {
  const [text, setText] = React.useState(block.content.text || '');
  const [attribution, setAttribution] = React.useState(block.content.attribution || '');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <Textarea
        label="Quote Text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          handleUpdate({ text: e.target.value });
        }}
        className="min-h-[100px]"
      />
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Attribution (optional)</label>
        <Input
          value={attribution}
          onChange={(e) => {
            setAttribution(e.target.value);
            handleUpdate({ attribution: e.target.value });
          }}
          placeholder="Author name"
        />
      </div>
      <div className="p-4 rounded-lg border-l-4 border-[#B28B53] bg-gray-50 italic">
        <p className="text-gray-700">{text}</p>
        {attribution && <p className="mt-2 text-sm text-gray-500 font-semibold">— {attribution}</p>}
      </div>
    </div>
  );
}
