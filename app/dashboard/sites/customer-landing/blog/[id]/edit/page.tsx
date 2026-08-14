'use client';
import { useParams } from 'next/navigation';
import { SiteBlogEditForm } from '../../../../_components/site-blog-form';
export default function Page() {
  const params = useParams();
  return <SiteBlogEditForm siteId="customer_landing" siteName="Customer Landing" basePath="/dashboard/sites/customer-landing" blogId={params.id as string} />;
}
