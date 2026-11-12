'use client';

import React from 'react';

import { BlogBlock, BlogSeoMeta, BLOCK_TYPES, createBlock, getDefaultContentForType } from '@/components/blog/lib/block-types';
import { BlockCanvas } from '@/components/blog/block-canvas';
import { BlockInserter } from '@/components/blog/block-inserter';
import { BlockSettings } from '@/components/blog/block-settings';
import { MediaLibrary } from '@/components/blog/media-library';
import { SEOPanel } from '@/components/blog/seo-panel';
import { DesignPanel } from '@/components/blog/design-panel';
import { BlogPreview } from '@/components/blog/blog-preview';
import { Button, Input, Textarea, Select } from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { Plus, Save, Eye, Image, Maximize, Palette, BarChart3, AlertTriangle, CheckCircle, X, Info } from 'lucide-react';

interface SEOScore {
  overall: number;
  seo: { score: number; passed: boolean; recommendations: string[]; details?: any };
  aeo: { score: number; passed: boolean; recommendations: string[]; details?: any };
  geo: { score: number; passed: boolean; recommendations: string[]; details?: any };
  gsc: { score: number; passed: boolean; recommendations: string[]; details?: any };
  recommendations: string[];
}

interface BlockEditorProps {
  initialBlocks?: BlogBlock[];
  initialSeoMeta?: BlogSeoMeta;
  initialTitle?: string;
  initialSummary?: string;
  initialAuthor?: string;
  initialStatus?: string;
  initialImage?: string;
  initialDesign?: any;
  onSave: (data: any) => void;
  onCancel: () => void;
  isPending?: boolean;
  mode: 'create' | 'edit';
}

export function BlockEditor({
  initialBlocks = [],
  initialSeoMeta = {},
  initialTitle = '',
  initialSummary = '',
  initialAuthor = 'Beautcia',
  initialStatus = 'draft',
  initialImage = '',
  initialDesign = {},
  onSave,
  onCancel,
  isPending = false,
  mode = 'create',
}: BlockEditorProps) {
  const [blocks, setBlocks] = React.useState<BlogBlock[]>(initialBlocks.length > 0 ? initialBlocks : [createBlock('paragraph', 0)]);
  const [seoMeta, setSeoMeta] = React.useState<BlogSeoMeta>({ ...initialSeoMeta });
  const [title, setTitle] = React.useState(initialTitle);
  const [summary, setSummary] = React.useState(initialSummary);
  const [author, setAuthor] = React.useState(initialAuthor);
  const [status, setStatus] = React.useState(initialStatus);
  const [featuredImage, setFeaturedImage] = React.useState(initialImage);
  const [design, setDesign] = React.useState<Record<string, any>>({ ...initialDesign });
  const [showDesign, setShowDesign] = React.useState(false);
  const [selectedBlockIndex, setSelectedBlockIndex] = React.useState<number | null>(null);
  const [showInserter, setShowInserter] = React.useState(false);
  const [showMediaLibrary, setShowMediaLibrary] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);
  const [showSEOScore, setShowSEOScore] = React.useState(false);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [seoScore, setSeoScore] = React.useState<SEOScore | null>(null);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [analyzeError, setAnalyzeError] = React.useState<string | null>(null);
  const [showPreview, setShowPreview] = React.useState(false);

  const selectedBlock = blocks[selectedBlockIndex ?? -1];

  const addBlock = (type: (typeof BLOCK_TYPES)[number]['type'], order: number) => {
    const newBlock = createBlock(type, order);
    setBlocks((prev) => [...prev, newBlock]);
    setSelectedBlockIndex(blocks.length);
  };

  const updateBlock = (index: number, updatedBlock: BlogBlock) => {
    setBlocks((prev) => {
      const next = [...prev];
      next[index] = updatedBlock;
      return next;
    });
  };

  const removeBlock = (index: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== index));
    setSelectedBlockIndex(null);
  };

  const moveBlock = (fromIndex: number, toIndex: number) => {
    setBlocks((prev) => {
      const next = [...prev];
      const [removed] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, removed);
      return next;
    });
    setSelectedBlockIndex(toIndex);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('type', 'blog');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3006'}/cloudinary/image`, {
        method: 'POST',
        body: formData,
        headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
      });
      const data = await res.json();
      const url = data?.data?.url || data?.url;
      if (url) setFeaturedImage(url);
    } catch (err) {
      console.error('Upload failed:', err);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSelectMedia = (media: any) => {
    if (media.fileType === 'image') setFeaturedImage(media.url);
    setShowMediaLibrary(false);
  };

  const analyzeSEO = async () => {
    const blocksWithOrder = blocks.map((b, i) => ({ ...b, order: i }));
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const res = await apiClient.post('/blog/analyze', {
        blocks: blocksWithOrder,
        // Send SEO fields both flattened (top-level) and nested; the post
        // title/summary are used as fallbacks for meta title/description.
        ...seoMeta,
        metaTitle: seoMeta.metaTitle || title,
        metaDescription: seoMeta.metaDescription || summary,
        noIndex: seoMeta.noIndex === true,
        seoMeta,
        title,
        summary,
        author,
      });
      const data = res.data;
      if (data.data) {
        setSeoScore(data.data);
        setShowSEOScore(true);
      } else {
        setAnalyzeError('The server returned no analysis data.');
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error'
          ? 'Could not reach the server. Make sure the backend is running on ' +
            (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3006') +
            '.'
          : err?.message || 'SEO analysis failed.');
      setAnalyzeError(Array.isArray(msg) ? msg.join(', ') : String(msg));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = (publish = false) => {
    if (publish && seoScore && seoScore.overall < 60) {
      if (!window.confirm(`Your SEO score is ${seoScore.overall}/100. Publishing with a low score may hurt rankings. Publish anyway?`)) {
        setShowSEOScore(true);
        return;
      }
    }
    const blocksWithOrder = blocks.map((b, i) => ({ ...b, order: i }));
    onSave({
      title,
      summary,
      blocks: blocksWithOrder,
      seoMeta,
      author,
      status: publish ? 'published' : status,
      image: featuredImage || undefined,
      design,
    });
  };

  const plainText = blocks.reduce((acc, b) => acc + (b.content.text || ''), '');
  const scoreColor = (score: number) => (score >= 80 ? 'text-emerald-600' : score >= 60 ? 'text-amber-600' : 'text-red-600');
  const scoreBg = (score: number) => (score >= 80 ? 'bg-emerald-50' : score >= 60 ? 'bg-amber-50' : 'bg-red-50');

  return (
    <div className="flex flex-col h-full max-w-[1400px] mx-auto w-full">
      {/* Toolbar */}
      <div className="flex items-center justify-end gap-3 px-6 py-4 bg-white border-b border-gray-100">
        <Button
          variant="outline"
          onClick={() => setShowPreview(true)}
          className="text-gray-700 border-[#d2c4b5]/50"
        >
          <Eye className="w-4 h-4 mr-2" />
          Preview
        </Button>
        <Button
          variant="outline"
          onClick={analyzeSEO}
          disabled={isPending || analyzing}
          className="text-[#B28B53] border-[#B28B53]/30 hover:bg-[#B28B53]/5"
        >
          <BarChart3 className="w-4 h-4 mr-2" />
          {analyzing ? 'Analyzing...' : 'Analyze SEO'}
        </Button>
        <Button
          variant="outline"
          onClick={() => handleSave(false)}
          disabled={isPending}
          className="text-gray-700 border-[#d2c4b5]/50"
        >
          <Save className="w-4 h-4 mr-2" />
          {isPending ? 'Saving...' : 'Save Draft'}
        </Button>
        <Button
          onClick={() => handleSave(true)}
          disabled={isPending}
          className="bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white shadow-lg shadow-[#B28B53]/20"
        >
          <Eye className="w-4 h-4 mr-2" />
          {isPending ? 'Publishing...' : 'Publish'}
        </Button>
      </div>

      {/* Analyze error */}
      {analyzeError && (
        <div className="flex items-start gap-2 px-6 py-3 bg-red-50 border-b border-red-100 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{analyzeError}</span>
        </div>
      )}

      {/* SEO Score Alert */}
      {seoScore && (
        <div className="px-6 py-3 bg-gradient-to-r from-[#B28B53]/10 to-[#9A7540]/10 border border-[#B28B53]/20 flex items-center gap-3">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${scoreBg(seoScore.overall)}`}>
            <span className={`text-xs font-bold ${scoreColor(seoScore.overall)}`}>{seoScore.overall}</span>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">SEO Score: {seoScore.overall}/100</p>
            <p className="text-xs text-gray-500">
              SEO {seoScore.seo.score} • AEO {seoScore.aeo.score} • GEO {seoScore.geo.score} • GSC {seoScore.gsc.score}
            </p>
          </div>
          <button
            onClick={() => setShowSEOScore(true)}
            className="text-xs text-[#B28B53] underline hover:text-[#B28B53]"
          >
            View Details
          </button>
        </div>
      )}

      {/* Main Editor */}
      <div className="flex-1 overflow-hidden flex">
        {/* Left: Canvas */}
        <div className="flex-1 min-w-0 border-r border-gray-100 bg-white">
          <div className="flex flex-col h-full">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Content</h2>
                <p className="text-sm text-gray-500">{blocks.length} block{blocks.length !== 1 ? 's' : ''} • ~{Math.ceil(plainText.split(/\s+/).filter(Boolean).length / 200)} min read</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowInserter(true)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-[#B28B53]/5 hover:border-[#B28B53]/30 text-[#B28B53] text-sm font-medium transition-colors"
                >
                  <Plus className="w-4 h-4" /> Add Block
                </button>
                <button
                  onClick={() => setShowMediaLibrary(true)}
                  className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-[#B28B53]/5 hover:border-[#B28B53]/30 text-[#B28B53] transition-colors"
                  title="Media Library"
                >
                  <Image className="w-4 h-4" />
                </button>
              </div>
            </div>
            <BlockCanvas
              blocks={blocks}
              onUpdate={updateBlock}
              onRemove={removeBlock}
              onMove={moveBlock}
              onSelect={setSelectedBlockIndex}
              selectedIndex={selectedBlockIndex}
            />
          </div>
        </div>

        {/* Right: Settings & SEO Panel */}
        <div className="w-[420px] border-l border-gray-100 bg-gray-50 flex flex-col">
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Quick guide */}
            <div className="p-4 rounded-xl bg-[#B28B53]/5 border border-[#B28B53]/20">
              <div className="flex items-center gap-2 mb-2">
                <Info className="w-4 h-4 text-[#B28B53]" />
                <h3 className="text-sm font-bold text-gray-900">How to build your post</h3>
              </div>
              <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside leading-relaxed">
                <li>Fill in <b>Post Details</b> (title, summary, author, featured image).</li>
                <li>Add content with blocks in the canvas — drag the grip to reorder.</li>
                <li>Click a block, then open <b>Block Settings</b> to style it.</li>
                <li>Open <b>Design &amp; Layout</b> to set the overall template, fonts &amp; colours.</li>
                <li>Complete <b>SEO Settings</b>, then click <b>Analyze SEO</b> in the top bar and fix any issues.</li>
                <li>Click <b>Preview</b> to review, then <b>Save Draft</b> or <b>Publish</b>.</li>
              </ol>
            </div>

            {/* Layout & Style: Block Settings + Design */}
            <div className="space-y-3">
              <div>
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Layout &amp; Style</h3>
                <p className="text-xs text-gray-400 mt-1">Style the selected block, or set the overall look of the post.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    if (selectedBlock) {
                      setShowSettings(!showSettings);
                    } else if (blocks.length > 0) {
                      setSelectedBlockIndex(0);
                      setShowSettings(true);
                    }
                  }}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    showSettings ? 'bg-[#B28B53] text-white' : 'bg-white text-gray-600 border border-gray-200'
                  }`}
                >
                  {showSettings ? 'Hide' : 'Show'} Block Settings
                </button>
                <button
                  onClick={() => setShowDesign(!showDesign)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    showDesign ? 'bg-[#B28B53] text-white' : 'bg-white text-gray-600 border border-gray-200'
                  }`}
                >
                  {showDesign ? 'Hide' : 'Show'} Design
                </button>
              </div>
              <p className="text-xs text-gray-400">
                {selectedBlock
                  ? `Editing the "${selectedBlock.type}" block.`
                  : 'Tip: click a block in the canvas to edit its settings.'}
              </p>
            </div>

            {/* Block Settings Panel */}
            {showSettings && selectedBlock && (
              <div className="p-4 rounded-xl border border-gray-100 bg-white">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Block Settings</h3>
                  <button
                    onClick={() => setShowSettings(false)}
                    className="text-xs text-gray-400 hover:text-[#B28B53] underline"
                  >
                    Close
                  </button>
                </div>
                <BlockSettings block={selectedBlock} onUpdate={(updatedBlock) => updateBlock(selectedBlockIndex ?? 0, updatedBlock)} onClose={() => setShowSettings(false)} />
              </div>
            )}

            {/* Design Panel */}
            {showDesign && (
              <div className="p-4 rounded-xl border border-gray-100 bg-white">
                <DesignPanel design={design} onUpdate={(updates) => setDesign((prev) => ({ ...prev, ...updates }))} />
              </div>
            )}

            {/* Post Details */}
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Post Details</h3>
                <p className="text-xs text-gray-400 mt-1">Shown in blog listings and at the top of the post. Title and summary are required.</p>
              </div>
              <Input
                label="Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="border-[#d2c4b5]/50 focus:border-[#B28B53]"
              />
              <Textarea
                label="Summary *"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="min-h-[80px] border-[#d2c4b5]/50 focus:border-[#B28B53]"
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Author"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                />
                <Select
                  label="Status"
                  options={['draft', 'published', 'archived'].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Featured Image</label>
                {featuredImage ? (
                  <div className="relative w-full h-48 rounded-xl overflow-hidden border border-[#d2c4b5]/30">
                    <img src={featuredImage} alt="Featured" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setFeaturedImage('')}
                      className="absolute top-2 right-2 p-1 bg-black/50 rounded-full text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-[#d2c4b5]/50 rounded-xl cursor-pointer hover:border-[#B28B53]/50 hover:bg-[#B28B53]/5">
                    <Image className="w-6 h-6 text-gray-400 mb-2" />
                    <span className="text-sm text-gray-500">{uploadingImage ? 'Uploading...' : 'Click to upload featured image'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploadingImage} />
                  </label>
                )}
              </div>
            </div>

            {/* SEO Panel */}
            <div className="space-y-3">
              <p className="text-xs text-gray-400">Controls how your post appears in Google and on social media. Fill these in, then click <b>Analyze SEO</b> in the top bar to score your post and see exactly what to fix.</p>
              <SEOPanel seoMeta={seoMeta} onUpdate={(updates) => setSeoMeta((prev) => ({ ...prev, ...updates }))} />
            </div>
          </div>
        </div>
      </div>

      {/* SEO Score Details Modal */}
      {showSEOScore && seoScore && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowSEOScore(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${scoreBg(seoScore.overall)}`}>
                  <span className={`text-sm font-bold ${scoreColor(seoScore.overall)}`}>{seoScore.overall}</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>SEO Score Details</h3>
                  <p className="text-xs text-gray-500">Overall {seoScore.overall}/100</p>
                </div>
              </div>
              <button
                onClick={() => setShowSEOScore(false)}
                className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-gray-100 bg-white">
                  <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">SEO</p>
                  <p className={`text-2xl font-bold ${scoreColor(seoScore.seo.score)}`}>{seoScore.seo.score}/100</p>
                  {seoScore.seo.passed && (
                    <p className="text-xs text-emerald-600 mt-1"><CheckCircle className="w-3 h-3 mr-1 inline" /> Passed</p>
                  )}
                </div>
                <div className="p-4 rounded-xl border border-gray-100 bg-white">
                  <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">AEO</p>
                  <p className={`text-2xl font-bold ${scoreColor(seoScore.aeo.score)}`}>{seoScore.aeo.score}/100</p>
                  {seoScore.aeo.passed && (
                    <p className="text-xs text-emerald-600 mt-1"><CheckCircle className="w-3 h-3 mr-1 inline" /> Passed</p>
                  )}
                </div>
                <div className="p-4 rounded-xl border border-gray-100 bg-white">
                  <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">GEO</p>
                  <p className={`text-2xl font-bold ${scoreColor(seoScore.geo.score)}`}>{seoScore.geo.score}/100</p>
                  {seoScore.geo.passed && (
                    <p className="text-xs text-emerald-600 mt-1"><CheckCircle className="w-3 h-3 mr-1 inline" /> Passed</p>
                  )}
                </div>
                <div className="p-4 rounded-xl border border-gray-100 bg-white">
                  <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">GSC</p>
                  <p className={`text-2xl font-bold ${scoreColor(seoScore.gsc.score)}`}>{seoScore.gsc.score}/100</p>
                  {seoScore.gsc.passed && (
                    <p className="text-xs text-emerald-600 mt-1"><CheckCircle className="w-3 h-3 mr-1 inline" /> Passed</p>
                  )}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-gray-100 bg-gray-50">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Recommendations</h4>
                {seoScore.recommendations.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm text-emerald-600">
                    <CheckCircle className="w-4 h-4" />
                    <p>All checks passed. Great job!</p>
                  </div>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {seoScore.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle className="w-3 h-3 text-amber-500 mt-0.5 shrink-0" />
                        <p className="text-gray-700">{rec}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showPreview && (
        <BlogPreview
          onClose={() => setShowPreview(false)}
          title={title}
          summary={summary}
          author={author}
          image={featuredImage}
          blocks={blocks}
          seoMeta={seoMeta}
          design={design}
        />
      )}

      {showInserter && <BlockInserter isOpen onClose={() => setShowInserter(false)} onAddBlock={addBlock} />}
      {showMediaLibrary && <MediaLibrary isOpen onClose={() => setShowMediaLibrary(false)} onSelect={handleSelectMedia} />}
    </div>
  );
}
