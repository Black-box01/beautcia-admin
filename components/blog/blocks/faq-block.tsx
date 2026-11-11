'use client';

import React from 'react';

import { BlockMeta, BlogBlock } from '@/components/blog/lib/block-types';
import { Textarea } from '@/components/ui';

interface FAQBlockProps {
  block: BlogBlock;
  onUpdate: (block: BlogBlock) => void;
}

export function FAQBlock({ block, onUpdate }: FAQBlockProps) {
  const [question, setQuestion] = React.useState(block.content.question || '');
  const [answer, setAnswer] = React.useState(block.content.answer || '');

  const handleUpdate = (updates: Partial<BlogBlock['content']> & Partial<BlockMeta>) => {
    onUpdate({ ...block, content: { ...block.content, ...updates }, meta: { ...block.meta, ...updates } });
  };

  return (
    <div className="space-y-4">
      <Textarea
        label="Question"
        value={question}
        onChange={(e) => {
          setQuestion(e.target.value);
          handleUpdate({ question: e.target.value });
        }}
        className="min-h-[60px]"
        placeholder="What is...?"
      />
      <Textarea
        label="Answer"
        value={answer}
        onChange={(e) => {
          setAnswer(e.target.value);
          handleUpdate({ answer: e.target.value });
        }}
        className="min-h-[100px]"
      />
      <div className="p-4 rounded-lg border border-gray-200 bg-gray-50">
        <div className="flex items-start gap-2 mb-2">
          <span className="text-[#B28B53] font-bold">Q:</span>
          <p className="text-gray-700">{question}</p>
        </div>
        <div className="flex items-start gap-2">
          <span className="text-gray-600 font-bold">A:</span>
          <p className="text-gray-700">{answer}</p>
        </div>
      </div>
      <p className="text-xs text-gray-400">FAQ blocks generate FAQ schema for AEO / featured snippets</p>
    </div>
  );
}
