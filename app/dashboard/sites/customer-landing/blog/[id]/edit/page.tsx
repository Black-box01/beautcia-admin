'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { ArrowLeft } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { BlockEditor } from '@/components/blog/block-editor';

export default function Page() {
  const params = useParams();
  const blogId = params.id as string;
  const queryClient = useQueryClient();
  const router = useRouter();
  const basePath = '/dashboard/sites/customer-landing';
  const siteName = 'Customer Landing';

  const { data: post, isLoading: loadingPost } = useQuery({
    queryKey: ['blog-post', blogId],
    queryFn: async () => {
      const res = await apiClient.get(`/blog/${blogId}`);
      return res.data.data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiClient.put(`/blog/${blogId}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog-posts'] });
      queryClient.invalidateQueries({ queryKey: ['blog-post', blogId] });
      router.push(`${basePath}/blog`);
    },
  });

  const handleSave = (data: any) => {
    updateMutation.mutate(data);
  };

  if (loadingPost) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#B28B53]" />
      </div>
    );
  }

  const blocks = post?.blocks || [];
  const seoMeta = post?.seoMeta || {};

  return (
    <div className="max-w-[1400px] mx-auto w-full">
      <div className="flex items-center gap-4 px-6 py-4 border-b border-gray-100 bg-white">
        <Link href={`${basePath}/blog`} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Edit Blog — {siteName}
          </h1>
          <p className="text-sm text-gray-500 mt-1">Update your blog post content</p>
        </div>
      </div>

      <BlockEditor
        mode="edit"
        initialBlocks={blocks}
        initialSeoMeta={seoMeta}
        initialTitle={post?.title || ''}
        initialSummary={post?.summary || ''}
        initialAuthor={post?.author || 'Beautcia'}
        initialStatus={post?.status || 'draft'}
        initialImage={post?.image || ''}
        initialDesign={post?.design || {}}
        onSave={handleSave}
        onCancel={() => router.push(`${basePath}/blog`)}
        isPending={updateMutation.isPending}
      />
    </div>
  );
}
