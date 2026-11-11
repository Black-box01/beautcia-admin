'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Input, Select } from '@/components/ui';

interface ColumnsBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function ColumnsBlock({ block, onUpdate }: ColumnsBlockProps) {
  const [colCount, setColCount] = React.useState(block.content.colCount || 2);

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  const columns = block.content.columns || Array.from({ length: colCount }, () => ({ blocks: [] }));

  React.useEffect(() => {
    if (columns.length !== colCount) {
      const newCols = Array.from({ length: colCount }, () => ({ blocks: [] }));
      for (let i = 0; i < Math.min(colCount, columns.length); i++) {
        newCols[i] = columns[i];
      }
      handleUpdate({ colCount, columns: newCols });
    }
  }, [colCount, columns]);

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Number of Columns</label>
        <div className="flex gap-2">
          {[2, 3, 4].map((n) => (
            <button
              key={n}
              onClick={() => {
                setColCount(n);
                handleUpdate({ colCount: n });
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                colCount === n
                  ? 'bg-[#B28B53] text-white border-[#B28B53]'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-[#B28B53]'
              }`}
            >
              {n} Col{n > 1 ? 's' : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-{colCount} gap-4">
        {columns.map((col: any, idx: number) => (
          <div key={idx} className="p-3 rounded-lg border border-gray-100 bg-gray-50 min-h-[100px]">
            <p className="text-xs text-gray-400 mb-2">Column {idx + 1}</p>
            <div className="text-xs text-gray-500 italic">{col.blocks?.length || 0} blocks</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Select
          label="Font Size"
          options={['sm', 'md', 'lg'].map((v) => ({ value: v, label: v }))}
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
