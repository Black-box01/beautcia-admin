'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { MediaUpload } from '@/components/blog/media-upload';
import { Input, Textarea, Select } from '@/components/ui';

interface ImageBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function ImageBlock({ block, onUpdate }: ImageBlockProps) {
  const [src, setSrc] = React.useState(block.content.src || '');
  const [altText, setAltText] = React.useState(block.content.altText || '');
  const [caption, setCaption] = React.useState(block.content.caption || '');
  const [alignment, setAlignment] = React.useState(block.content.alignment || 'center');
  const [width, setWidth] = React.useState(block.content.width || 'full');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <MediaUpload
        accept="image/*"
        resourceType="image"
        kind="Image"
        onUploaded={(url) => {
          setSrc(url);
          handleUpdate({ src: url });
        }}
      />
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
        <Input
          value={src}
          onChange={(e) => {
            setSrc(e.target.value);
            handleUpdate({ src: e.target.value });
          }}
          placeholder="https://example.com/image.jpg"
        />
      </div>
      {src && (
        <div className="relative w-full max-w-xs rounded-lg overflow-hidden border border-gray-200">
          <img src={src} alt={altText || 'Preview'} className="w-full h-32 object-cover" />
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Textarea
          label="Alt Text (for SEO)"
          value={altText}
          onChange={(e) => {
            setAltText(e.target.value);
            handleUpdate({ altText: e.target.value });
          }}
          className="min-h-[60px]"
          placeholder="Describe the image for search engines"
        />
        <Textarea
          label="Caption"
          value={caption}
          onChange={(e) => {
            setCaption(e.target.value);
            handleUpdate({ caption: e.target.value });
          }}
          className="min-h-[60px]"
        />
      </div>
      <div className="grid grid-cols-3 gap-3">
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
          label="Width"
          options={['full', '75%', '50%', '25%'].map((v) => ({ value: v, label: v }))}
          value={width}
          onChange={(e) => {
            setWidth(e.target.value);
            handleUpdate({ width: e.target.value });
          }}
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
