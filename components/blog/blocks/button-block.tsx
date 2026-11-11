'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Input, Select } from '@/components/ui';

interface ButtonBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function ButtonBlock({ block, onUpdate }: ButtonBlockProps) {
  const [text, setText] = React.useState(block.content.text || 'Button');
  const [url, setUrl] = React.useState(block.content.url || '');
  const [style, setStyle] = React.useState(block.content.style || 'primary');
  const [alignment, setAlignment] = React.useState(block.content.alignment || 'center');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Button Text</label>
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            handleUpdate({ text: e.target.value });
          }}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Link URL</label>
        <Input
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            handleUpdate({ url: e.target.value });
          }}
          placeholder="https://example.com or /page"
        />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Select
          label="Style"
          options={['primary', 'secondary', 'outline'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
          value={style}
          onChange={(e) => {
            setStyle(e.target.value);
            handleUpdate({ style: e.target.value });
          }}
        />
        <Select
          label="Alignment"
          options={['left', 'center', 'right'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
          value={alignment}
          onChange={(e) => {
            setAlignment(e.target.value);
            handleUpdate({ alignment: e.target.value as any });
          }}
        />
        <Select
          label="Font Size"
          options={['sm', 'md', 'lg'].map((v) => ({ value: v, label: v }))}
          value={block.meta.fontSize || 'md'}
          onChange={(e) => handleUpdate({ fontSize: e.target.value })}
        />
      </div>
      <div className="mt-4 flex justify-center">
        <button
          className={`px-6 py-2 rounded-lg text-white font-medium transition-colors ${
            style === 'primary'
              ? 'bg-gradient-to-r from-[#B28B53] to-[#9A7540]'
              : style === 'secondary'
                ? 'bg-gray-700'
                : 'border-2 border-[#B28B53] text-[#B28B53] bg-transparent'
          }`}
          style={{ display: alignment === 'center' ? 'inline-block' : alignment === 'left' ? 'inline-block' : 'inline-block' }}
        >
          {text}
        </button>
      </div>
    </div>
  );
}
