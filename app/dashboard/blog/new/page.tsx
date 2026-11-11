'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BlockEditor } from '@/components/blog/block-editor';

export default function NewBlogPage() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiClient.post('/blog', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog-posts'] });
      router.push('/dashboard/blog');
    },
  });

  const handleSave = (data: any) => {
    createMutation.mutate(data);
  };

  return (
    <div className="max-w-[1400px] mx-auto w-full">
      <div className="flex items-center gap-4 px-6 py-4 border-b border-gray-100 bg-white">
        <Link href="/dashboard/blog" className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            New Blog Post
          </h1>
          <p className="text-sm text-gray-500 mt-1">Create a new blog post with block editor</p>
        </div>
      </div>

      <BlockEditor
        mode="create"
        onSave={handleSave}
        onCancel={() => router.push('/dashboard/blog')}
        isPending={createMutation.isPending}
      />
    </div>
  );
}
