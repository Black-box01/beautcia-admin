import { create } from 'zustand';

/**
 * Filter an array of items by the global date range.
 * Each item must have a date field accessible by dateField.
 * Returns the original array if no date range is set.
 */
export function filterByDateRange<T>(
  items: T[],
  dateFrom: string | null,
  dateTo: string | null,
  dateField: keyof T = 'createdAt' as keyof T
): T[] {
  if (!dateFrom && !dateTo) return items;
  return items.filter((item) => {
    const raw = item[dateField];
    if (!raw) return true; // keep items with no date
    const date = new Date(raw as unknown as string);
    if (isNaN(date.getTime())) return true;
    if (dateFrom) {
      const from = new Date(dateFrom);
      from.setHours(0, 0, 0, 0);
      if (date < from) return false;
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      if (date > to) return false;
    }
    return true;
  });
}

interface DashboardStore {
  // Date filter
  dateFrom: string | null; // ISO date string YYYY-MM-DD
  dateTo: string | null;
  setDateRange: (from: string | null, to: string | null) => void;
  resetDateRange: () => void;

  // Export registry — pages register their export fn keyed by pathname
  exportRegistry: Record<string, () => void>;
  registerExport: (pathname: string, fn: () => void) => void;
  unregisterExport: (pathname: string) => void;
}

export const useDashboardStore = create<DashboardStore>()((set) => ({
  // Date filter state
  dateFrom: null,
  dateTo: null,

  setDateRange: (from, to) => set({ dateFrom: from, dateTo: to }),
  resetDateRange: () => set({ dateFrom: null, dateTo: null }),

  // Export registry
  exportRegistry: {},

  registerExport: (pathname, fn) =>
    set((state) => ({
      exportRegistry: { ...state.exportRegistry, [pathname]: fn },
    })),

  unregisterExport: (pathname) =>
    set((state) => {
      const { [pathname]: _, ...rest } = state.exportRegistry;
      return { exportRegistry: rest };
    }),
}));
