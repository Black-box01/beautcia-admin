import { useEffect, useRef } from 'react';
import { useDashboardStore } from '@/lib/dashboard-store';

/**
 * Hook for pages to register their export function with the global navbar.
 * The export function is called when the navbar Export button is clicked
 * on the page matching the given pathname.
 */
export function useRegisterExport(pathname: string, exportFn: () => void) {
  const registerExport = useDashboardStore((s) => s.registerExport);
  const unregisterExport = useDashboardStore((s) => s.unregisterExport);

  // Keep a stable ref to the latest export function
  const fnRef = useRef(exportFn);
  fnRef.current = exportFn;

  useEffect(() => {
    const stableFn = () => fnRef.current();
    registerExport(pathname, stableFn);
    return () => unregisterExport(pathname);
  }, [pathname, registerExport, unregisterExport]);
}
