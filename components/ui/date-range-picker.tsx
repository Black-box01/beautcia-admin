'use client';

import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { format, subDays, startOfMonth } from 'date-fns';
import { cn } from '@/lib/utils';
import { useDashboardStore } from '@/lib/dashboard-store';

interface Preset {
  label: string;
  getFrom: () => string | null;
  getTo: () => string | null;
}

const PRESETS: Preset[] = [
  { label: 'All Time', getFrom: () => null, getTo: () => null },
  { label: 'Today', getFrom: () => format(new Date(), 'yyyy-MM-dd'), getTo: () => format(new Date(), 'yyyy-MM-dd') },
  { label: 'Last 7 Days', getFrom: () => format(subDays(new Date(), 6), 'yyyy-MM-dd'), getTo: () => format(new Date(), 'yyyy-MM-dd') },
  { label: 'This Month', getFrom: () => format(startOfMonth(new Date()), 'yyyy-MM-dd'), getTo: () => format(new Date(), 'yyyy-MM-dd') },
  { label: 'Last 30 Days', getFrom: () => format(subDays(new Date(), 29), 'yyyy-MM-dd'), getTo: () => format(new Date(), 'yyyy-MM-dd') },
  { label: 'Last 3 Months', getFrom: () => format(subDays(new Date(), 89), 'yyyy-MM-dd'), getTo: () => format(new Date(), 'yyyy-MM-dd') },
];

export function DateRangePicker() {
  const [open, setOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [activePreset, setActivePreset] = useState('All Time');
  const ref = useRef<HTMLDivElement>(null);

  const { dateFrom, dateTo, setDateRange, resetDateRange } = useDashboardStore();

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const applyPreset = (preset: Preset) => {
    setActivePreset(preset.label);
    setCustomFrom('');
    setCustomTo('');
    const from = preset.getFrom();
    const to = preset.getTo();
    if (!from) {
      resetDateRange();
    } else {
      setDateRange(from, to);
    }
  };

  const applyCustom = () => {
    if (customFrom || customTo) {
      setActivePreset('Custom');
      setDateRange(customFrom || null, customTo || null);
    }
  };

  const handleReset = () => {
    setActivePreset('All Time');
    setCustomFrom('');
    setCustomTo('');
    resetDateRange();
    setOpen(false);
  };

  // Display text
  const displayText = !dateFrom && !dateTo
    ? 'All Time'
    : dateFrom && dateTo
      ? `${format(new Date(dateFrom), 'MMM d')} – ${format(new Date(dateTo), 'MMM d, yyyy')}`
      : dateFrom
        ? `From ${format(new Date(dateFrom), 'MMM d, yyyy')}`
        : dateTo
          ? `Until ${format(new Date(dateTo), 'MMM d, yyyy')}`
          : 'All Time';

  return (
    <div className="relative hidden md:block" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#d2c4b5]/50 shadow-sm text-xs text-[#5f5e5e] hover:border-[#B28B53]/50 transition-colors"
      >
        <Calendar className="w-4 h-4" />
        <span>{displayText}</span>
        <ChevronDown className={cn('w-4 h-4 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl border border-[#d2c4b5]/30 shadow-xl z-50">
          {/* Presets */}
          <div className="p-3 space-y-1">
            <p className="text-[10px] font-bold text-[#807568] uppercase tracking-widest mb-2">Quick Select</p>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => applyPreset(preset)}
                className={cn(
                  'w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                  activePreset === preset.label
                    ? 'bg-[#B28B53]/10 text-[#795825]'
                    : 'text-[#0b1c30] hover:bg-[#B28B53]/5'
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Custom Range */}
          <div className="border-t border-[#d2c4b5]/20 p-3 space-y-3">
            <p className="text-[10px] font-bold text-[#807568] uppercase tracking-widest">Custom Range</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-[#807568] mb-1 block">From</label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-[#d2c4b5]/30 rounded-lg bg-[#f8f9ff] focus:outline-none focus:border-[#B28B53]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#807568] mb-1 block">To</label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-[#d2c4b5]/30 rounded-lg bg-[#f8f9ff] focus:outline-none focus:border-[#B28B53]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleReset}
                className="flex-1 px-3 py-2 text-xs font-medium text-[#5f5e5e] border border-[#d2c4b5]/30 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Reset
              </button>
              <button
                onClick={() => { applyCustom(); setOpen(false); }}
                className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-[#795825] rounded-lg hover:bg-[#6a4d20] transition-colors"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
