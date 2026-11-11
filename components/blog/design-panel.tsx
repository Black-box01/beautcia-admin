'use client';

import { Input, Select, Textarea, Button } from '@/components/ui';
import { Palette } from 'lucide-react';

interface DesignPanelProps {
  design: any;
  onUpdate: (updates: Partial<any>) => void;
}

export function DesignPanel({ design, onUpdate }: DesignPanelProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-100">
        <Palette className="w-5 h-5 text-[#B28B53]" />
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Design & Layout</h2>
      </div>

      <div className="p-6 space-y-5">
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Template</h3>
          <Select
            label="Template"
            options={[
              { value: 'single-column', label: 'Single Column' },
              { value: 'two-column', label: 'Two Column' },
              { value: 'grid', label: 'Grid' },
              { value: 'magazine', label: 'Magazine' },
              { value: 'full-width', label: 'Full Width' },
            ].map((v) => ({ value: v.value, label: v.label }))}
            value={design.template || 'single-column'}
            onChange={(e) => onUpdate({ template: e.target.value })}
          />
          <p className="text-xs text-gray-400">Controls the overall post layout structure</p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Typography</h3>
          <Select
            label="Font Family"
            options={[
              { value: 'inherit', label: 'Inherit (Default)' },
              { value: '"Hanken Grotesk", sans-serif', label: 'Hanken Grotesk' },
              { value: 'Inter, sans-serif', label: 'Inter' },
              { value: 'Georgia, serif', label: 'Georgia' },
              { value: 'Roboto, sans-serif', label: 'Roboto' },
            ].map((v) => ({ value: v.value, label: v.label }))}
            value={design.fontFamily || 'inherit'}
            onChange={(e) => onUpdate({ fontFamily: e.target.value })}
          />
          <Select
            label="Font Size"
            options={['sm', 'base', 'lg', 'xl', '2xl'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
            value={design.fontSize || 'base'}
            onChange={(e) => onUpdate({ fontSize: e.target.value })}
          />
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Colors</h3>
          <Select
            label="Color Scheme"
            options={[
              { value: 'default', label: 'Default (Neutral)' },
              { value: 'warm', label: 'Warm Earth Tones' },
              { value: 'cool', label: 'Cool Blues' },
              { value: 'minimal', label: 'Minimal Monochrome' },
              { value: 'dark', label: 'Dark Mode' },
            ].map((v) => ({ value: v.value, label: v.label }))}
            value={design.colorScheme || 'default'}
            onChange={(e) => onUpdate({ colorScheme: e.target.value })}
          />
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Layout</h3>
          <Select
            label="Column Count"
            options={[1, 2, 3].map((v) => ({ value: String(v), label: `${v} Column${v > 1 ? 's' : ''}` }))}
            value={String(design.columnCount ?? 1)}
            onChange={(e) => onUpdate({ columnCount: Number(e.target.value) })}
          />
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Custom CSS</h3>
          <Textarea
            label="Custom CSS"
            value={design.customCss || ''}
            onChange={(e) => onUpdate({ customCss: e.target.value })}
            placeholder="/* Add custom CSS overrides for this post */"
            className="min-h-[120px] font-mono text-xs"
          />
          <p className="text-xs text-gray-400">Applied inline to the post detail page</p>
        </div>
      </div>
    </div>
  );
}
