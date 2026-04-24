'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { StatsCard } from '@/components/ui/stats-card';
import { Users, Building2, Calendar, DollarSign, TrendingUp, ShoppingBag } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#B28B53', '#9A7540', '#C9A66B', '#10B981', '#F59E0B', '#EF4444'];

export default function DashboardPage() {
  const router = useRouter();
  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      try {
        console.log('Fetching users...');
        const response = await apiClient.get('/users');
        console.log('Users fetched:', response.data?.length || 0);
        return response.data;
      } catch (error) {
        console.error('Error fetching users:', error);
        return [];
      }
    },
    retry: false,
  });

  const { data: businesses } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      try {
        console.log('Fetching businesses...');
        const response = await apiClient.get('/businesses');
        console.log('Businesses fetched:', response.data?.length || 0);
        return response.data;
      } catch (error) {
        console.error('Error fetching businesses:', error);
        return [];
      }
    },
    retry: false,
  });

  const { data: bookings } = useQuery({
    queryKey: ['bookings'],
    queryFn: async () => {
      try {
        console.log('Fetching bookings...');
        const response = await apiClient.get('/bookings');
        console.log('Bookings fetched:', response.data?.length || 0);
        return response.data;
      } catch (error) {
        console.error('Error fetching bookings:', error);
        return [];
      }
    },
    retry: false,
  });

  const totalUsers = Math.max(0, (users?.length || 0) - 1); // Subtract 1 (current admin user)
  const totalBusinesses = businesses?.length || 0;
  const totalBookings = bookings?.length || 0;

  const bookingsByStatus = bookings?.reduce((acc: any, booking: any) => {
    acc[booking.status] = (acc[booking.status] || 0) + 1;
    return acc;
  }, {}) || {};

  const bookingStatusData = Object.entries(bookingsByStatus).map(([name, value]) => ({ name, value }));

  // Process bookings data for trend chart - group by date and count
  const bookingsTrendData = bookings?.reduce((acc: any[], booking: any) => {
    const date = new Date(booking.date || booking.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const existingDate = acc.find(item => item.date === date);
    if (existingDate) {
      existingDate.count += 1;
    } else {
      acc.push({ date, count: 1 });
    }
    return acc;
  }, []) || [];

  // Sort by date and take last 7 days
  const recentBookingsTrend = bookingsTrendData.slice(-7);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard Overview</h1>
        <p className="text-gray-600 mt-1">Monitor key metrics and platform performance</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatsCard
          title="Total Users"
          value={totalUsers.toLocaleString()}
          icon={Users}
        />
        <StatsCard
          title="Total Businesses"
          value={totalBusinesses.toLocaleString()}
          icon={Building2}
        />
        <StatsCard
          title="Total Bookings"
          value={totalBookings.toLocaleString()}
          icon={Calendar}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Bookings by Status</h3>
          {bookingStatusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={bookingStatusData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {bookingStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500">No data available</div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Bookings Trend</h3>
          {recentBookingsTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={recentBookingsTrend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2} name="Bookings" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500">No bookings data available</div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Quick Stats</h3>
          <p className="text-sm text-gray-500 mt-1">Click on any stat to view details</p>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div 
            onClick={() => router.push('/dashboard/bookings?status=pending')}
            className="cursor-pointer hover:bg-gray-50 p-4 rounded-lg transition-colors"
          >
            <p className="text-sm text-gray-600">Pending Bookings</p>
            <p className="text-2xl font-bold text-yellow-600 mt-1">
              {bookings?.filter((b: any) => b.status === 'pending').length || 0}
            </p>
          </div>
          <div 
            onClick={() => router.push('/dashboard/bookings?status=confirmed')}
            className="cursor-pointer hover:bg-gray-50 p-4 rounded-lg transition-colors"
          >
            <p className="text-sm text-gray-600">Confirmed Bookings</p>
            <p className="text-2xl font-bold text-green-600 mt-1">
              {bookings?.filter((b: any) => b.status === 'confirmed').length || 0}
            </p>
          </div>
          <div 
            onClick={() => router.push('/dashboard/bookings?status=completed')}
            className="cursor-pointer hover:bg-gray-50 p-4 rounded-lg transition-colors"
          >
            <p className="text-sm text-gray-600">Completed Bookings</p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {bookings?.filter((b: any) => b.status === 'completed').length || 0}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
