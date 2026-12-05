'use client';

import React from 'react';
import { Upload, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { getAuthToken } from '@/lib/api-client';

interface MediaUploadProps {
  /** Comma-separated accept types, e.g. "image/*" or "video/*" */
  accept: string;
  /** Cloudinary resource type */
  resourceType: 'image' | 'video' | 'raw';
  /** Human label, e.g. "Image", "Video", "Audio" */
  kind: string;
  /** Called with the Cloudinary URL after a successful upload */
  onUploaded: (url: string) => void;
}

export function MediaUpload({ accept, resourceType, kind, onUploaded }: MediaUploadProps) {
  const [uploading, setUploading] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const upload = async (file: File) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setDone(false);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('type', 'blog');
      formData.append('resourceType', resourceType);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3006'}/cloudinary/image`,
        {
          method: 'POST',
          body: formData,
          headers: { Authorization: `Bearer ${getAuthToken()}` },
        },
      );
      const data = await res.json().catch(() => ({}));
      const url = data?.data?.url || data?.url;
      if (!res.ok || !url) {
        throw new Error(data?.message || `Upload failed (${res.status})`);
      }
      onUploaded(url);
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch (err: any) {
      const msg =
        err?.message === 'Failed to fetch'
          ? 'Could not reach the server. Make sure the backend is running.'
          : err?.message || 'Upload failed.';
      setError(Array.isArray(msg) ? msg.join(', ') : String(msg));
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) upload(file);
  };

  return (
    <div className="space-y-1.5">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center w-full rounded-xl border-2 border-dashed px-4 py-5 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-[#B28B53] bg-[#B28B53]/10'
            : 'border-[#d2c4b5]/50 hover:border-[#B28B53]/50 hover:bg-[#B28B53]/5'
        }`}
      >
        <input
          type="file"
          accept={accept}
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = '';
          }}
        />
        {uploading ? (
          <Loader2 className="w-5 h-5 text-[#B28B53] mb-1 animate-spin" />
        ) : done ? (
          <CheckCircle className="w-5 h-5 text-emerald-600 mb-1" />
        ) : (
          <Upload className="w-5 h-5 text-gray-400 mb-1" />
        )}
        <span className="text-sm font-medium text-gray-700">
          {uploading
            ? `Uploading ${kind.toLowerCase()}...`
            : done
            ? `${kind} uploaded`
            : `Choose a ${kind.toLowerCase()} or drag & drop`}
        </span>
        <span className="text-xs text-gray-400 mt-0.5">
          Uploaded to Cloudinary &middot; or paste a URL below
        </span>
      </label>
      {error && (
        <p className="flex items-center gap-1.5 text-xs text-red-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
