'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { formatDate, formatCurrency } from '@/lib/utils';
import { Plus, RefreshCw, CheckCircle, XCircle, Copy } from 'lucide-react';
import { useForm } from 'react-hook-form';

interface Business {
  id: string;
  name: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  website?: string;
  location?: string;
  serviceLocation?: string;
  serviceArea?: number;
  serviceAreas?: string;
  openingHours?: string;
  idType?: string;
  workDays?: string;
  workHours?: string;
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  balance: number;
  rating: number;
  reviewCount: number;
  confirmed: boolean;
  createdAt: string;
  updatedAt?: string;
  ownerId?: string;
  profileImageUrl?: string;
  idFrontUrl?: string;
  idBackUrl?: string;
  facialVerificationUrl?: string;
  galleryImages?: string;
  _isIncompleteProfile?: boolean; // Flag for incomplete profiles
}

export default function BusinessesPage() {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [profileFilter, setProfileFilter] = useState<'all' | 'complete' | 'incomplete'>('all');
  const [selectedBusinesses, setSelectedBusinesses] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm<Partial<Business>>();

  const { data: businesses = [], isLoading, refetch } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      const response = await apiClient.get('/businesses');
      return response.data;
    },
  });

  // Fetch users with role 'business' to show incomplete profiles
  const { data: businessUsers = [] } = useQuery({
    queryKey: ['businessUsers'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data.filter((user: any) => user.role?.toLowerCase() === 'business');
    },
  });

  // Merge businesses with business users who don't have a business profile yet
  const mergedBusinesses = (() => {
    const businessIds = new Set(businesses.map((b: Business) => b.ownerId));
    const incompleteProfiles = businessUsers
      .filter((user: any) => !businessIds.has(user.id))
      .map((user: any) => ({
        id: `user_${user.id}`, // Prefix to distinguish from actual businesses
        name: user.name || 'Unnamed Business',
        email: user.email || 'No email',
        phone: user.phoneNumber || 'No phone',
        address: '',
        city: '',
        state: '',
        zipCode: '',
        website: '',
        location: '',
        serviceLocation: '',
        serviceArea: 0,
        serviceAreas: '',
        openingHours: '',
        idType: '',
        workDays: '',
        workHours: '',
        accountName: '',
        accountNumber: '',
        bankName: '',
        balance: 0,
        rating: 0,
        reviewCount: 0,
        confirmed: false,
        createdAt: user.createdAt,
        updatedAt: user.createdAt,
        ownerId: user.id,
        profileImageUrl: user.profileImageUrl,
        idFrontUrl: '',
        idBackUrl: '',
        facialVerificationUrl: '',
        galleryImages: '',
        description: '',
        _isIncompleteProfile: true, // Flag to identify incomplete profiles
      }));
    
    return [...businesses, ...incompleteProfiles];
  })();

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Business> }) => {
      const response = await apiClient.put(`/businesses/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      setIsEditModalOpen(false);
      setSelectedBusiness(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/businesses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
    },
  });

  const columns: Column<Business>[] = [
    {
      key: 'select',
      label: '',
      render: (business) => (
        <input
          type="checkbox"
          checked={selectedBusinesses.includes(business.id)}
          onChange={() => toggleSelection(business.id)}
          className="w-4 h-4 rounded border-gray-300 text-[#B28B53] focus:ring-[#B28B53] cursor-pointer"
        />
      ),
    },
    {
      key: 'name',
      label: 'Business Name',
      sortable: true,
      render: (business) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{business.name}</span>
          {business._isIncompleteProfile && (
            <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-medium rounded-full">
              Incomplete Profile
            </span>
          )}
        </div>
      ),
    },
    { key: 'email', label: 'Email', sortable: true },
    { key: 'phone', label: 'Phone' },
    { key: 'city', label: 'City', sortable: true },
    {
      key: 'balance',
      label: 'Balance',
      sortable: true,
      render: (business) => formatCurrency(business.balance || 0),
    },
    {
      key: 'rating',
      label: 'Rating',
      sortable: true,
      render: (business) => `⭐ ${business.rating?.toFixed(1) || 0} (${business.reviewCount || 0})`,
    },
    {
      key: 'confirmed',
      label: 'Status',
      render: (business) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          business.confirmed ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
        }`}>
          {business.confirmed ? 'Verified' : 'Pending'}
        </span>
      ),
    },
    { key: 'createdAt', label: 'Created', sortable: true, render: (b) => formatDate(b.createdAt) },
  ];

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing businesses:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleEdit = (business: Business) => {
    setSelectedBusiness(business);
    reset({
      ...business,
      confirmed: String(business.confirmed) as any,
    });
    setIsEditModalOpen(true);
  };

  const handleView = (business: Business) => {
    setSelectedBusiness(business);
    setIsViewModalOpen(true);
  };

  const handleDelete = async (business: Business) => {
    if (confirm(`Are you sure you want to delete ${business.name}?`)) {
      deleteMutation.mutate(business.id);
    }
  };

  // Check if business has complete profile (is in actual businesses table)
  const isProfileComplete = (business: Business) => {
    // If it has the incomplete flag, it's incomplete
    if (business._isIncompleteProfile) return false;
    // If it's from the actual businesses table (has real business data), it's complete
    return !business.id.startsWith('user_');
  };

  // Filter businesses based on profile completion
  const filteredBusinesses = mergedBusinesses.filter((business: Business) => {
    if (profileFilter === 'complete') return isProfileComplete(business);
    if (profileFilter === 'incomplete') return !isProfileComplete(business);
    return true;
  });

  // Count businesses
  const completeCount = mergedBusinesses.filter((b: Business) => isProfileComplete(b)).length;
  const incompleteCount = mergedBusinesses.filter((b: Business) => !isProfileComplete(b)).length;

  // Toggle selection
  const toggleSelection = (id: string) => {
    setSelectedBusinesses(prev => 
      prev.includes(id) ? prev.filter(bId => bId !== id) : [...prev, id]
    );
  };

  // Select all
  const selectAll = () => {
    if (selectedBusinesses.length === filteredBusinesses.length) {
      setSelectedBusinesses([]);
    } else {
      setSelectedBusinesses(filteredBusinesses.map((b: Business) => b.id));
    }
  };

  // Copy selected businesses info
  const copySelectedInfo = () => {
    const selected = filteredBusinesses.filter((b: Business) => selectedBusinesses.includes(b.id));
    const text = selected.map((b: Business) => `${b.name} - ${b.email || 'No email'}`).join('\n');
    navigator.clipboard.writeText(text);
    alert(`Copied ${selected.length} business(es) info to clipboard`);
  };

  const onSubmitEdit = (data: Partial<Business>) => {
    if (selectedBusiness) {
      // Cast fields
      const formattedData = {
        ...data,
        confirmed: String(data.confirmed) === 'true',
        balance: data.balance ? parseFloat(data.balance as any) : 0,
        rating: data.rating ? parseFloat(data.rating as any) : 0,
        reviewCount: data.reviewCount ? parseInt(data.reviewCount as any, 10) : 0,
        serviceArea: data.serviceArea ? parseInt(data.serviceArea as any, 10) : 15,
      };
      updateMutation.mutate({ id: selectedBusiness.id, data: formattedData });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-gray-900">Businesses Management</h1>
            <span className="px-3 py-1 bg-[#B28B53]/10 text-[#B28B53] rounded-full text-sm font-semibold">
              {mergedBusinesses.length} total
            </span>
          </div>
          <p className="text-gray-600 mt-1">Manage all registered businesses</p>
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

      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : (
            <>
              {/* Filter Buttons */}
              <div className="mb-4 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setProfileFilter('all'); setSelectedBusinesses([]); }}
                    className={`px-4 py-2 rounded-lg font-medium transition-all ${
                      profileFilter === 'all'
                        ? 'bg-[#B28B53] text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    All ({mergedBusinesses.length})
                  </button>
                  <button
                    onClick={() => { setProfileFilter('complete'); setSelectedBusinesses([]); }}
                    className={`px-4 py-2 rounded-lg font-medium transition-all ${
                      profileFilter === 'complete'
                        ? 'bg-green-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <CheckCircle className="w-4 h-4 inline mr-1" />
                    Complete ({completeCount})
                  </button>
                  <button
                    onClick={() => { setProfileFilter('incomplete'); setSelectedBusinesses([]); }}
                    className={`px-4 py-2 rounded-lg font-medium transition-all ${
                      profileFilter === 'incomplete'
                        ? 'bg-red-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <XCircle className="w-4 h-4 inline mr-1" />
                    Incomplete ({incompleteCount})
                  </button>
                </div>
                
                {/* Selection Controls */}
                {filteredBusinesses.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={selectAll}
                      className="text-sm"
                    >
                      {selectedBusinesses.length === filteredBusinesses.length ? 'Deselect All' : 'Select All'}
                    </Button>
                    {selectedBusinesses.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={copySelectedInfo}
                        className="text-sm"
                      >
                        <Copy className="w-4 h-4 mr-1" />
                        Copy {selectedBusinesses.length} Selected
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Pagination at top */}
              <div className="mb-4 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing {Math.min(1, filteredBusinesses.length)} to {Math.min(10, filteredBusinesses.length)} of {filteredBusinesses.length} results
                </div>
                {selectedBusinesses.length > 0 && (
                  <div className="text-sm font-medium text-[#B28B53]">
                    {selectedBusinesses.length} selected
                  </div>
                )}
              </div>

              <DataTable
                data={filteredBusinesses}
                columns={columns}
                onView={handleView}
                onEdit={handleEdit}
                onDelete={handleDelete}
                searchPlaceholder="Search businesses..."
                itemsPerPage={10}
                isLoading={isLoading}
                emptyMessage="No businesses found"
              />
            </>
          )}
        </div>
      </div>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Business" size="lg">
        <form key={selectedBusiness?.id} onSubmit={handleSubmit(onSubmitEdit)} className="space-y-4 overflow-y-auto max-h-[80vh] p-1">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Business Name" {...register('name')} />
            <Input label="Email" type="email" {...register('email')} />
            <Input label="Phone" {...register('phone')} />
            <Input label="Website" {...register('website')} />
            <Input label="City" {...register('city')} />
            <Input label="State" {...register('state')} />
            <Input label="Zip Code" {...register('zipCode')} />
            <Input label="Location (Coordinates)" {...register('location')} />
            <Input label="Service Location" {...register('serviceLocation')} />
            <Input label="Service Area (km)" type="number" {...register('serviceArea')} />
            <Input label="Balance" type="number" step="0.01" {...register('balance')} />
            <Input label="Rating" type="number" step="0.1" max="5" min="0" {...register('rating')} />
            <Input label="Review Count" type="number" {...register('reviewCount')} />
            <Select
              label="Verification Status"
              {...register('confirmed')}
              options={[
                { value: 'true', label: 'Verified' },
                { value: 'false', label: 'Pending' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="ID Type" {...register('idType')} />
            <Input label="Work Days" {...register('workDays')} placeholder="Mon,Tue,Wed..." />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Input label="Bank Name" {...register('bankName')} />
            <Input label="Account Name" {...register('accountName')} />
            <Input label="Account Number" {...register('accountNumber')} />
          </div>
          <Input label="Service Areas" {...register('serviceAreas')} placeholder="List of areas" />
          <Input label="Opening Hours" {...register('openingHours')} />
          <Input label="Address" {...register('address')} />
          <Textarea label="Description" {...register('description')} />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update Business'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isViewModalOpen} onClose={() => setIsViewModalOpen(false)} title="Business Details" size="xl">
        {selectedBusiness && (
          <div className="space-y-6 overflow-y-auto max-h-[80vh] p-4">
            {/* Header Section with Profile Image */}
            <div className="flex items-start gap-6">
              <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 flex-shrink-0 border border-gray-200">
                {selectedBusiness.profileImageUrl ? (
                  <img 
                    src={selectedBusiness.profileImageUrl.replace(/["`]/g, '').trim()} 
                    alt={selectedBusiness.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150?text=No+Image';
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    No Image
                  </div>
                )}
              </div>
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-gray-900">{selectedBusiness.name}</h2>
                <p className="text-gray-500 mt-1">{selectedBusiness.description || 'No description provided'}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                    selectedBusiness.confirmed ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {selectedBusiness.confirmed ? 'Verified' : 'Pending Verification'}
                  </span>
                  <span className="px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                    {selectedBusiness.serviceLocation || 'N/A'}
                  </span>
                  <span className="px-2 py-1 text-xs font-medium rounded-full bg-purple-100 text-purple-800">
                    Rating: {selectedBusiness.rating} ({selectedBusiness.reviewCount} reviews)
                  </span>
                  <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                    Balance: {formatCurrency(selectedBusiness.balance)}
                  </span>
                </div>
              </div>
            </div>

            {/* Contact & Location Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-3">Contact Information</h3>
                <div className="space-y-2 text-sm">
                  <p><span className="text-gray-500 w-20 inline-block">Email:</span> {selectedBusiness.email || 'N/A'}</p>
                  <p><span className="text-gray-500 w-20 inline-block">Phone:</span> {selectedBusiness.phone || 'N/A'}</p>
                  <p><span className="text-gray-500 w-20 inline-block">Website:</span> {selectedBusiness.website ? <a href={selectedBusiness.website.replace(/["`]/g, '').trim()} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">{selectedBusiness.website.replace(/["`]/g, '').trim()}</a> : 'N/A'}</p>
                  <p><span className="text-gray-500 w-20 inline-block">Owner ID:</span> {selectedBusiness.ownerId || 'N/A'}</p>
                  <p><span className="text-gray-500 w-20 inline-block">Created:</span> {formatDate(selectedBusiness.createdAt)}</p>
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-3">Location Details</h3>
                <div className="space-y-2 text-sm">
                  <p><span className="text-gray-500 w-24 inline-block">Address:</span> {selectedBusiness.address || 'N/A'}</p>
                  <p><span className="text-gray-500 w-24 inline-block">City/State:</span> {selectedBusiness.city || '-'}, {selectedBusiness.state || '-'}</p>
                  <p><span className="text-gray-500 w-24 inline-block">Zip Code:</span> {selectedBusiness.zipCode || 'N/A'}</p>
                  <p><span className="text-gray-500 w-24 inline-block">Coords:</span> {selectedBusiness.location || 'N/A'}</p>
                  <p><span className="text-gray-500 w-24 inline-block">Service Area:</span> {selectedBusiness.serviceArea} km</p>
                  <p><span className="text-gray-500 w-24 inline-block">Areas:</span> {selectedBusiness.serviceAreas || 'N/A'}</p>
                </div>
              </div>
            </div>

            {/* Banking Information */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-semibold text-gray-900 mb-3">Banking Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-500 block">Bank Name</span>
                  <span className="font-medium">{selectedBusiness.bankName || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Account Name</span>
                  <span className="font-medium">{selectedBusiness.accountName || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Account Number</span>
                  <span className="font-medium">{selectedBusiness.accountNumber || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Verification Documents */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-3">Verification Documents</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border rounded-lg p-2">
                  <p className="text-xs text-gray-500 mb-2">ID Type: {selectedBusiness.idType || 'N/A'}</p>
                  <p className="text-sm font-medium mb-2">ID Front</p>
                  <div className="aspect-video bg-gray-100 rounded overflow-hidden">
                    {selectedBusiness.idFrontUrl ? (
                      <a href={selectedBusiness.idFrontUrl.replace(/["`]/g, '').trim()} target="_blank" rel="noopener noreferrer">
                        <img 
                            src={selectedBusiness.idFrontUrl.replace(/["`]/g, '').trim()} 
                            alt="ID Front" 
                            className="w-full h-full object-cover"
                            onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://via.placeholder.com/300x200?text=Error+Loading+Image';
                            }}
                        />
                      </a>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">No Image</div>
                    )}
                  </div>
                </div>
                <div className="border rounded-lg p-2">
                  <p className="text-xs text-gray-500 mb-2">&nbsp;</p>
                  <p className="text-sm font-medium mb-2">ID Back</p>
                  <div className="aspect-video bg-gray-100 rounded overflow-hidden">
                    {selectedBusiness.idBackUrl ? (
                      <a href={selectedBusiness.idBackUrl.replace(/["`]/g, '').trim()} target="_blank" rel="noopener noreferrer">
                        <img 
                            src={selectedBusiness.idBackUrl.replace(/["`]/g, '').trim()} 
                            alt="ID Back" 
                            className="w-full h-full object-cover"
                            onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://via.placeholder.com/300x200?text=Error+Loading+Image';
                            }}
                        />
                      </a>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">No Image</div>
                    )}
                  </div>
                </div>
                <div className="border rounded-lg p-2">
                  <p className="text-xs text-gray-500 mb-2">&nbsp;</p>
                  <p className="text-sm font-medium mb-2">Facial Verification</p>
                  <div className="aspect-video bg-gray-100 rounded overflow-hidden">
                    {selectedBusiness.facialVerificationUrl ? (
                      <a href={selectedBusiness.facialVerificationUrl.replace(/["`]/g, '').trim()} target="_blank" rel="noopener noreferrer">
                        <img 
                            src={selectedBusiness.facialVerificationUrl.replace(/["`]/g, '').trim()} 
                            alt="Facial Verification" 
                            className="w-full h-full object-cover"
                            onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://via.placeholder.com/300x200?text=Error+Loading+Image';
                            }}
                        />
                      </a>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">No Image</div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Gallery Images */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-3">Gallery Images</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(() => {
                  try {
                    let images: string[] = [];
                    if (selectedBusiness.galleryImages) {
                        // Handle potential double stringification or format issues
                        let cleanStr = selectedBusiness.galleryImages;
                        if (cleanStr.startsWith('"') && cleanStr.endsWith('"')) {
                            cleanStr = cleanStr.slice(1, -1).replace(/\\"/g, '"');
                        }
                        try {
                            const parsed = JSON.parse(cleanStr);
                            if (Array.isArray(parsed)) {
                                images = parsed.map((url: string) => url.replace(/["`]/g, '').trim());
                            }
                        } catch (e) {
                             // Fallback for simple comma separated or raw array string
                             if (cleanStr.startsWith('[') && cleanStr.endsWith(']')) {
                                const content = cleanStr.slice(1, -1);
                                images = content.split(',').map(s => s.replace(/["`\\]/g, '').trim()).filter(Boolean);
                             }
                        }
                    }
                    
                    if (images.length === 0) {
                        return <p className="text-gray-500 text-sm col-span-full">No gallery images available.</p>;
                    }

                    return images.map((url, index) => (
                      <div key={index} className="aspect-square bg-gray-100 rounded overflow-hidden border border-gray-200">
                        <a href={url} target="_blank" rel="noopener noreferrer">
                             <img 
                                src={url} 
                                alt={`Gallery ${index + 1}`} 
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150?text=Error';
                                }}
                             />
                        </a>
                      </div>
                    ));
                  } catch (e) {
                    return <p className="text-red-500 text-sm col-span-full">Error loading gallery images</p>;
                  }
                })()}
              </div>
            </div>
            
            {/* Work Hours & Schedule */}
            <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-3">Work Schedule</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <span className="text-gray-500 block text-xs mb-1">Opening Days</span>
                        <p className="text-sm">
                            {(() => {
                                try {
                                    if (!selectedBusiness.openingHours) return 'N/A';
                                    let days = selectedBusiness.openingHours;
                                    // Try parsing if it looks like JSON array
                                    if (days.startsWith('[') || days.startsWith('"[')) {
                                        const clean = days.replace(/^"|"$/g, '').replace(/\\"/g, '"');
                                        const parsed = JSON.parse(clean);
                                        return Array.isArray(parsed) ? parsed.join(', ') : days;
                                    }
                                    return days;
                                } catch (e) {
                                    return selectedBusiness.openingHours || 'N/A';
                                }
                            })()}
                        </p>
                    </div>
                    <div>
                        <span className="text-gray-500 block text-xs mb-1">Work Hours</span>
                        <div className="text-sm space-y-1">
                            {(() => {
                                try {
                                    if (!selectedBusiness.workHours) return <p>N/A</p>;
                                    let hoursStr = selectedBusiness.workHours;
                                    if (hoursStr.startsWith('"') && hoursStr.endsWith('"')) {
                                        hoursStr = hoursStr.slice(1, -1).replace(/\\"/g, '"');
                                    }
                                    const hours = JSON.parse(hoursStr);
                                    if (typeof hours === 'object' && hours !== null) {
                                        return Object.entries(hours).map(([day, time]: [string, any]) => (
                                            <div key={day} className="flex justify-between max-w-xs">
                                                <span className="font-medium">{day}:</span>
                                                <span>{time.open} - {time.close}</span>
                                            </div>
                                        ));
                                    }
                                    return <p>{String(selectedBusiness.workHours)}</p>;
                                } catch (e) {
                                    return <p>{String(selectedBusiness.workHours || 'N/A')}</p>;
                                }
                            })()}
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex justify-end pt-4">
              <Button type="button" onClick={() => setIsViewModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
