'use client';
import { useParams } from 'next/navigation';
import { SiteBlogEditForm } from '../../../../_components/site-blog-form';
export default function Page() {
  const params = useParams();
  return <SiteBlogEditForm siteId="main_website" siteName="Main Website" basePath="/dashboard/sites/main-website" blogId={params.id as string} />;
}
