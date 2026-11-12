'use client';

import React from 'react';
import { X, Monitor, Smartphone, ArrowLeft } from 'lucide-react';

interface BlogPreviewProps {
  onClose: () => void;
  title: string;
  summary: string;
  author: string;
  image?: string;
  blocks: any[];
  seoMeta?: any;
  design?: any;
}

const TEMPLATE_CLASSES: Record<string, string> = {
  'single-column': 'max-w-3xl mx-auto',
  'two-column': 'max-w-6xl mx-auto grid grid-cols-2 gap-8',
  grid: 'max-w-6xl mx-auto grid grid-cols-3 gap-8',
  magazine: 'max-w-7xl mx-auto',
  'full-width': 'max-w-none w-full',
};

const COLOR_SCHEME_CLASSES: Record<string, string> = {
  default: 'text-gray-700',
  warm: 'text-amber-900',
  cool: 'text-slate-800',
  minimal: 'text-gray-900',
  dark: 'text-gray-200 bg-gray-900',
};

const FONT_SIZES: Record<string, string> = {
  sm: '0.875rem',
  base: '1rem',
  lg: '1.125rem',
  xl: '1.25rem',
  '2xl': '1.5rem',
};

function BlockPreview({ block, index, headingBlocks }: { block: any; index: number; headingBlocks: any[] }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.content.level || 2}` as any;
      const align = block.meta?.alignment === 'center' ? 'text-center' : block.meta?.alignment === 'right' ? 'text-right' : 'text-left';
      const size = block.meta?.fontSize === 'xl' ? '1.875rem' : block.meta?.fontSize === '2xl' ? '2.25rem' : block.meta?.fontSize === 'sm' ? '0.875rem' : '1.5rem';
      return <Tag key={index} id={`preview-heading-${index}`} className={`font-bold text-gray-900 mt-8 mb-4 ${align}`} style={{ fontSize: size, color: block.meta?.color || undefined }}>{block.content.text}</Tag>;
    }
    case 'paragraph':
      return <p key={index} className={`mb-6 leading-relaxed ${block.meta?.alignment === 'center' ? 'text-center' : block.meta?.alignment === 'right' ? 'text-right' : 'text-left'}`} style={{ color: block.meta?.color || undefined }}>{block.content.text}</p>;
    case 'image':
      return (
        <figure key={index} className="my-8 text-center">
          {block.content.src ? <img src={block.content.src} alt={block.content.altText || ''} className="rounded-lg shadow-lg mx-auto max-w-full" /> : <div className="h-48 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-sm">Image</div>}
          {block.content.caption && <figcaption className="mt-2 text-sm text-gray-500 italic">{block.content.caption}</figcaption>}
        </figure>
      );
    case 'video':
      return (
        <div key={index} className="my-8 rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
          {block.content.src && (block.content.src.includes('youtube') || block.content.src.includes('youtu.be')) ? (
            <iframe className="w-full h-[300px]" src={block.content.src.replace('/watch?v=', '/embed/')} title="Video" frameBorder="0" allowFullScreen />
          ) : block.content.src ? (
            <video className="w-full h-[300px] object-cover" poster={block.content.poster || undefined} controls><source src={block.content.src} type="video/mp4" /></video>
          ) : <div className="h-[300px] flex items-center justify-center text-gray-400 text-sm">Video</div>}
        </div>
      );
    case 'audio':
      return (
        <div key={index} className="my-8 rounded-lg border border-gray-200 bg-gray-50 p-4">
          {block.content.src ? <audio className="w-full" controls src={block.content.src} /> : <div className="text-sm text-gray-400">Audio</div>}
          {block.content.transcript && <p className="mt-4 text-sm text-gray-600">{block.content.transcript}</p>}
        </div>
      );
    case 'button':
      return (
        <div key={index} className={`my-8 flex ${block.content.alignment === 'left' ? 'justify-start' : block.content.alignment === 'right' ? 'justify-end' : 'justify-center'}`}>
          <span className={`px-6 py-3 rounded-lg font-medium ${block.content.style === 'secondary' ? 'bg-gray-700 text-white' : block.content.style === 'outline' ? 'border-2 border-[#B28B53] text-[#B28B53]' : 'bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white'}`}>{block.content.text || 'Button'}</span>
        </div>
      );
    case 'columns':
      return <div key={index} className="my-8 grid gap-6" style={{ gridTemplateColumns: `repeat(${block.content.colCount || 2}, 1fr)` }}>{(block.content.columns || []).map((_: any, ci: number) => <div key={ci} className="min-h-[40px] rounded border border-dashed border-gray-200" />)}</div>;
    case 'divider':
      return <hr key={index} className="my-8 border-t border-gray-200" />;
    case 'spacer':
      return <div key={index} style={{ height: block.content.height || '2rem' }} />;
    case 'blockquote':
      return <blockquote key={index} className="my-8 p-6 rounded-lg border-l-4 border-[#B28B53] bg-gray-50 italic text-gray-700"><p className="text-lg">{block.content.text}</p>{block.content.attribution && <p className="mt-4 text-right text-sm font-semibold text-gray-500">— {block.content.attribution}</p>}</blockquote>;
    case 'callout': {
      const styles: Record<string, string> = { info: 'border-blue-500 bg-blue-50 text-blue-700', warning: 'border-amber-500 bg-amber-50 text-amber-700', error: 'border-red-500 bg-red-50 text-red-700', success: 'border-emerald-500 bg-emerald-50 text-emerald-700' };
      return <div key={index} className={`my-8 p-4 rounded-lg border-l-4 ${styles[block.content.type] || styles.info}`}>{block.content.text}</div>;
    }
    case 'faq':
      return <div key={index} className="my-8 rounded-lg border border-gray-200 bg-gray-50 p-6"><p className="text-gray-900 font-semibold mb-2">Q: {block.content.question}</p><p className="text-gray-700">A: {block.content.answer}</p></div>;
    case 'toc':
      return <div key={index} className="my-8 p-6 rounded-lg border border-gray-200 bg-gray-50"><h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Table of Contents</h3><ul className="space-y-2 text-sm text-gray-600">{headingBlocks.map((h: any, hi: number) => <li key={hi} className="pl-2 border-l-2 border-[#B28B53]/30">{h.content.text}</li>)}</ul></div>;
    case 'backlink':
      return <div key={index} className="my-8"><span className="text-[#B28B53] font-medium">{block.content.text || block.content.url}</span></div>;
    case 'embed':
      return <div key={index} className="my-8 rounded-lg overflow-hidden border border-gray-200 max-w-md mx-auto">{block.content.url ? <iframe className="w-full h-[300px]" src={block.content.url} title="Embed" frameBorder="0" /> : <div className="h-[300px] flex items-center justify-center text-gray-400 text-sm">Embed</div>}</div>;
    default:
      return null;
  }
}

export function BlogPreview({ onClose, title, summary, author, image, blocks, design = {} }: BlogPreviewProps) {
  const [device, setDevice] = React.useState<'desktop' | 'mobile'>('desktop');

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const templateClass = TEMPLATE_CLASSES[design.template || 'single-column'] || TEMPLATE_CLASSES['single-column'];
  const colorClass = COLOR_SCHEME_CLASSES[design.colorScheme || 'default'] || COLOR_SCHEME_CLASSES['default'];
  const fontSize = FONT_SIZES[design.fontSize || 'base'] || FONT_SIZES['base'];
  const headingBlocks = (blocks || []).filter((b: any) => b.type === 'heading');
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="fixed inset-0 z-[120] bg-gray-900/80 flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-white text-gray-900 shrink-0 border-b border-gray-200 shadow-md">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-gray-900 text-sm font-bold text-gray-900 hover:bg-gray-900 hover:text-white transition-colors shrink-0"
            title="Back to editor"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={3} /> Back to editor
          </button>
          <span className="hidden sm:inline text-sm font-bold">Post Preview</span>
          <span className="hidden lg:inline text-xs text-gray-500">This is how it will appear when published</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex bg-gray-100 rounded-lg p-0.5">
            <button onClick={() => setDevice('desktop')} className={`flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded text-xs font-semibold transition-colors ${device === 'desktop' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}>
              <Monitor className="w-4 h-4" strokeWidth={2.5} /> <span className="hidden sm:inline">Desktop</span>
            </button>
            <button onClick={() => setDevice('mobile')} className={`flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded text-xs font-semibold transition-colors ${device === 'mobile' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}>
              <Smartphone className="w-4 h-4" strokeWidth={2.5} /> <span className="hidden sm:inline">Mobile</span>
            </button>
          </div>
          <button
            onClick={onClose}
            className="flex items-center justify-center w-10 h-10 rounded-lg border-2 border-gray-900 text-black hover:bg-gray-900 hover:text-white transition-colors shrink-0"
            title="Close preview"
            aria-label="Close preview"
          >
            <X className="w-6 h-6" strokeWidth={3} />
          </button>
        </div>
      </div>

      {/* Preview body */}
      <div className="flex-1 overflow-y-auto bg-gray-100 p-4 md:p-8" onClick={onClose}>
        <div className={`mx-auto bg-white shadow-2xl rounded-xl overflow-hidden transition-all duration-300 ${device === 'mobile' ? 'max-w-sm' : 'max-w-5xl'}`} onClick={(e) => e.stopPropagation()}>
          <article className={`px-6 md:px-10 py-12 ${device === 'desktop' ? 'max-w-3xl' : ''} mx-auto`}>
            <div className="mb-6 flex items-center justify-between gap-2 pb-4 border-b border-gray-100">
              <button
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-gray-900 text-sm font-bold text-gray-900 hover:bg-gray-900 hover:text-white transition-colors"
                title="Back to editor"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={3} /> Back to editor
              </button>
              <button
                onClick={onClose}
                className="flex items-center justify-center w-10 h-10 rounded-lg border-2 border-gray-900 text-black hover:bg-gray-900 hover:text-white transition-colors shrink-0"
                aria-label="Close preview"
                title="Close preview"
              >
                <X className="w-6 h-6" strokeWidth={3} />
              </button>
            </div>

            <div className="mb-4 flex items-center gap-3 text-sm text-gray-500">
              <span className="font-semibold text-[#B28B53]">{date}</span>
              <span aria-hidden="true">•</span>
              <span>By {author || 'Beautcia'}</span>
            </div>

            <h1 className="mb-4 text-3xl md:text-4xl font-black text-gray-900 leading-tight">{title || 'Untitled Post'}</h1>

            {summary && <p className="mb-8 text-lg text-gray-600 leading-relaxed">{summary}</p>}

            {image && (
              <div className="mb-10 overflow-hidden rounded-2xl bg-gray-100">
                <img src={image} alt={title} className="w-full h-64 md:h-96 object-cover" />
              </div>
            )}

            <div className={`${templateClass} ${colorClass}`} style={{ fontFamily: design.fontFamily || 'inherit', fontSize }}>
              {design.customCss && <style dangerouslySetInnerHTML={{ __html: design.customCss }} />}
              {blocks && blocks.length > 0 ? (
                blocks.map((block: any, index: number) => (
                  <BlockPreview key={block.id || index} block={block} index={index} headingBlocks={headingBlocks} />
                ))
              ) : (
                <p className="text-gray-400 italic">No content yet. Add blocks to see them here.</p>
              )}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}