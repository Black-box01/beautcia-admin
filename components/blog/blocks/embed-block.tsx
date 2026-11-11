'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Input, Select } from '@/components/ui';

interface EmbedBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function EmbedBlock({ block, onUpdate }: EmbedBlockProps) {
  const [url, setUrl] = React.useState(block.content.url || '');
  const [provider, setProvider] = React.useState(block.content.provider || 'custom');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Embed URL</label>
        <Input
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            handleUpdate({ url: e.target.value });
          }}
          placeholder="https://example.com/embed or iframe URL"
        />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Select
          label="Provider"
          options={['custom', 'iframe', 'twitter', 'instagram', 'tiktok'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
          value={provider}
          onChange={(e) => {
            setProvider(e.target.value);
            handleUpdate({ provider: e.target.value });
          }}
        />
        <Select
          label="Alignment"
          options={['left', 'center', 'right'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
          value={block.meta.alignment || 'center'}
          onChange={(e) => handleUpdate({ alignment: e.target.value as any })}
        />
        <Select
          label="Width"
          options={['full', '75%', '50%'].map((v) => ({ value: v, label: v }))}
          value={block.meta.width || 'full'}
          onChange={(e) => handleUpdate({ width: e.target.value })}
        />
      </div>
      {url && (
        <div className="mt-4 p-4 rounded-lg bg-gray-50 border border-gray-100 max-w-md">
          <iframe className="w-full h-48 rounded-lg" src={url} title="Embed preview" frameBorder="0" />
        </div>
      )}
    </div>
  );
}
