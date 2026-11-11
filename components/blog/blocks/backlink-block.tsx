'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Input, Select } from '@/components/ui';

interface BacklinkBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function BacklinkBlock({ block, onUpdate }: BacklinkBlockProps) {
  const [text, setText] = React.useState(block.content.text || '');
  const [url, setUrl] = React.useState(block.content.url || '');
  const [rel, setRel] = React.useState(block.content.rel || 'dofollow');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Link Text</label>
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            handleUpdate({ text: e.target.value });
          }}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Target URL</label>
        <Input
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            handleUpdate({ url: e.target.value });
          }}
          placeholder="/blog/related-post or https://..."
        />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Select
          label="Rel Attribute"
          options={['dofollow', 'nofollow', 'sponsored', 'ugc'].map((v) => ({ value: v, label: v }))}
          value={rel}
          onChange={(e) => {
            setRel(e.target.value);
            handleUpdate({ rel: e.target.value });
          }}
        />
        <Select
          label="Alignment"
          options={['left', 'center', 'right'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
          value={block.meta.alignment || 'left'}
          onChange={(e) => handleUpdate({ alignment: e.target.value as any })}
        />
        <Select
          label="Font Size"
          options={['sm', 'md', 'lg'].map((v) => ({ value: v, label: v }))}
          value={block.meta.fontSize || 'md'}
          onChange={(e) => handleUpdate({ fontSize: e.target.value })}
        />
      </div>
    </div>
  );
}
