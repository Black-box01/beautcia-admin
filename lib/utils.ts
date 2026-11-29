import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
  }).format(amount);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export function formatDateShort(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(date));
}

export function truncate(str: string, length: number): string {
  return str.length > length ? str.substring(0, length) + '...' : str;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getBookingServicePrice(booking: {
  servicePrice?: number | string | null;
  serviceHomeServicePrice?: number | string | null;
  serviceOnSitePrice?: number | string | null;
  notes?: string | null;
}): number {
  const notes = (booking.notes || '').toLowerCase();
  const homePrice = Number(booking.serviceHomeServicePrice);
  const onSitePrice = Number(booking.serviceOnSitePrice);

  if (notes.includes('home') && Number.isFinite(homePrice) && booking.serviceHomeServicePrice != null) {
    return homePrice;
  }
  if (
    (notes.includes('on-site') || notes.includes('onsite') || notes.includes('office')) &&
    Number.isFinite(onSitePrice) &&
    booking.serviceOnSitePrice != null
  ) {
    return onSitePrice;
  }

  return Number(booking.servicePrice) || 0;
}

export function calculatePlatformFee(
  servicePrice: number,
  platformFeeRate: number,
): number {
  return roundMoney(servicePrice * platformFeeRate / 100);
}

export function getBookingSettlement(booking: {
  servicePrice?: number | string | null;
  serviceHomeServicePrice?: number | string | null;
  serviceOnSitePrice?: number | string | null;
  notes?: string | null;
  platformFeeRate?: number | string | null;
  platformFeeAmount?: number | string | null;
  businessPaymentAmount?: number | string | null;
}) {
  const servicePrice = roundMoney(getBookingServicePrice(booking));
  const platformFeeRate = Number(booking.platformFeeRate ?? 10);
  const estimatedFee = calculatePlatformFee(servicePrice, platformFeeRate);
  const platformFee = booking.platformFeeAmount != null
    ? roundMoney(Number(booking.platformFeeAmount))
    : estimatedFee;
  const businessPayment = booking.businessPaymentAmount != null
    ? roundMoney(Number(booking.businessPaymentAmount))
    : roundMoney(servicePrice - platformFee);

  return {
    servicePrice,
    platformFeeRate,
    platformFee,
    businessPayment,
    hasRecordedFee: booking.platformFeeAmount != null,
    hasRecordedPayout: booking.businessPaymentAmount != null,
  };
}

export interface BookingPaymentViewInput {
  servicePrice?: number | string | null;
  serviceHomeServicePrice?: number | string | null;
  serviceOnSitePrice?: number | string | null;
  notes?: string | null;
  status?: string | null;
  paymentStatus?: string | null;
  paymentChannel?: string | null;
  paymentPlanPercentage?: number | string | null;
  requiresDirectPayment?: boolean | null;
  upfrontAmount?: number | string | null;
  directPaymentAmount?: number | string | null;
  totalRecordedPayment?: number | string | null;
  outstandingAmount?: number | string | null;
  platformFeeRate?: number | string | null;
  platformFeeAmount?: number | string | null;
  businessPaymentAmount?: number | string | null;
  platformFeeShortfallAmount?: number | string | null;
  gatewayRefundAmount?: number | string | null;
  directRefundDueAmount?: number | string | null;
  directRefundRecordedAmount?: number | string | null;
  settledAt?: string | Date | null;
}

const LEGACY_RECORDED_PAYMENT_STATUSES = new Set([
  'paid',
  'held_in_escrow',
  'paid_to_business',
]);

export function getBookingPaymentView(booking: BookingPaymentViewInput) {
  const bookingValue = roundMoney(getBookingServicePrice(booking));
  const paymentStatus = booking.paymentStatus || 'pending';
  const planPercentage = Number(booking.paymentPlanPercentage ?? 100);
  const hasRecordedUpfront = booking.upfrontAmount != null;
  const legacyFullPayment = !hasRecordedUpfront
    && LEGACY_RECORDED_PAYMENT_STATUSES.has(paymentStatus);
  const upfrontAmount = roundMoney(Number(
    booking.upfrontAmount ?? (legacyFullPayment ? bookingValue : 0),
  ));
  const directPaymentAmount = roundMoney(Number(booking.directPaymentAmount ?? 0));
  const totalRecordedPayment = roundMoney(Number(
    booking.totalRecordedPayment ?? (legacyFullPayment ? bookingValue : upfrontAmount),
  ));
  const outstandingAmount = roundMoney(Math.max(Number(
    booking.outstandingAmount ?? (booking.requiresDirectPayment
      ? bookingValue - upfrontAmount
      : 0),
  ), 0));
  const settlement = getBookingSettlement(booking);
  const actualWalletCredit = booking.settledAt != null && booking.businessPaymentAmount != null
    ? roundMoney(Number(booking.businessPaymentAmount))
    : null;
  const automaticPayoutEligible = booking.status === 'completed'
    && paymentStatus === 'held_in_escrow'
    && !booking.requiresDirectPayment;
  const gatewayRefundAmount = roundMoney(Number(booking.gatewayRefundAmount ?? 0));
  const directRefundDueAmount = roundMoney(Number(booking.directRefundDueAmount ?? 0));
  const directRefundRecordedAmount = roundMoney(Number(booking.directRefundRecordedAmount ?? 0));

  return {
    bookingValue,
    paymentStatus,
    planPercentage,
    paymentChannel: booking.paymentChannel || 'legacy',
    upfrontAmount,
    directPaymentAmount,
    totalRecordedPayment,
    outstandingAmount,
    platformFeeRate: settlement.platformFeeRate,
    platformFeeAmount: settlement.platformFee,
    hasRecordedFee: settlement.hasRecordedFee,
    actualWalletCredit,
    estimatedWalletCredit: actualWalletCredit == null && automaticPayoutEligible
      ? settlement.businessPayment
      : null,
    feeShortfallAmount: roundMoney(Number(booking.platformFeeShortfallAmount ?? 0)),
    gatewayRefundAmount,
    directRefundDueAmount,
    directRefundRecordedAmount,
    directRefundRemaining: roundMoney(Math.max(
      directRefundDueAmount - directRefundRecordedAmount,
      0,
    )),
    settledAt: booking.settledAt ?? null,
    refundPending: paymentStatus === 'refund_pending',
    automaticPayoutEligible,
  };
}

export function formatPaymentStatus(status?: string | null): string {
  return (status || 'pending').replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}
