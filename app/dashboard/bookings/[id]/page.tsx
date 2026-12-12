'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  CreditCard,
  FileText,
  Mail,
  Phone,
  Printer,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Store,
  User,
  Wallet,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import {
  formatCurrency,
  formatDate,
  formatPaymentStatus,
  getBookingPaymentView,
  type BookingPaymentViewInput,
} from '@/lib/utils';

interface BookingPaymentRecord {
  id: string;
  bookingId: string;
  checkoutId?: string | null;
  businessId?: string | null;
  kind: string;
  amount: number | string;
  currency: string;
  method: string;
  status: string;
  providerReference?: string | null;
  recordedByName?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

interface AdminBooking extends BookingPaymentViewInput {
  id: string;
  date?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  verifiedAt?: string | null;
  checkoutId?: string | null;
  gatewayReference?: string | null;
  gatewayTransactionId?: string | null;
  location?: string | null;
  clientName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  businessName?: string | null;
  businessEmail?: string | null;
  businessPhone?: string | null;
  businessAddress?: string | null;
  serviceName?: string | null;
  staffName?: string | null;
  client?: { name?: string; email?: string; phoneNumber?: string };
  business?: { name?: string; email?: string; phone?: string; address?: string };
  service?: { name?: string };
  staff?: { name?: string };
}

interface BookingPaymentDetails {
  booking?: AdminBooking;
  records?: BookingPaymentRecord[];
}

const statusColors: Record<string, string> = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  awaiting_payment: 'bg-gray-50 text-gray-700 border-gray-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  'in-progress': 'bg-purple-50 text-purple-700 border-purple-200',
};

const paymentStatusColors: Record<string, string> = {
  awaiting_payment: 'bg-gray-50 text-gray-700 border-gray-200',
  held_in_escrow: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  installment_balance_pending: 'bg-amber-50 text-amber-700 border-amber-200',
  refund_pending: 'bg-orange-50 text-orange-700 border-orange-200',
  paid_to_business: 'bg-blue-50 text-blue-700 border-blue-200',
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  refunded: 'bg-gray-50 text-gray-700 border-gray-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
};

const recordColors: Record<string, string> = {
  completed: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  processing: 'bg-blue-50 text-blue-700',
  failed: 'bg-red-50 text-red-700',
};

const kindLabels: Record<string, string> = {
  gateway_payment: 'Gateway payment',
  wallet_payment: 'Wallet payment',
  direct_payment: 'Direct payment',
  gateway_refund: 'Gateway refund',
  direct_refund: 'Direct refund',
  wallet_payout: 'Wallet credit',
  wallet_payout_reversal: 'Wallet reversal',
  fee_debt_accrued: 'Fee debt accrued',
  fee_debt_offset: 'Fee debt offset',
  refund_debt_accrued: 'Refund funding debt',
};

const formatTime = (dateString?: string | Date | null) => (
  dateString
    ? new Date(dateString).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : '—'
);

function DetailRow({ label, value, accent = false }: { label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-3 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className={`break-all text-right text-sm font-medium ${accent ? 'text-[#795825]' : 'text-slate-900'}`}>
        {value}
      </span>
    </div>
  );
}

export default function BookingDetailsPage() {
  const params = useParams();
  const bookingId = String(params.id);

  const { data: bookings, isLoading: bookingsLoading } = useQuery<AdminBooking[]>({
    queryKey: ['bookings-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/bookings');
      return Array.isArray(response.data) ? response.data as AdminBooking[] : response.data?.data || [];
    },
  });

  const { data: paymentDetails, isLoading: paymentsLoading, error: paymentsError } = useQuery<BookingPaymentDetails>({
    queryKey: ['admin-booking-payments', bookingId],
    queryFn: async () => {
      const response = await apiClient.get(`/bookings/${bookingId}/payments`);
      return response.data;
    },
  });

  const booking = paymentDetails?.booking || (bookings || []).find(
    (item) => String(item.id) === bookingId,
  );

  if (bookingsLoading || paymentsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-[#B28B53] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-slate-500 text-sm">{paymentsError ? 'Unable to load this booking.' : 'Booking not found'}</p>
        <Link href="/dashboard/bookings" className="text-[#795825] text-sm font-medium hover:underline">
          <ArrowLeft className="inline h-4 w-4 mr-1" /> Back to Bookings
        </Link>
      </div>
    );
  }

  const payment = getBookingPaymentView(booking);
  const records: BookingPaymentRecord[] = paymentDetails?.records || [];
  const gatewayPayment = records.find((record) => record.kind === 'gateway_payment');
  const directPayment = records.find((record) => record.kind === 'direct_payment');
  const gatewayRefunds = records.filter((record) => record.kind === 'gateway_refund');
  const directRefunds = records.filter((record) => record.kind === 'direct_refund');
  const walletRecords = records.filter((record) => (
    record.kind.startsWith('wallet_') || record.kind.startsWith('fee_debt_') || record.kind === 'refund_debt_accrued'
  ));
  const bookingNumber = `BK-${String(booking.id).slice(-5).toUpperCase()}`;
  const status = booking.status || 'pending';
  const client = booking.client;
  const business = booking.business;
  const service = booking.service;
  const staff = booking.staff;
  const clientName = client?.name || booking.clientName || 'Client';
  const businessName = business?.name || booking.businessName || 'Business';
  const serviceName = service?.name || booking.serviceName || 'Service';
  const gatewayReference = booking.gatewayReference
    || gatewayPayment?.providerReference
    || booking.checkoutId;
  const gatewayTransactionId = booking.gatewayTransactionId || gatewayPayment?.providerReference;
  const paymentMethod = gatewayPayment?.method
    || directPayment?.method
    || booking.paymentChannel
    || 'legacy';
  const walletDisplay = payment.actualWalletCredit != null
    ? formatCurrency(payment.actualWalletCredit)
    : payment.estimatedWalletCredit != null
      ? `${formatCurrency(payment.estimatedWalletCredit)} (estimated)`
      : 'Not credited';

  const timeline = [
    { label: 'Booking created', date: booking.createdAt, description: 'Checkout and booking record created.' },
    booking.verifiedAt && { label: 'Payment verified', date: booking.verifiedAt, description: 'Upfront payment confirmed by the server.' },
    booking.updatedAt && booking.updatedAt !== booking.createdAt && {
      label: 'Booking updated',
      date: booking.updatedAt,
      description: `Current appointment status: ${formatPaymentStatus(status)}.`,
    },
    payment.settledAt && { label: 'Payment settled', date: payment.settledAt, description: 'Direct balance and wallet accounting finalized.' },
  ].filter(Boolean) as { label: string; date: string; description: string }[];

  return (
    <div className="space-y-8">
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link href="/dashboard/bookings" className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-[#795825] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to bookings
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-semibold text-slate-900">Booking #{bookingNumber}</h2>
            <span className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${statusColors[status] || statusColors.pending}`}>
              {formatPaymentStatus(status)}
            </span>
            <span className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${paymentStatusColors[payment.paymentStatus] || paymentStatusColors.pending}`}>
              {formatPaymentStatus(payment.paymentStatus)}
            </span>
          </div>
          <p className="text-slate-500 text-sm mt-1">
            Booked on {booking.createdAt ? formatDate(booking.createdAt) : '—'}
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 border border-slate-200 px-4 py-2 rounded-lg text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
        >
          <Printer className="w-3.5 h-3.5" /> Print
        </button>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm">
          <p className="text-slate-500 text-xs font-medium">Appointment Status</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">{formatPaymentStatus(status)}</p>
          <p className="text-slate-400 text-[11px] mt-1">{booking.date ? `${formatDate(booking.date)} · ${formatTime(booking.date)}` : 'No date'}</p>
        </div>
        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm">
          <p className="text-slate-500 text-xs font-medium">Payment Status</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">{formatPaymentStatus(payment.paymentStatus)}</p>
          <p className="text-slate-400 text-[11px] mt-1">{formatPaymentStatus(payment.paymentChannel)} channel</p>
        </div>
        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm">
          <p className="text-slate-500 text-xs font-medium">Payment Plan</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">{payment.planPercentage}% upfront</p>
          <p className="text-slate-400 text-[11px] mt-1">Booking value {formatCurrency(payment.bookingValue)}</p>
        </div>
        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm">
          <p className="text-slate-500 text-xs font-medium">Total Recorded Payment</p>
          <p className="text-2xl font-bold text-[#795825] mt-1">{formatCurrency(payment.totalRecordedPayment)}</p>
          <p className="text-slate-400 text-[11px] mt-1">Outstanding {formatCurrency(payment.outstandingAmount)}</p>
        </div>
        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm">
          <p className="text-slate-500 text-xs font-medium">Actual Wallet Credit</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{walletDisplay}</p>
          <p className="text-slate-400 text-[11px] mt-1">Direct collections are not wallet payouts</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2 mb-5">
                <User className="w-4 h-4 text-[#795825]" /> Client Information
              </h3>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#B28B53] to-[#795825] flex items-center justify-center text-white font-bold text-lg">
                  {clientName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">{clientName}</h4>
                  <p className="text-sm text-slate-500 flex items-center gap-2 mt-1"><Mail className="h-3.5 w-3.5" />{client?.email || booking.clientEmail || '—'}</p>
                  <p className="text-sm text-slate-500 flex items-center gap-2 mt-1"><Phone className="h-3.5 w-3.5" />{client?.phoneNumber || booking.clientPhone || '—'}</p>
                </div>
              </div>
            </section>
            <section className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2 mb-5">
                <Store className="w-4 h-4 text-[#795825]" /> Vendor / Business
              </h3>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-slate-900 flex items-center justify-center rounded-xl text-white font-bold text-lg">
                  {businessName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">{businessName}</h4>
                  <p className="text-sm text-slate-500 flex items-center gap-2 mt-1"><Mail className="h-3.5 w-3.5" />{business?.email || booking.businessEmail || '—'}</p>
                  <p className="text-sm text-slate-500 flex items-center gap-2 mt-1"><Phone className="h-3.5 w-3.5" />{business?.phone || booking.businessPhone || '—'}</p>
                </div>
              </div>
            </section>
          </div>

          <section className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2 mb-5">
              <Sparkles className="w-4 h-4 text-[#795825]" /> Service & Appointment
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <DetailRow label="Service" value={serviceName} />
              <DetailRow label="Stored booking price" value={formatCurrency(payment.bookingValue)} accent />
              <DetailRow label="Appointment date" value={booking.date ? formatDate(booking.date) : '—'} />
              <DetailRow label="Appointment time" value={formatTime(booking.date)} />
              <DetailRow label="Assigned staff" value={staff?.name || booking.staffName || 'Any staff'} />
              <DetailRow label="Location" value={booking.location || business?.address || booking.businessAddress || '—'} />
            </div>
            {booking.notes && <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{booking.notes}</p>}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <ReceiptText className="w-4 h-4 text-[#795825]" /> Payment & Settlement Breakdown
                </h3>
                <p className="text-xs text-slate-500 mt-1">Recorded customer money and business wallet accounting are shown separately.</p>
              </div>
              <Link
                href={`/dashboard/payments?bookingId=${encodeURIComponent(booking.id)}`}
                className="text-xs font-semibold text-[#795825] hover:underline"
              >
                Open filtered payment audit
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 p-6">
              <DetailRow label="Payment plan" value={`${payment.planPercentage}% upfront`} />
              <DetailRow label="Payment channel" value={formatPaymentStatus(payment.paymentChannel)} />
              <DetailRow label="Booking value" value={formatCurrency(payment.bookingValue)} />
              <DetailRow label="Upfront gateway payment" value={formatCurrency(payment.upfrontAmount)} accent />
              <DetailRow label="Direct payment recorded" value={formatCurrency(payment.directPaymentAmount)} />
              <DetailRow label="Total recorded payment" value={formatCurrency(payment.totalRecordedPayment)} accent />
              <DetailRow label="Outstanding balance" value={formatCurrency(payment.outstandingAmount)} />
              <DetailRow label="Checkout ID" value={<span className="font-mono text-xs">{booking.checkoutId || '—'}</span>} />
              <DetailRow label="Full-booking platform fee" value={`${formatCurrency(payment.platformFeeAmount)}${payment.hasRecordedFee ? '' : ' (estimated)'}`} />
              <DetailRow label="Actual wallet credit" value={walletDisplay} />
              <DetailRow label="Platform fee shortfall" value={formatCurrency(payment.feeShortfallAmount)} />
              <DetailRow label="Settlement date" value={payment.settledAt ? formatDate(payment.settledAt) : 'Not settled'} />
              <DetailRow label="Gateway refund" value={formatCurrency(payment.gatewayRefundAmount)} />
              <DetailRow label="Direct refund due" value={formatCurrency(payment.directRefundDueAmount)} />
              <DetailRow label="Direct refund recorded" value={formatCurrency(payment.directRefundRecordedAmount)} />
              <DetailRow label="Direct refund remaining" value={formatCurrency(payment.directRefundRemaining)} />
            </div>
            <div className="mx-6 mb-6 rounded-lg border border-[#d2c4b5]/20 bg-[#f8f9ff] p-4 text-xs leading-relaxed text-slate-600">
              Gateway refunds return to the original gateway transaction. Any direct refund portion is returned by the business and requires a recorded reference. Direct payments never increase the business wallet.
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#795825]" /> Payment Audit Records ({records.length})
              </h3>
            </div>
            {records.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">No payment audit records are available for this booking.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50/50 border-b border-slate-200">
                    <tr>
                      {['Record', 'Amount', 'Method', 'Status', 'Reference', 'Actor', 'Date'].map((heading) => (
                        <th key={heading} className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((record) => (
                      <tr key={record.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <p className="text-sm font-medium text-slate-900">{kindLabels[record.kind] || record.kind.replace(/_/g, ' ')}</p>
                          <p className="font-mono text-[10px] text-slate-400">{record.id.slice(0, 12)}</p>
                        </td>
                        <td className="px-5 py-3 text-sm font-semibold text-slate-900">{formatCurrency(Number(record.amount))}</td>
                        <td className="px-5 py-3 text-sm text-slate-600">{record.method?.replace(/_/g, ' ') || '—'}</td>
                        <td className="px-5 py-3"><span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${recordColors[record.status] || 'bg-gray-50 text-gray-700'}`}>{record.status}</span></td>
                        <td className="px-5 py-3 max-w-[220px] break-all font-mono text-[11px] text-slate-600">{record.providerReference || '—'}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{record.recordedByName || 'System'}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{formatDate(record.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <section className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#795825]" /> Gateway Details
            </h3>
            <DetailRow label="Method" value={paymentMethod.replace(/_/g, ' ')} />
            <DetailRow label="Checkout reference" value={<span className="font-mono text-xs">{gatewayReference || '—'}</span>} />
            <DetailRow label="Provider transaction" value={<span className="font-mono text-xs">{gatewayTransactionId || '—'}</span>} />
            <DetailRow label="Gateway refunds" value={`${gatewayRefunds.length} record${gatewayRefunds.length === 1 ? '' : 's'}`} />
            <DetailRow label="Direct refunds" value={`${directRefunds.length} record${directRefunds.length === 1 ? '' : 's'}`} />
          </section>

          <section className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#795825]" /> Wallet & Fee Accounting
            </h3>
            <DetailRow label="Actual wallet credit" value={walletDisplay} />
            <DetailRow label="Full platform fee" value={formatCurrency(payment.platformFeeAmount)} />
            <DetailRow label="Fee shortfall" value={formatCurrency(payment.feeShortfallAmount)} />
            <DetailRow label="Wallet / debt records" value={walletRecords.length} />
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              The platform fee is calculated on the full booking price. Fee shortfalls become business debt and offset future wallet credits.
            </p>
          </section>

          <section className="bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-6 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#795825]" /> Booking Timeline
            </h3>
            <div className="relative space-y-6 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
              {timeline.map((event, index) => (
                <div key={`${event.label}-${index}`} className="flex gap-3">
                  <span className="relative z-10 mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#795825] ring-4 ring-white" />
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900">{event.label}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{event.description}</p>
                    <p className="text-[10px] text-slate-400 mt-1">{event.date ? `${formatDate(event.date)} · ${formatTime(event.date)}` : '—'}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className={`p-5 border rounded-xl flex gap-3 ${payment.refundPending || payment.directRefundRemaining > 0 ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#795825]" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">{payment.refundPending ? 'Refund Obligations Open' : 'No Open Refund Obligation'}</h4>
              <p className="text-[11px] text-emerald-800 mt-1">
                {payment.refundPending || payment.directRefundRemaining > 0
                  ? `${formatCurrency(payment.directRefundRemaining)} direct refund remains to be recorded.`
                  : 'No direct refund balance is currently due from the business.'}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
