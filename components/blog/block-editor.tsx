'use client';

import { BlogBlock, BlogSeoMeta, BLOCK_TYPES, createBlock, getDefaultContentForType } from '@/components/blog/lib/block-types';
import { BlockCanvas } from '@/components/blog/block-canvas';
import { BlockInserter } from '@/components/blog/block-inserter';
import { BlockSettings } from '@/components/blog/block-settings';
import { MediaLibrary } from '@/components/blog/media-library';
import { SEOPanel } from '@/components/blog/seo-panel';
import { Button, Input, Textarea, Select } from '@/components/ui';
import { Plus, Save, Eye, ArrowLeft, Image, Maximize, Palette } from 'lucide-react';

interface BlockEditorProps {
  initialBlocks?: BlogBlock[];
  initialSeoMeta?: BlogSeoMeta;
  initialTitle?: string;
  initialSummary?: string;
  initialAuthor?: string;
  initialStatus?: string;
  initialImage?: string;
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
  const [selectedBlockIndex, setSelectedBlockIndex] = React.useState<number | null>(null);
  const [showInserter, setShowInserter] = React.useState(false);
  const [showMediaLibrary, setShowMediaLibrary] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);
  const [uploadingImage, setUploadingImage] = React.useState(false);

  const selectedBlock = blocks[selectedBlockIndex ?? -1];

  const addBlock = (type: BlockType, order: number) => {
    const newBlock = createBlock(type, order);
    setBlocks((prev) => [...prev, newBlock]);
    setSelectedBlockIndex(prev => prev.length);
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
      if (data.data?.url) setFeaturedImage(data.data.url);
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

  const handleSave = (publish = false) => {
    const blocksWithOrder = blocks.map((b, i) => ({ ...b, order: i }));
    onSave({
      title,
      summary,
      blocks: blocksWithOrder,
      seoMeta,
      author,
      status: publish ? 'published' : status,
      image: featuredImage || undefined,
    });
  };

  const plainText = blocks.reduce((acc, b) => acc + (b.content.text || ''), '');

  return (
    <div className="flex flex-col h-full max-w-[1400px] mx-auto w-full">
      {/* Header */}
      <div className="flex items-center gap-4 px-6 py-4 bg-white border-b border-gray-100">
        <button onClick={onCancel} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            {mode === 'create' ? 'New Blog Post' : 'Edit Blog Post'}
          </h1>
          <p className="text-sm text-gray-500">WordPress-style block editor</p>
        </div>
        <div className="flex items-center gap-3">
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
      </div>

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
          <div className="flex-1 overflow-y-auto p-6 space-y-8">
            {/* Post Details */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Post Details</h3>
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

            {/* Block Settings Panel */}
            {showSettings && selectedBlock && (
              <div className="space-y-1">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Block Settings</h3>
                  <button
                    onClick={() => setShowSettings(false)}
                    className="text-xs text-gray-400 hover:text-[#B28B53] underline"
                  >
                    Close
                  </button>
                </div>
                <BlockSettings block={selectedBlock} onUpdate={updateBlock} onClose={() => setShowSettings(false)} />
              </div>
            )}

            {/* SEO Panel */}
            <SEOPanel seoMeta={seoMeta} onUpdate={setSeoMeta} />
          </div>

          {/* Bottom actions bar */}
          <div className="p-4 border-t border-gray-100 bg-white">
            <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
              <Palette className="w-3 h-3" />
              <span>Design & Layout</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setShowSettings(selectedBlock ? !showSettings : false)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  showSettings ? 'bg-[#B28B53] text-white' : 'bg-white text-gray-600 border border-gray-200'
                }`}
              >
                {showSettings ? 'Hide' : 'Show'} Block Settings
              </button>
              <button
                onClick={() => setShowMediaLibrary(true)}
                className="px-3 py-2 rounded-lg text-sm font-medium bg-white text-gray-600 border border-gray-200 hover:border-[#B28B53] transition-colors"
              >
                <Image className="w-3 h-3 mr-2" /> Media Library
              </button>
            </div>
          </div>
        </div>
      </div>

      {showInserter && <BlockInserter isOpen onClose={() => setShowInserter(false)} onAddBlock={addBlock} />}
      {showMediaLibrary && <MediaLibrary isOpen onClose={() => setShowMediaLibrary(false)} onSelect={handleSelectMedia} />}
    </div>
  );
}
