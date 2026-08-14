'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Printer,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Lock,
  ShieldCheck,
  User,
  Store,
  Sparkles,
  Badge,
  Calendar,
  Clock,
  History,
  MapPin,
  Hash,
  CreditCard,
  Wallet,
  FileText,
  Activity,
  PlusCircle,
  Handshake,
  QrCode,
  Play,
  Check,
  Star,
  Phone,
  Mail,
  Eye,
} from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { apiClient } from '@/lib/api-client';

// ─── Types ───────────────────────────────────────────────────────────────────

interface TimelineEvent {
  id: string;
  action: string;
  description: string;
  timestamp: string;
  actor?: string;
}

interface RescheduleRecord {
  id: string;
  requestedBy: string;
  from: { date: string; time: string };
  to: { date: string; time: string };
  reason: string;
  status: 'Approved' | 'Pending' | 'Rejected';
}

// ─── Mock data (replace with API) ────────────────────────────────────────────

const timelineEvents: TimelineEvent[] = [
  { id: '1', action: 'Booking Created', description: 'Booking was created by the client', timestamp: 'May 11, 2025 • 11:20 AM' },
  { id: '2', action: 'Vendor Accepted', description: 'Glam Touch Studio accepted the booking', timestamp: 'May 11, 2025 • 11:35 AM' },
  { id: '3', action: 'Code Verified', description: 'Client arrived and booking code was verified', timestamp: 'May 17, 2025 • 10:00 AM' },
  { id: '4', action: 'Service Started', description: 'Service was started by staff', timestamp: 'May 17, 2025 • 10:05 AM' },
  { id: '5', action: 'Service Completed', description: 'Service was marked as completed', timestamp: 'May 17, 2025 • 12:00 PM' },
  { id: '6', action: 'Payment Released', description: 'Payment was released to the vendor', timestamp: 'May 17, 2025 • 12:30 PM' },
];

const rescheduleHistory: RescheduleRecord[] = [
  {
    id: '1',
    requestedBy: 'Client',
    from: { date: 'May 17, 2025', time: '10:00 AM' },
    to: { date: 'May 17, 2025', time: '2:00 PM' },
    reason: 'Running late due to traffic congestion in Lekki...',
    status: 'Approved',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatNaira = (amount: number): string => `₦${amount.toLocaleString()}`;
const formatDate = (dateString: string) => new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const formatTime = (dateString: string) => new Date(dateString).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

const statusColors: Record<string, string> = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  'in-progress': 'bg-purple-50 text-purple-700 border-purple-200',
};

const timelineIcons: Record<string, React.ElementType> = {
  'Booking Created': PlusCircle,
  'Vendor Accepted': Handshake,
  'Code Verified': QrCode,
  'Service Started': Play,
  'Service Completed': Check,
  'Payment Released': Wallet,
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function BookingDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { token } = useAuthStore();
  const bookingId = params.id as string;

  const [booking, setBooking] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!token) return;
    apiClient.get('/bookings', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        const data = res.data;
        const items = Array.isArray(data) ? data : data?.data || data?.bookings || [];
        const found = items.find((b: any) => b.id === bookingId || String(b.id) === String(bookingId));
        setBooking(found || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [token, bookingId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-[#B28B53] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-slate-500 text-sm">Booking not found</p>
        <button onClick={() => router.push('/dashboard/bookings')} className="text-[#795825] text-sm font-medium hover:underline">
          ← Back to Bookings
        </button>
      </div>
    );
  }

  const bookingNumber = `BK-${String(booking.id).slice(-5).toUpperCase()}`;
  const servicePrice = booking.total_amount || 0;
  const beautciaFee = Math.round(servicePrice * 0.1);
  const vendorPayout = servicePrice - beautciaFee;
  const status = booking.status || 'pending';

  return (
    <div className="space-y-8">
      {/* ── Header & Actions ─────────────────────────────────────────────── */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold text-slate-900">Booking #{bookingNumber}</h2>
            <span className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${statusColors[status] || statusColors.pending}`}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
          </div>
          <p className="text-slate-500 text-sm mt-1">
            Booked on {formatDate(booking.created_at)} • {formatTime(booking.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 border border-slate-200 px-4 py-2 rounded-lg text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
            <button
              onClick={() => router.push('/dashboard/bookings')}
              className="px-4 py-2 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-2 border-r border-slate-200"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>
            <button
              onClick={() => router.push('/dashboard/bookings')}
              className="px-4 py-2 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-2"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Status Overview Cards ────────────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
        {/* Appointment Status */}
        <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm flex items-start gap-4">
          <div className="bg-[#B28B53]/10 p-2 rounded-lg">
            <CheckCircle2 className="w-5 h-5 text-[#795825]" />
          </div>
          <div>
            <p className="text-slate-500 text-xs font-medium">Appointment Status</p>
            <p className="text-base font-semibold text-slate-900 mt-1">{status.charAt(0).toUpperCase() + status.slice(1)}</p>
            <p className="text-slate-400 text-[11px]">{formatDate(booking.booking_date)} • {formatTime(booking.booking_date)}</p>
          </div>
        </div>
        {/* Payment Status */}
        <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm flex items-start gap-4">
          <div className="bg-[#B28B53]/10 p-2 rounded-lg">
            <Lock className="w-5 h-5 text-[#795825]" />
          </div>
          <div>
            <p className="text-slate-500 text-xs font-medium">Payment Status</p>
            <p className="text-base font-semibold text-slate-900 mt-1">
              {booking.payment_status === 'paid' ? 'Released' : booking.payment_status || 'Pending'}
            </p>
            <p className="text-slate-400 text-[11px]">{formatDate(booking.created_at)}</p>
          </div>
        </div>
        {/* Payment Protection */}
        <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm flex items-start gap-4">
          <div className="bg-[#B28B53]/10 p-2 rounded-lg">
            <ShieldCheck className="w-5 h-5 text-[#795825]" />
          </div>
          <div>
            <p className="text-slate-500 text-xs font-medium">Payment Protection</p>
            <p className="text-base font-semibold text-slate-900 mt-1">Protected</p>
            <p className="text-slate-400 text-[11px]">Payment held securely</p>
          </div>
        </div>
        {/* Amount Paid */}
        <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
          <p className="text-slate-500 text-xs font-medium">Amount Paid</p>
          <p className="text-2xl font-bold text-[#795825] mt-1">{formatNaira(servicePrice)}</p>
        </div>
        {/* Vendor Payout */}
        <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
          <p className="text-slate-500 text-xs font-medium">Vendor Payout</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{formatNaira(vendorPayout)}</p>
          <p className="text-slate-400 text-[11px]">After 10% Platform Fee</p>
        </div>
      </section>

      {/* ── Main Grid ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-8">
          {/* Client + Vendor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Client Info */}
            <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                  <User className="w-4 h-4 text-[#795825]" /> Client Information
                </h3>
                <button className="text-[#795825] text-xs font-medium hover:underline flex items-center gap-1">
                  <Eye className="w-3 h-3" /> View
                </button>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#B28B53] to-[#795825] flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                  {booking.user_name ? booking.user_name.charAt(0).toUpperCase() : 'C'}
                </div>
                <div>
                  <h4 className="text-base font-semibold text-slate-900">{booking.user_name || 'Client'}</h4>
                  <div className="space-y-1 mt-1">
                    <div className="flex items-center gap-2 text-slate-500 text-sm">
                      <Phone className="w-3.5 h-3.5" /> {booking.user_phone || '—'}
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 text-sm">
                      <Mail className="w-3.5 h-3.5" /> {booking.user_email || '—'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {/* Vendor Info */}
            <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                  <Store className="w-4 h-4 text-[#795825]" /> Vendor / Business
                </h3>
                <button className="text-[#795825] text-xs font-medium hover:underline flex items-center gap-1">
                  <Eye className="w-3 h-3" /> View
                </button>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-slate-900 flex items-center justify-center rounded-xl overflow-hidden flex-shrink-0">
                  {booking.business_name ? (
                    <span className="text-white font-bold text-lg">{booking.business_name.charAt(0).toUpperCase()}</span>
                  ) : (
                    <Store className="w-8 h-8 text-white" />
                  )}
                </div>
                <div>
                  <h4 className="text-base font-semibold text-slate-900">{booking.business_name || 'Business'}</h4>
                  <div className="space-y-1 mt-1">
                    <div className="flex items-center gap-2 text-slate-500 text-sm">
                      <Phone className="w-3.5 h-3.5" /> {booking.business_phone || '—'}
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 text-sm">
                      <Mail className="w-3.5 h-3.5" /> {booking.business_email || '—'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Service + Worker */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Service Info */}
            <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm flex flex-col gap-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#795825]" /> Service Information
              </h3>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 bg-gradient-to-br from-[#B28B53]/20 to-[#795825]/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-8 h-8 text-[#795825]" />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-base font-semibold text-slate-900">{booking.service_name || 'Service'}</h4>
                      <p className="text-slate-500 text-sm">{booking.service_description || 'Professional Service'}</p>
                    </div>
                    <p className="text-base font-semibold text-[#795825]">{formatNaira(servicePrice)}</p>
                  </div>
                  <div className="mt-2 flex items-center gap-4 text-slate-400 text-sm">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {booking.duration || '—'}</span>
                    <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {booking.location_type || 'In-Salon'}</span>
                  </div>
                </div>
              </div>
            </div>
            {/* Assigned Worker */}
            <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm flex flex-col gap-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <Badge className="w-4 h-4 text-[#795825]" /> Assigned Worker / Staff
              </h3>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                  {booking.staff_name ? booking.staff_name.charAt(0).toUpperCase() : 'S'}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="text-base font-semibold text-slate-900">{booking.staff_name || 'Staff'}</h4>
                      <p className="text-[#795825] text-xs font-semibold">{booking.staff_title || 'Staff Member'}</p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-[#795825] font-bold text-sm">
                        <Star className="w-3.5 h-3.5 fill-current" /> 4.8
                      </div>
                      <p className="text-slate-400 text-[11px]">(56 reviews)</p>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm border-t border-slate-100 pt-2">
                    <div className="text-slate-400">Employee ID: <span className="text-slate-700 font-medium">EMP-{String(booking.staff_id || '0000').slice(-4)}</span></div>
                    <div className="text-slate-400">Bookings: <span className="text-slate-700 font-medium">78</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Appointment + Payment Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Appointment Details */}
            <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Appointment Details</h3>
              <div className="space-y-0">
                {[
                  { icon: Calendar, label: 'Date', value: formatDate(booking.booking_date) },
                  { icon: Clock, label: 'Time', value: formatTime(booking.booking_date) },
                  { icon: History, label: 'Duration', value: booking.duration || '—' },
                  { icon: MapPin, label: 'Location', value: booking.location || booking.business_address || '—' },
                  { icon: Hash, label: 'Booking Code', value: String(booking.booking_code || booking.id).slice(-4), highlight: true },
                ].map((item, i) => (
                  <div key={i} className="flex justify-between text-sm py-2 border-b border-slate-100 last:border-0">
                    <span className="text-slate-500 flex items-center gap-2">
                      <item.icon className="w-3.5 h-3.5" /> {item.label}
                    </span>
                    <span className={`font-medium ${item.highlight ? 'text-[#795825] font-bold' : 'text-slate-900'}`}>
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            {/* Payment Details */}
            <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Payment Details</h3>
              <div className="space-y-0">
                {[
                  { icon: CreditCard, label: 'Payment Method', value: 'Card Payment' },
                  { icon: ShieldCheck, label: 'Protection', value: 'Held until completion' },
                  { icon: Wallet, label: 'Released To', value: booking.business_name || 'Vendor' },
                  { icon: FileText, label: 'Transaction ID', value: `TRX-${String(booking.id).slice(-10).toUpperCase()}` },
                ].map((item, i) => (
                  <div key={i} className="flex justify-between text-sm py-2 border-b border-slate-100 last:border-0">
                    <span className="text-slate-500 flex items-center gap-2">
                      <item.icon className="w-3.5 h-3.5" /> {item.label}
                    </span>
                    <span className="font-medium text-slate-900">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Reschedule History */}
          {rescheduleHistory.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="p-6 flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-3">
                  Reschedule History{' '}
                  <span className="bg-[#B28B53] text-white w-5 h-5 rounded-full text-[10px] flex items-center justify-center">
                    {rescheduleHistory.length}
                  </span>
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-y border-slate-200/50">
                    <tr>
                      {['Request By', 'From (Original)', 'To (New)', 'Reason', 'Status'].map((h) => (
                        <th key={h} className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rescheduleHistory.map((r) => (
                      <tr key={r.id}>
                        <td className="px-6 py-4 text-sm text-slate-900">{r.requestedBy}</td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-slate-900">{r.from.date}</div>
                          <div className="text-[11px] text-slate-400">{r.from.time}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-slate-900">{r.to.date}</div>
                          <div className="text-[11px] text-slate-400">{r.to.time}</div>
                        </td>
                        <td className="px-6 py-4 text-slate-400 text-sm max-w-xs truncate">{r.reason}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded text-[11px] font-bold ${
                            r.status === 'Approved' ? 'bg-[#B28B53]/10 text-[#795825]' :
                            r.status === 'Pending' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="lg:col-span-4 space-y-8">
          {/* Timeline */}
          <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-6 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#795825]" /> Timeline / Activity
            </h3>
            <div className="relative">
              <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-slate-200" />
              <div className="space-y-6 relative">
                {timelineEvents.map((event, i) => {
                  const Icon = timelineIcons[event.action] || CheckCircle2;
                  const isCompleted = i <= 5; // All completed in this demo
                  const dotClass = isCompleted
                    ? 'bg-[#795825] border-white shadow-sm shadow-[#795825]/20'
                    : 'bg-slate-100 border-white shadow-sm';
                  return (
                    <div key={event.id} className="flex gap-4">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 z-10 border-2 ${dotClass}`}>
                        <Icon className={`w-4 h-4 ${isCompleted ? 'text-white' : 'text-slate-400'}`} />
                      </div>
                      <div>
                        <h4 className="text-xs font-medium text-slate-900">{event.action}</h4>
                        <p className="text-slate-400 text-sm">{event.description}</p>
                        <p className="text-slate-500 text-[11px] mt-1 font-medium">{event.timestamp}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Booking Summary */}
          <div className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-4">Booking Summary</h3>
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Service Price</span>
                <span className="font-medium text-slate-900">{formatNaira(servicePrice)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Beautcia Fee (10%)</span>
                <span className="text-red-600">- {formatNaira(beautciaFee)}</span>
              </div>
              <div className="h-px bg-slate-200 w-full" />
              <div className="flex justify-between text-sm">
                <span className="text-slate-500 font-semibold">Subtotal</span>
                <span className="font-bold text-slate-900">{formatNaira(vendorPayout)}</span>
              </div>
              <div className="flex justify-between text-sm pt-2">
                <span className="text-slate-500">Payment Method</span>
                <span className="font-medium text-slate-900">Card Payment</span>
              </div>
              <div className="bg-[#795825]/5 p-4 rounded-lg mt-4 border border-[#795825]/10 flex justify-between items-center">
                <span className="text-[#795825] font-bold text-base">Total Amount Paid</span>
                <span className="text-[#795825] font-bold text-xl">{formatNaira(servicePrice)}</span>
              </div>
            </div>
          </div>

          {/* Dispute Status */}
          <div className="bg-emerald-50 p-6 border border-emerald-200 rounded-xl flex items-center gap-4">
            <div className="bg-white p-2 rounded-full shadow-sm">
              <ShieldCheck className="w-5 h-5 text-[#795825]" />
            </div>
            <div>
              <h4 className="text-slate-900 font-bold text-xs">No Disputes</h4>
              <p className="text-emerald-700 text-[11px]">This booking has no active disputes. Great!</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
