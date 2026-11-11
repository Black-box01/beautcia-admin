'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Select } from '@/components/ui';

interface TOCBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function TOCBlock({ block, onUpdate }: TOCBlockProps) {
  const [headingLevels, setHeadingLevels] = React.useState(block.content.headingLevels || [1, 2, 3]);

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  const toggleLevel = (level: number) => {
    setHeadingLevels((prev: number[]) =>
      prev.includes(level) ? prev.filter((l: number) => l !== level) : [...prev, level].sort((a, b) => a - b)
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Include Heading Levels</label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5, 6].map((l) => (
            <button
              key={l}
              onClick={() => toggleLevel(l)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                headingLevels.includes(l)
                  ? 'bg-[#B28B53] text-white border-[#B28B53]'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-[#B28B53]'
              }`}
            >
              H{l}
            </button>
          ))}
        </div>
      </div>
      <div className="p-4 rounded-lg border border-gray-100 bg-gray-50">
        <p className="text-sm font-medium text-gray-700 mb-2">Table of Contents</p>
        <div className="space-y-1 text-sm text-gray-600">
          {[1, 2, 3].map((l) => (
            <div key={l} className={`pl-${l * 2} ${headingLevels.includes(l) ? 'text-gray-900' : 'text-gray-300'}`}>
              Section Heading {l}
            </div>
          ))}
        </div>
      </div>
      <Select
        label="Alignment"
        options={['left', 'center'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
        value={block.meta.alignment || 'left'}
        onChange={(e) => handleUpdate({ alignment: e.target.value as any })}
      />
      <p className="text-xs text-gray-400">Auto-generates from H1-H6 headings in the post</p>
    </div>
  );
}
