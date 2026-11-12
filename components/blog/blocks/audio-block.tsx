'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { MediaUpload } from '@/components/blog/media-upload';
import { Input, Textarea, Select } from '@/components/ui';

interface AudioBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function AudioBlock({ block, onUpdate }: AudioBlockProps) {
  const [src, setSrc] = React.useState(block.content.src || '');
  const [transcript, setTranscript] = React.useState(block.content.transcript || '');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <MediaUpload
        accept="audio/*"
        resourceType="video"
        kind="Audio"
        onUploaded={(url) => {
          setSrc(url);
          handleUpdate({ src: url });
        }}
      />
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Audio URL</label>
        <Input
          value={src}
          onChange={(e) => {
            setSrc(e.target.value);
            handleUpdate({ src: e.target.value });
          }}
          placeholder="https://example.com/audio.mp3"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Transcript (AEO)</label>
        <Textarea
          value={transcript}
          onChange={(e) => {
            setTranscript(e.target.value);
            handleUpdate({ transcript: e.target.value });
          }}
          className="min-h-[100px]"
          placeholder="Transcript for accessibility and voice search"
        />
        <p className="text-xs text-gray-400 mt-1">Transcript helps with AEO and voice search optimization</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Select
          label="Font Size"
          options={['sm', 'md', 'lg'].map((v) => ({ value: v, label: v }))}
          value={block.meta.fontSize || 'md'}
          onChange={(e) => handleUpdate({ fontSize: e.target.value })}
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
      {src && (
        <div className="mt-4 p-4 rounded-lg bg-gray-50 border border-gray-100">
          <audio className="w-full" controls src={src} />
        </div>
      )}
    </div>
  );
}
