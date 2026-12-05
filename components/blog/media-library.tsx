'use client';

import React from 'react';

import { Input, Button } from '@/components/ui';
import { Search, Upload, Image as ImageIcon, X } from 'lucide-react';
import { getAuthToken } from '@/lib/api-client';

interface MediaItem {
  id: string;
  url: string;
  altText: string;
  fileType: 'image' | 'video' | 'audio';
  uploadedAt: string;
}

interface MediaLibraryProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (media: MediaItem) => void;
}

export function MediaLibrary({ isOpen, onClose, onSelect }: MediaLibraryProps) {
  if (!isOpen) return null;

  const [search, setSearch] = React.useState('');
  const [media, setMedia] = React.useState<MediaItem[]>([
    { id: '1', url: 'https://images.unsplash.com/photo-1493976040374-85c877967a1e?w=400', altText: 'Beauty salon interior', fileType: 'image', uploadedAt: '2026-01-15' },
    { id: '2', url: 'https://images.unsplash.com/photo-1522337360788-3843df99c0f1?w=400', altText: 'Makeup brushes', fileType: 'image', uploadedAt: '2026-02-03' },
    { id: '3', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400', altText: 'Spa treatment', fileType: 'image', uploadedAt: '2026-03-10' },
  ]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);
    formData.append('type', 'blog');

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3006'}/cloudinary/image`, {
        method: 'POST',
        body: formData,
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      const data = await res.json();
      const url = data?.data?.url || data?.url;
      if (url) {
        setMedia((prev) => [
          { id: Date.now().toString(), url, altText: file.name, fileType: 'image', uploadedAt: new Date().toISOString() },
          ...prev,
        ]);
      }
    } catch (err) {
      console.error('Upload failed:', err);
    }
  };

  const filtered = media.filter((m) => m.altText.toLowerCase().includes(search.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col border border-gray-100">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">Media Library</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-[#B28B53] p-1 rounded hover:bg-gray-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 flex-1 overflow-y-auto">
          <div className="flex gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search media..."
                className="pl-9"
              />
            </div>
            <label className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl cursor-pointer bg-white hover:border-[#B28B53]">
              <Upload className="w-4 h-4" />
              <span className="text-sm text-[#B28B53] font-medium">Upload</span>
              <input type="file" accept="image/*,video/*,audio/*" className="hidden" onChange={handleUpload} />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="relative group rounded-xl border border-gray-100 overflow-hidden cursor-pointer hover:border-[#B28B53]/50 transition-colors"
                onClick={() => {
                  onSelect(item);
                  onClose();
                }}
              >
                {item.fileType === 'image' ? (
                  <img src={item.url} alt={item.altText} className="w-full h-32 object-cover" />
                ) : (
                  <div className="w-full h-32 bg-gray-100 flex items-center justify-center">
                    <ImageIcon className="w-8 h-8 text-gray-400" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#B28B53]">
                    <X className="w-4 h-4" />
                  </div>
                </div>
                <div className="p-2">
                  <p className="text-xs text-gray-600 truncate" title={item.altText}>{item.altText}</p>
                  <p className="text-[10px] text-gray-400">{item.fileType}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
