'use client';

import { Input, Select } from '@/components/ui';
import { Tag, CheckCircle, AlertTriangle, AlertCircle } from 'lucide-react';

interface SEOPanelProps {
  seoMeta: any;
  onUpdate: (updates: Partial<any>) => void;
}

type Tone = 'idle' | 'good' | 'warn' | 'bad';

function lengthStatus(value: string, min: number, max: number): { tone: Tone; message: string } {
  const len = (value || '').length;
  if (len === 0) return { tone: 'idle', message: `Aim for ${min}-${max} characters` };
  if (len < min) return { tone: 'warn', message: `${len} chars — ${min - len} more to reach the minimum` };
  if (len > max) return { tone: 'bad', message: `${len} chars — ${len - max} over the maximum` };
  return { tone: 'good', message: `${len}/${max} chars — looks great` };
}

function urlStatus(value: string): { tone: Tone; message: string } {
  if (!value) return { tone: 'idle', message: 'Add the full URL (https://...)' };
  try {
    const u = new URL(value);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return { tone: 'good', message: 'Valid URL' };
    }
  } catch {
    /* ignore */
  }
  return { tone: 'bad', message: 'Enter a valid URL starting with https://' };
}

const TONE_STYLES: Record<Tone, { text: string; icon: React.ReactNode }> = {
  idle: { text: 'text-gray-400', icon: null },
  good: { text: 'text-emerald-600', icon: <CheckCircle className="w-3.5 h-3.5" /> },
  warn: { text: 'text-amber-600', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  bad: { text: 'text-red-600', icon: <AlertCircle className="w-3.5 h-3.5" /> },
};

function FieldStatus({ status }: { status: { tone: Tone; message: string } }) {
  const s = TONE_STYLES[status.tone];
  return (
    <div className={`flex items-center gap-1.5 text-xs ${s.text}`}>
      {s.icon}
      <span>{status.message}</span>
    </div>
  );
}

export function SEOPanel({ seoMeta, onUpdate }: SEOPanelProps) {
  const titleStatus = lengthStatus(seoMeta.metaTitle || '', 30, 60);
  const descStatus = lengthStatus(seoMeta.metaDescription || '', 120, 160);
  const ogTitleStatus = lengthStatus(seoMeta.ogTitle || '', 40, 70);
  const ogDescStatus = lengthStatus(seoMeta.ogDescription || '', 60, 120);
  const canonicalStatus = urlStatus(seoMeta.canonicalUrl || '');
  const ogImageStatus = urlStatus(seoMeta.ogImage || '');

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-100">
        <Tag className="w-5 h-5 text-[#B28B53]" />
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">SEO Settings</h2>
      </div>
      <div className="p-6 space-y-5">
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Meta Tags</h3>
          <div className="space-y-1.5">
            <Input
              label="Meta Title"
              value={seoMeta.metaTitle || ''}
              onChange={(e) => onUpdate({ metaTitle: e.target.value })}
              placeholder="e.g. How to Choose the Right Skincare Routine"
              maxLength={70}
            />
            <FieldStatus status={titleStatus} />
          </div>
          <div className="space-y-1.5">
            <Input
              label="Meta Description"
              value={seoMeta.metaDescription || ''}
              onChange={(e) => onUpdate({ metaDescription: e.target.value })}
              placeholder="Brief description for search results"
              maxLength={200}
              className="min-h-[80px]"
            />
            <FieldStatus status={descStatus} />
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Open Graph (Social)</h3>
          <div className="space-y-1.5">
            <Input
              label="OG Title"
              value={seoMeta.ogTitle || ''}
              onChange={(e) => onUpdate({ ogTitle: e.target.value })}
              placeholder="Title for Facebook/LinkedIn shares"
              maxLength={90}
            />
            <FieldStatus status={ogTitleStatus} />
          </div>
          <div className="space-y-1.5">
            <Input
              label="OG Description"
              value={seoMeta.ogDescription || ''}
              onChange={(e) => onUpdate({ ogDescription: e.target.value })}
              placeholder="Description for social shares"
              maxLength={180}
              className="min-h-[60px]"
            />
            <FieldStatus status={ogDescStatus} />
          </div>
          <div className="space-y-1.5">
            <Input
              label="OG Image URL"
              value={seoMeta.ogImage || ''}
              onChange={(e) => onUpdate({ ogImage: e.target.value })}
              placeholder="https://example.com/og-image.jpg"
            />
            <FieldStatus status={ogImageStatus} />
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Advanced</h3>
          <div className="space-y-1.5">
            <Input
              label="Canonical URL"
              value={seoMeta.canonicalUrl || ''}
              onChange={(e) => onUpdate({ canonicalUrl: e.target.value })}
              placeholder="https://example.com/blog/slug"
            />
            <FieldStatus status={canonicalStatus} />
          </div>
          <Select
            label="Schema Type"
            options={['BlogPosting', 'Article', 'HowTo', 'FAQPage'].map((v) => ({ value: v, label: v }))}
            value={seoMeta.schemaType || 'BlogPosting'}
            onChange={(e) => onUpdate({ schemaType: e.target.value })}
          />
          <div className="flex items-center gap-3">
            <input
              id="noindex"
              type="checkbox"
              checked={seoMeta.noIndex === true}
              onChange={(e) => onUpdate({ noIndex: e.target.checked })}
              className="w-4 h-4 rounded border-gray-300 text-[#B28B53] focus:ring-[#B28B53]"
            />
            <label htmlFor="noindex" className="text-sm text-gray-600">No Index (hide from search engines)</label>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-gray-100 bg-gray-50">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-500 uppercase">Preview</span>
            <span className="text-xs text-gray-400">Google Search</span>
          </div>
          <div className="bg-white p-4 rounded border border-gray-100 max-w-md">
            <a href="#" className="text-[#B28B53] text-sm font-medium hover:underline truncate block mb-1">
              {seoMeta.canonicalUrl || 'example.com/blog/post-slug'}
            </a>
            <h3 className="text-lg font-bold text-gray-900 mb-1 truncate" style={{ WebkitLineClamp: 1, display: '-webkit-box', overflow: 'hidden' }}>
              {seoMeta.metaTitle || 'Blog Post Title'}
            </h3>
            <p className="text-sm text-gray-600 mb-2 line-clamp-2" style={{ display: '-webkit-box', WebkitLineClamp: 2, overflow: 'hidden' }}>
              {seoMeta.metaDescription || 'Meta description preview...'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
