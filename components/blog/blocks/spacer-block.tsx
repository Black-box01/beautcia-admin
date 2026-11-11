'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Input } from '@/components/ui';

interface SpacerBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function SpacerBlock({ block, onUpdate }: SpacerBlockProps) {
  const [height, setHeight] = React.useState(block.content.height || '2rem');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 flex items-center justify-center">
        <div
          className="w-full bg-gray-100 rounded"
          style={{ height }}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Height</label>
        <Input
          value={height}
          onChange={(e) => {
            setHeight(e.target.value);
            handleUpdate({ height: e.target.value });
          }}
          placeholder="e.g. 2rem, 40px, 1em"
        />
        <p className="text-xs text-gray-400 mt-1">CSS height value (px, rem, em, %)</p>
      </div>
    </div>
  );
}
