'use client';

import { useState, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Upload, Copy, ExternalLink, Image as ImageIcon, Check } from 'lucide-react';

interface UploadedImage {
  url: string;
  public_id: string;
}

export default function MediaPage() {
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const results: UploadedImage[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('image', file);
        formData.append('type', 'blog');
        const res = await apiClient.post('/cloudinary/image', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        results.push({ url: res.data.url, public_id: res.data.public_id });
      }
      return results;
    },
    onSuccess: (results) => {
      setImages((prev) => [...results, ...prev]);
      setUploading(false);
    },
    onError: () => {
      setUploading(false);
    },
  });

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    uploadMutation.mutate(files);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Media Library
          </h1>
          <p className="text-sm text-gray-500 mt-1">Upload and manage images for your website content</p>
        </div>
        <Button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="bg-gradient-to-r from-[#B28B53] to-[#9A7540] hover:from-[#9A7540] hover:to-[#795825] text-white border-0 shadow-lg shadow-[#B28B53]/20"
        >
          <Upload className="w-4 h-4 mr-2" />
          {uploading ? 'Uploading...' : 'Upload Images'}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleUpload}
        />
      </div>

      {/* Upload Area */}
      <div
        onClick={() => fileInputRef.current?.click()}
        className="bg-white rounded-xl border-2 border-dashed border-[#d2c4b5]/40 p-8 text-center cursor-pointer hover:border-[#B28B53]/50 hover:bg-[#B28B53]/5 transition-colors"
      >
        <Upload className="w-10 h-10 text-[#B28B53]/50 mx-auto mb-3" />
        <p className="text-sm text-gray-600 font-medium">
          {uploading ? 'Uploading images...' : 'Click to upload or drag and drop'}
        </p>
        <p className="text-xs text-gray-400 mt-1">PNG, JPG, GIF up to 10MB each</p>
      </div>

      {/* Images Grid */}
      {images.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 text-center py-16">
          <ImageIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No images uploaded yet</p>
          <p className="text-gray-400 text-sm mt-1">Upload images to use in your blog posts and testimonials</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {images.map((img, index) => (
            <div
              key={img.public_id || index}
              className="bg-white rounded-xl border border-[#d2c4b5]/30 overflow-hidden group hover:shadow-md transition-shadow"
            >
              <div className="aspect-square relative overflow-hidden">
                <img src={img.url} alt="" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                  <button
                    onClick={() => copyToClipboard(img.url)}
                    className="p-2 bg-white rounded-lg shadow-md hover:bg-gray-100 transition-colors"
                    title="Copy URL"
                  >
                    {copiedUrl === img.url ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Copy className="w-4 h-4 text-gray-700" />
                    )}
                  </button>
                  <a
                    href={img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 bg-white rounded-lg shadow-md hover:bg-gray-100 transition-colors"
                    title="Open in new tab"
                  >
                    <ExternalLink className="w-4 h-4 text-gray-700" />
                  </a>
                </div>
              </div>
              <div className="p-2">
                <p className="text-[10px] text-gray-400 truncate">{img.public_id || 'Uploaded image'}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
