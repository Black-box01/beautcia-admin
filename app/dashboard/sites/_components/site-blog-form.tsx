'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Upload, X, Save, Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export function SiteBlogNewForm({ siteId, siteName, basePath }: { siteId: string; siteName: string; basePath: string }) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [author, setAuthor] = useState('Beautcia');
  const [status, setStatus] = useState('draft');
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiClient.post('/blog', { ...data, siteId });
      return res.data;
    },
    onSuccess: () => {
      router.push(`${basePath}/blog`);
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('type', 'blog');
      const res = await apiClient.post('/cloudinary/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImage(res.data.url);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent, publish = false) => {
    e.preventDefault();
    createMutation.mutate({ title, summary, content, author, status: publish ? 'published' : status, image: image || undefined });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link href={`${basePath}/blog`} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            New Blog — {siteName}
          </h1>
          <p className="text-sm text-gray-500 mt-1">Create a new blog post for {siteName}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-6 space-y-5">
          <h2 className="text-lg font-semibold text-gray-900 border-b border-[#d2c4b5]/20 pb-3">Post Details</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter blog post title" required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Summary *</label>
            <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Brief summary of the blog post" required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20 min-h-[80px]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Content *</label>
            <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write your blog post content here (HTML supported)" required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20 min-h-[300px] font-mono text-sm" />
            <p className="text-xs text-gray-400 mt-1">HTML tags are supported for formatting</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-6 space-y-5">
          <h2 className="text-lg font-semibold text-gray-900 border-b border-[#d2c4b5]/20 pb-3">Settings</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Author</label>
            <Input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Author name" className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 border border-[#d2c4b5]/50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#B28B53]/20 focus:border-[#B28B53] bg-white text-gray-700">
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Featured Image</label>
            {image ? (
              <div className="relative w-full h-48 rounded-lg overflow-hidden border border-[#d2c4b5]/30">
                <img src={image} alt="Featured" className="w-full h-full object-cover" />
                <button type="button" onClick={() => setImage('')} className="absolute top-2 right-2 p-1.5 bg-black/50 rounded-full text-white hover:bg-black/70 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-[#d2c4b5]/50 rounded-lg cursor-pointer hover:border-[#B28B53]/50 hover:bg-[#B28B53]/5 transition-colors">
                <Upload className="w-8 h-8 text-gray-400 mb-2" />
                <span className="text-sm text-gray-500">{uploading ? 'Uploading...' : 'Click to upload image'}</span>
                <span className="text-xs text-gray-400 mt-1">PNG, JPG up to 10MB</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
              </label>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 justify-end">
          <Link href={`${basePath}/blog`}>
            <Button variant="outline" className="border-[#d2c4b5]/50 text-gray-700 hover:bg-gray-50">Cancel</Button>
          </Link>
          <Button type="submit" disabled={createMutation.isPending} className="bg-gray-100 text-gray-700 hover:bg-gray-200 border border-[#d2c4b5]/50" onClick={(e) => handleSubmit(e, false)}>
            <Save className="w-4 h-4 mr-2" />
            {createMutation.isPending ? 'Saving...' : 'Save as Draft'}
          </Button>
          <Button type="submit" disabled={createMutation.isPending} className="bg-gradient-to-r from-[#B28B53] to-[#9A7540] hover:from-[#9A7540] hover:to-[#795825] text-white border-0 shadow-lg shadow-[#B28B53]/20" onClick={(e) => handleSubmit(e, true)}>
            <Eye className="w-4 h-4 mr-2" />
            {createMutation.isPending ? 'Publishing...' : 'Publish'}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function SiteBlogEditForm({ siteId, siteName, basePath, blogId }: { siteId: string; siteName: string; basePath: string; blogId: string }) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [author, setAuthor] = useState('Beautcia');
  const [status, setStatus] = useState('draft');
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const { data: post, isLoading: loadingPost } = useQuery({
    queryKey: ['blog-post', blogId],
    queryFn: async () => {
      const res = await apiClient.get(`/blog/${blogId}`);
      return res.data.data;
    },
  });

  useEffect(() => {
    if (post) {
      setTitle(post.title || '');
      setSummary(post.summary || '');
      setContent(post.content || '');
      setAuthor(post.author || 'Beautcia');
      setStatus(post.status || 'draft');
      setImage(post.image || '');
    }
  }, [post]);

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiClient.put(`/blog/${blogId}`, data);
      return res.data;
    },
    onSuccess: () => {
      router.push(`${basePath}/blog`);
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('type', 'blog');
      const res = await apiClient.post('/cloudinary/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImage(res.data.url);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent, publish = false) => {
    e.preventDefault();
    const data: any = { title, summary, content, author, status: publish ? 'published' : status };
    if (image) data.image = image;
    updateMutation.mutate(data);
  };

  if (loadingPost) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#B28B53]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link href={`${basePath}/blog`} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Edit Blog — {siteName}
          </h1>
          <p className="text-sm text-gray-500 mt-1">Update blog post for {siteName}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-6 space-y-5">
          <h2 className="text-lg font-semibold text-gray-900 border-b border-[#d2c4b5]/20 pb-3">Post Details</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter blog post title" required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Summary *</label>
            <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Brief summary of the blog post" required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20 min-h-[80px]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Content *</label>
            <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write your blog post content here (HTML supported)" required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20 min-h-[300px] font-mono text-sm" />
            <p className="text-xs text-gray-400 mt-1">HTML tags are supported for formatting</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 p-6 space-y-5">
          <h2 className="text-lg font-semibold text-gray-900 border-b border-[#d2c4b5]/20 pb-3">Settings</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Author</label>
            <Input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Author name" className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 border border-[#d2c4b5]/50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#B28B53]/20 focus:border-[#B28B53] bg-white text-gray-700">
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Featured Image</label>
            {image ? (
              <div className="relative w-full h-48 rounded-lg overflow-hidden border border-[#d2c4b5]/30">
                <img src={image} alt="Featured" className="w-full h-full object-cover" />
                <button type="button" onClick={() => setImage('')} className="absolute top-2 right-2 p-1.5 bg-black/50 rounded-full text-white hover:bg-black/70 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-[#d2c4b5]/50 rounded-lg cursor-pointer hover:border-[#B28B53]/50 hover:bg-[#B28B53]/5 transition-colors">
                <Upload className="w-8 h-8 text-gray-400 mb-2" />
                <span className="text-sm text-gray-500">{uploading ? 'Uploading...' : 'Click to upload image'}</span>
                <span className="text-xs text-gray-400 mt-1">PNG, JPG up to 10MB</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
              </label>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 justify-end">
          <Link href={`${basePath}/blog`}>
            <Button variant="outline" className="border-[#d2c4b5]/50 text-gray-700 hover:bg-gray-50">Cancel</Button>
          </Link>
          <Button type="submit" disabled={updateMutation.isPending} className="bg-gray-100 text-gray-700 hover:bg-gray-200 border border-[#d2c4b5]/50" onClick={(e) => handleSubmit(e, false)}>
            <Save className="w-4 h-4 mr-2" />
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
          <Button type="submit" disabled={updateMutation.isPending} className="bg-gradient-to-r from-[#B28B53] to-[#9A7540] hover:from-[#9A7540] hover:to-[#795825] text-white border-0 shadow-lg shadow-[#B28B53]/20" onClick={(e) => handleSubmit(e, true)}>
            <Eye className="w-4 h-4 mr-2" />
            {updateMutation.isPending ? 'Publishing...' : 'Publish'}
          </Button>
        </div>
      </form>
    </div>
  );
}
