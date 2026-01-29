'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { RefreshCw, Star } from 'lucide-react';

interface Review {
  id: string;
  rating: number;
  comment?: string;
  timestamp: string;
  clientId: string;
  businessId: string;
  serviceId?: string;
  clientName?: string;
  clientEmail?: string;
  businessName?: string;
  businessEmail?: string;
  businessPhone?: string;
  serviceName?: string;
  client?: { name: string; email?: string };
  business?: { name: string; email?: string; phone?: string };
  service?: { name: string };
}

interface GroupedReviews {
  businessId: string;
  businessName: string;
  businessEmail?: string;
  businessPhone?: string;
  reviews: Review[];
  averageRating: number;
}

export default function ReviewsPage() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedBusinesses, setExpandedBusinesses] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();

  const { data: reviews = [], isLoading, refetch } = useQuery({
    queryKey: ['reviews-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/reviews');
      return response.data;
    },
  });

  // Group reviews by business
  const groupedReviews: GroupedReviews[] = reviews.reduce((acc: GroupedReviews[], review: Review) => {
    const existingBusiness = acc.find(g => g.businessId === review.businessId);
    if (existingBusiness) {
      existingBusiness.reviews.push(review);
    } else {
      acc.push({
        businessId: review.businessId,
        businessName: review.business?.name || review.businessName || 'Unknown Business',
        businessEmail: review.business?.email || review.businessEmail,
        businessPhone: review.business?.phone || review.businessPhone,
        reviews: [review],
        averageRating: 0, // Will calculate below
      });
    }
    return acc;
  }, []);

  // Calculate average rating for each business
  groupedReviews.forEach(group => {
    const totalRating = group.reviews.reduce((sum, review) => sum + review.rating, 0);
    group.averageRating = totalRating / group.reviews.length;
  });

  const toggleBusiness = (businessId: string) => {
    setExpandedBusinesses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(businessId)) {
        newSet.delete(businessId);
      } else {
        newSet.add(businessId);
      }
      return newSet;
    });
  };

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['reviews-admin'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing reviews:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/reviews/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews-admin'] });
    },
  });

  const handleDelete = async (review: Review) => {
    if (confirm('Are you sure you want to delete this review?')) {
      deleteMutation.mutate(review.id);
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className={`w-4 h-4 ${i < rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
        ))}
      </div>
    );
  };

  const columns: Column<Review>[] = [
    { key: 'client', label: 'Client', render: (r) => r.client?.name || 'N/A' },
    { key: 'business', label: 'Business', render: (r) => r.business?.name || 'N/A' },
    { key: 'service', label: 'Service', render: (r) => r.service?.name || 'General' },
    {
      key: 'rating',
      label: 'Rating',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className={`w-4 h-4 ${i < r.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
          ))}
          <span className="ml-2 text-sm text-gray-600">({r.rating})</span>
        </div>
      ),
    },
    {
      key: 'comment',
      label: 'Comment',
      render: (r) => r.comment ? (r.comment.slice(0, 50) + (r.comment.length > 50 ? '...' : '')) : 'No comment',
    },
    { key: 'timestamp', label: 'Date', sortable: true, render: (r) => formatDate(r.timestamp) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Reviews Management</h1>
          <p className="text-gray-600 mt-1">
            Monitor all customer reviews - {reviews.length} reviews across {groupedReviews.length} businesses
          </p>
        </div>
        <Button 
          variant="secondary" 
          onClick={handleRefresh}
          disabled={isRefreshing || isLoading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
          {isRefreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-8 text-gray-500">Loading...</div>
        ) : groupedReviews.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No reviews found</div>
        ) : (
          groupedReviews.map((group) => (
            <div key={group.businessId} className="bg-white rounded-lg shadow overflow-hidden">
              {/* Business Header */}
              <div 
                className="bg-purple-50 px-6 py-4 cursor-pointer hover:bg-purple-100 transition-colors flex items-center justify-between"
                onClick={() => toggleBusiness(group.businessId)}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-semibold text-gray-900">{group.businessName}</h3>
                    <span className="px-3 py-1 text-sm font-medium bg-purple-200 text-purple-800 rounded-full">
                      {group.reviews.length} review{group.reviews.length !== 1 ? 's' : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      {renderStars(Math.round(group.averageRating))}
                      <span className="text-sm font-medium text-gray-700">
                        {group.averageRating.toFixed(1)} avg
                      </span>
                    </div>
                  </div>
                  {(group.businessEmail || group.businessPhone) && (
                    <div className="flex gap-4 mt-1 text-sm text-gray-600">
                      {group.businessEmail && <span>📧 {group.businessEmail}</span>}
                      {group.businessPhone && <span>📞 {group.businessPhone}</span>}
                    </div>
                  )}
                </div>
                <div className="text-gray-500">
                  {expandedBusinesses.has(group.businessId) ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  )}
                </div>
              </div>

              {/* Reviews Table */}
              {expandedBusinesses.has(group.businessId) && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Client</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Service</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rating</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Comment</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {group.reviews.map((review) => (
                        <tr key={review.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <p className="text-sm font-medium text-gray-900">
                                {review.client?.name || review.clientName || 'Anonymous'}
                              </p>
                              {(review.client?.email || review.clientEmail) && (
                                <p className="text-xs text-gray-500">{review.client?.email || review.clientEmail}</p>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {review.service?.name || review.serviceName || 'General'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {renderStars(review.rating)}
                              <span className="text-sm font-medium text-gray-700">({review.rating})</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm text-gray-900 max-w-md">
                              {review.comment || <span className="text-gray-400 italic">No comment</span>}
                            </p>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(review.timestamp)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <button
                              onClick={() => handleDelete(review)}
                              className="text-red-600 hover:text-red-900"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
