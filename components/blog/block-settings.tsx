'use client';

import React from 'react';

import { BlogBlock, BlockMeta, BlockType } from '@/components/blog/lib/block-types';
import { Input, Select } from '@/components/ui';
import { X, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';

interface BlockSettingsProps {
  block: BlogBlock | null;
  onUpdate: (block: BlogBlock) => void;
  onClose: () => void;
}

export function BlockSettings({ block, onUpdate, onClose }: BlockSettingsProps) {
  if (!block) return null;

  const [meta, setMeta] = React.useState<BlockMeta>({ ...block.meta });

  React.useEffect(() => {
    setMeta({ ...block.meta });
  }, [block]);

  const handleMetaChange = (key: keyof BlockMeta, value: any) => {
    setMeta((prev) => ({ ...prev, [key]: value }));
    onUpdate({ ...block, meta: { ...meta, [key]: value } as BlockMeta });
  };

  const alignmentIcons: Record<string, any> = {
    left: AlignLeft,
    center: AlignCenter,
    right: AlignRight,
  };

  const renderAlignmentIcon = (align: string) => {
    const Icon = alignmentIcons[align as keyof typeof alignmentIcons];
    return <Icon className="w-4 h-4" />;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-100">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Block Settings</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-[#B28B53] p-1 rounded hover:bg-gray-100">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Typography</h3>
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Font Size"
              options={['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl'].map((v) => ({ value: v, label: v }))}
              value={meta.fontSize || 'md'}
              onChange={(e) => handleMetaChange('fontSize', e.target.value)}
            />
            <Select
              label="Font Family"
              options={['inherit', 'serif', 'sans', 'mono'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
              value={meta.fontFamily || 'inherit'}
              onChange={(e) => handleMetaChange('fontFamily', e.target.value as any)}
            />
          </div>
          <div>
            <Select
              label="Text Color"
              options={['inherit', 'gray-900', 'gray-600', '#B28B53', 'white', 'red-600', 'emerald-600'].map((v) => ({ value: v, label: v }))}
              value={meta.color || 'inherit'}
              onChange={(e) => handleMetaChange('color', e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Layout</h3>
          <div className="grid grid-cols-3 gap-3">
            {[ 'left', 'center', 'right' ].map((align) => (
              <button
                key={align}
                onClick={() => handleMetaChange('alignment', align as any)}
                className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl border transition-colors ${
                  meta.alignment === align
                    ? 'border-[#B28B53] bg-[#B28B53]/10'
                    : 'border-gray-100 hover:border-gray-200'
                }`}
              >
                {renderAlignmentIcon(align)}
                <span className="text-xs">{align}</span>
              </button>
            ))}
          </div>
          <Select
            label="Width"
            options={['full', '75%', '50%', '25%', 'auto'].map((v) => ({ value: v, label: v }))}
            value={meta.width || 'full'}
            onChange={(e) => handleMetaChange('width', e.target.value)}
          />
          <Input
            label="Spacing (px)"
            type="number"
            value={String(meta.spacing || '')}
            onChange={(e) => handleMetaChange('spacing', e.target.value ? parseInt(e.target.value) : 0)}
          />
        </div>
        {block.type === 'image' && (
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Image</h3>
            <Select
              label="Alignment"
              options={['left', 'center', 'right'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
              value={block.content.alignment || 'center'}
              onChange={(e) => {
                onUpdate({ ...block, content: { ...block.content, alignment: e.target.value as any } });
              }}
            />
            <Select
              label="Width"
              options={['full', '75%', '50%', '25%'].map((v) => ({ value: v, label: v }))}
              value={block.content.width || 'full'}
              onChange={(e) => {
                onUpdate({ ...block, content: { ...block.content, width: e.target.value } });
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
