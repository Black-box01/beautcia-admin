'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { MediaUpload } from '@/components/blog/media-upload';
import { Input, Select } from '@/components/ui';

interface VideoBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function VideoBlock({ block, onUpdate }: VideoBlockProps) {
  const [src, setSrc] = React.useState(block.content.src || '');
  const [poster, setPoster] = React.useState(block.content.poster || '');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <MediaUpload
        accept="video/*"
        resourceType="video"
        kind="Video"
        onUploaded={(url) => {
          setSrc(url);
          handleUpdate({ src: url });
        }}
      />
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Video URL</label>
        <Input
          value={src}
          onChange={(e) => {
            setSrc(e.target.value);
            handleUpdate({ src: e.target.value });
          }}
          placeholder="https://example.com/video.mp4 or YouTube URL"
        />
      </div>
      <MediaUpload
        accept="image/*"
        resourceType="image"
        kind="Poster image"
        onUploaded={(url) => {
          setPoster(url);
          handleUpdate({ poster: url });
        }}
      />
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Poster Image URL</label>
        <Input
          value={poster}
          onChange={(e) => {
            setPoster(e.target.value);
            handleUpdate({ poster: e.target.value });
          }}
          placeholder="Thumbnail image URL"
        />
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
          <p className="text-xs text-gray-500 mb-2">Preview:</p>
          {src.includes('youtube') || src.includes('youtu.be') ? (
            <iframe
              className="w-full h-48 rounded-lg"
              src={src.replace('/watch?v=', '/embed/')}
              title="Video preview"
              frameBorder="0"
              allowFullScreen
            />
          ) : (
            <video className="w-full h-48 rounded-lg" poster={poster || undefined} controls>
              <source src={src} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          )}
        </div>
      )}
    </div>
  );
}
