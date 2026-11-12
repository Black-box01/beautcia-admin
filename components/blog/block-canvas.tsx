'use client';

import React from 'react';

import { BlogBlock, BlockType } from '@/components/blog/lib/block-types';
import {
  HeadingBlock,
} from '@/components/blog/blocks/heading-block';
import {
  ParagraphBlock,
} from '@/components/blog/blocks/paragraph-block';
import {
  ImageBlock,
} from '@/components/blog/blocks/image-block';
import {
  VideoBlock,
} from '@/components/blog/blocks/video-block';
import {
  AudioBlock,
} from '@/components/blog/blocks/audio-block';
import {
  ButtonBlock,
} from '@/components/blog/blocks/button-block';
import {
  ColumnsBlock,
} from '@/components/blog/blocks/columns-block';
import {
  DividerBlock,
} from '@/components/blog/blocks/divider-block';
import {
  SpacerBlock,
} from '@/components/blog/blocks/spacer-block';
import {
  BlockquoteBlock,
} from '@/components/blog/blocks/blockquote-block';
import {
  CalloutBlock,
} from '@/components/blog/blocks/callout-block';
import {
  FAQBlock,
} from '@/components/blog/blocks/faq-block';
import {
  TOCBlock,
} from '@/components/blog/blocks/toc-block';
import {
  BacklinkBlock,
} from '@/components/blog/blocks/backlink-block';
import {
  EmbedBlock,
} from '@/components/blog/blocks/embed-block';
import { Trash2, ChevronUp, ChevronDown, GripVertical } from 'lucide-react';

interface BlockCanvasProps {
  blocks: BlogBlock[];
  onUpdate: (index: number, block: BlogBlock) => void;
  onRemove: (index: number) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  onSelect: (index: number | null) => void;
  selectedIndex: number | null;
}

const BLOCK_EDITORS: Record<BlockType, React.FC<any>> = {
  heading: HeadingBlock,
  paragraph: ParagraphBlock,
  image: ImageBlock,
  video: VideoBlock,
  audio: AudioBlock,
  button: ButtonBlock,
  columns: ColumnsBlock,
  divider: DividerBlock,
  spacer: SpacerBlock,
  blockquote: BlockquoteBlock,
  callout: CalloutBlock,
  faq: FAQBlock,
  toc: TOCBlock,
  backlink: BacklinkBlock,
  embed: EmbedBlock,
};

export function BlockCanvas({
  blocks,
  onUpdate,
  onRemove,
  onMove,
  onSelect,
  selectedIndex,
}: BlockCanvasProps) {
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-100">
        {selectedIndex !== null && blocks[selectedIndex] && (
          <>
            <button
              onClick={() => onMove(selectedIndex, Math.max(0, selectedIndex - 1))}
              disabled={selectedIndex === 0}
              className="p-1.5 text-gray-400 hover:text-[#B28B53] disabled:opacity-50 rounded hover:bg-gray-100 transition-colors"
              title="Move up"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              onClick={() => onMove(selectedIndex, Math.min(blocks.length - 1, selectedIndex + 1))}
              disabled={selectedIndex === blocks.length - 1}
              className="p-1.5 text-gray-400 hover:text-[#B28B53] disabled:opacity-50 rounded hover:bg-gray-100 transition-colors"
              title="Move down"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <button
              onClick={() => onRemove(selectedIndex)}
              className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors"
              title="Remove block"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Blocks */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {blocks.map((block, index) => {
          const BlockEditor = BLOCK_EDITORS[block.type as BlockType] || ParagraphBlock;
          return (
            <div
              key={block.id}
              onClick={() => onSelect(index)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== index) setDragOverIndex(index);
              }}
              onDragLeave={() => setDragOverIndex((prev) => (prev === index ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== index) onMove(dragIndex, index);
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              className={`relative group rounded-xl border p-4 cursor-pointer transition-all ${
                selectedIndex === index
                  ? 'border-[#B28B53] bg-[#B28B53]/5 shadow-sm'
                  : 'border-gray-100 bg-white hover:border-gray-200'
              } ${dragIndex === index ? 'opacity-40' : ''} ${
                dragOverIndex === index ? 'border-dashed ring-2 ring-[#B28B53]/30' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(index);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-[#B28B53]"
                    title="Drag to reorder"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {block.type.charAt(0).toUpperCase() + block.type.slice(1)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-gray-300 bg-gray-100 px-2 py-0.5 rounded">
                    #{index + 1}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(index);
                    }}
                    className="p-1 rounded text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors"
                    title="Delete block"
                    aria-label="Delete block"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <BlockEditor block={block} onUpdate={(updated: BlogBlock) => onUpdate(index, updated)} />
            </div>
          );
        })}
        {blocks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <p>No blocks yet. Click "+" to add content.</p>
          </div>
        )}
      </div>
    </div>
  );
}
