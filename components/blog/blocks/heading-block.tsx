'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Input, Textarea, Select } from '@/components/ui';

interface HeadingBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function HeadingBlock({ block, onUpdate }: HeadingBlockProps) {
  const [text, setText] = React.useState(block.content.text || '');
  const [level, setLevel] = React.useState(block.content.level || 2);

  React.useEffect(() => {
    setText(block.content.text || '');
    setLevel(block.content.level || 2);
  }, [block]);

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  const levelOptions = [1, 2, 3, 4, 5, 6].map((l) => ({ value: String(l), label: `H${l}` }));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Select
          label="Heading Level"
          options={levelOptions}
          value={String(level)}
          onChange={(e) => { const l = parseInt(e.target.value); setLevel(l); handleUpdate({ level: l }); }}
          className="w-32"
        />
        <span className="px-2 py-1 rounded bg-gray-100 text-xs text-gray-500 font-mono">
          &lt;h{level}&gt;
        </span>
      </div>
      <Textarea
        label="Heading Text"
        value={text}
        onChange={(e) => { setText(e.target.value); handleUpdate({ text: e.target.value }); }}
        className="min-h-[60px]"
      />
      <div className="grid grid-cols-2 gap-4">
        <Select
          label="Font Size"
          options={['sm', 'md', 'lg', 'xl', '2xl'].map((v) => ({ value: v, label: v }))}
          value={block.meta.fontSize || 'md'}
          onChange={(e) => handleUpdate({ fontSize: e.target.value })}
        />
        <Select
          label="Alignment"
          options={['left', 'center', 'right'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
          value={block.meta.alignment || 'left'}
          onChange={(e) => handleUpdate({ alignment: e.target.value as any })}
        />
      </div>
    </div>
  );
}
