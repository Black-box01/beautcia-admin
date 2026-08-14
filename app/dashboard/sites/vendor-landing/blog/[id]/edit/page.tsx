'use client';
import { useParams } from 'next/navigation';
import { SiteBlogEditForm } from '../../../../_components/site-blog-form';
export default function Page() {
  const params = useParams();
  return <SiteBlogEditForm siteId="vendor_landing" siteName="Vendor Landing" basePath="/dashboard/sites/vendor-landing" blogId={params.id as string} />;
}
