'use client';

import { TrendingUp, Users, Calendar, CreditCard, MapPin, Smartphone, Monitor, ArrowUpRight } from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';

const monthlyRevenue = [
  { month: 'Jan', revenue: 850000 },
  { month: 'Feb', revenue: 920000 },
  { month: 'Mar', revenue: 1100000 },
  { month: 'Apr', revenue: 980000 },
  { month: 'May', revenue: 1240000 },
  { month: 'Jun', revenue: 1380000 },
];

const userAcquisition = [
  { month: 'Jan', clients: 320, vendors: 45 },
  { month: 'Feb', clients: 380, vendors: 52 },
  { month: 'Mar', clients: 450, vendors: 68 },
  { month: 'Apr', clients: 520, vendors: 75 },
  { month: 'May', clients: 610, vendors: 88 },
  { month: 'Jun', clients: 720, vendors: 105 },
];

const bookingCategories = [
  { name: 'Hair', value: 35, color: '#B28B53' },
  { name: 'Makeup', value: 25, color: '#C9A66B' },
  { name: 'Nails', value: 20, color: '#9A7540' },
  { name: 'Skincare', value: 12, color: '#d2c4b5' },
  { name: 'Other', value: 8, color: '#e5eeff' },
];

const hourlyBookings = [
  { hour: '6am', count: 5 },
  { hour: '8am', count: 15 },
  { hour: '10am', count: 35 },
  { hour: '12pm', count: 45 },
  { hour: '2pm', count: 40 },
  { hour: '4pm', count: 30 },
  { hour: '6pm', count: 20 },
  { hour: '8pm', count: 10 },
];

export default function AnalyticsPage() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Analytics Dashboard</h1>
        <p className="text-sm text-[#5f5e5e] mt-1">Platform performance metrics and insights</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-[#795825]/10 p-2 rounded-lg"><TrendingUp className="w-5 h-5 text-[#795825]" /></div>
            <span className="text-[10px] text-[#10b981] font-bold flex items-center gap-0.5"><ArrowUpRight className="w-3 h-3" /> 20.4%</span>
          </div>
          <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Monthly Revenue</p>
          <p className="text-2xl font-bold text-[#0b1c30] mt-1">₦12.4M</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-[#795825]/10 p-2 rounded-lg"><Users className="w-5 h-5 text-[#795825]" /></div>
            <span className="text-[10px] text-[#10b981] font-bold flex items-center gap-0.5"><ArrowUpRight className="w-3 h-3" /> 12.5%</span>
          </div>
          <p className="text-xs text-[#5f5e5e] uppercase font-semibold">New Users</p>
          <p className="text-2xl font-bold text-[#0b1c30] mt-1">1,248</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-[#795825]/10 p-2 rounded-lg"><Calendar className="w-5 h-5 text-[#795825]" /></div>
            <span className="text-[10px] text-[#10b981] font-bold flex items-center gap-0.5"><ArrowUpRight className="w-3 h-3" /> 15.3%</span>
          </div>
          <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Total Bookings</p>
          <p className="text-2xl font-bold text-[#0b1c30] mt-1">3,456</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-[#795825]/10 p-2 rounded-lg"><CreditCard className="w-5 h-5 text-[#795825]" /></div>
            <span className="text-[10px] text-[#10b981] font-bold flex items-center gap-0.5"><ArrowUpRight className="w-3 h-3" /> 8.2%</span>
          </div>
          <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Avg. Order Value</p>
          <p className="text-2xl font-bold text-[#0b1c30] mt-1">₦18,400</p>
        </div>
      </div>

      {/* Revenue Trend + Booking Categories */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-8 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Revenue Trend</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyRevenue}>
                <defs>
                  <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B28B53" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#B28B53" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₦${(Number(v) / 1000000).toFixed(1)}M`} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} formatter={(value) => [`₦${(Number(value) / 1000000).toFixed(2)}M`, 'Revenue']} />
                <Area type="monotone" dataKey="revenue" stroke="#B28B53" strokeWidth={3} fill="url(#revGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="col-span-12 xl:col-span-4 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Booking Categories</h4>
          <div className="flex items-center justify-center py-4">
            <div className="relative w-40 h-40">
              <PieChart width={160} height={160}>
                <Pie data={bookingCategories} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" startAngle={90} endAngle={-270}>
                  {bookingCategories.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold text-[#0b1c30]">3,456</span>
                <span className="text-[8px] text-[#807568] uppercase">Total</span>
              </div>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {bookingCategories.map((cat) => (
              <div key={cat.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="text-xs font-medium text-[#0b1c30]">{cat.name}</span>
                </div>
                <span className="text-xs font-bold text-[#0b1c30]">{cat.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User Acquisition + Peak Hours */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-7 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">User Acquisition (Clients vs Vendors)</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={userAcquisition}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} />
                <Bar dataKey="clients" fill="#B28B53" radius={[4, 4, 0, 0]} />
                <Bar dataKey="vendors" fill="#d2c4b5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-4 mt-2">
            <span className="flex items-center gap-1 text-[10px] text-[#807568]"><span className="w-2 h-2 rounded-full bg-[#B28B53]" /> Clients</span>
            <span className="flex items-center gap-1 text-[10px] text-[#807568]"><span className="w-2 h-2 rounded-full bg-[#d2c4b5]" /> Vendors</span>
          </div>
        </div>
        <div className="col-span-12 xl:col-span-5 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Peak Booking Hours</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyBookings}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#B28B53" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
