'use client';

import { Modal } from './modal';
import { Button } from './button';
import { AlertTriangle, CheckCircle, XCircle, Info, AlertCircle } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'success';
  isPending?: boolean;
  pendingLabel?: string;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isPending = false,
  pendingLabel = 'Processing...',
}: ConfirmDialogProps) {
  const iconMap = {
    danger: { icon: AlertTriangle, color: '#dc2626', bg: '#fef2f2' },
    warning: { icon: AlertCircle, color: '#f59e0b', bg: '#fffbeb' },
    success: { icon: CheckCircle, color: '#16a34a', bg: '#dcfce7' },
  };

  const buttonClassMap = {
    danger: 'bg-red-500 hover:bg-red-600 text-white',
    warning: 'bg-amber-500 hover:bg-amber-600 text-white',
    success: 'bg-green-500 hover:bg-green-600 text-white',
  };

  const { icon: Icon, color, bg } = iconMap[variant];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: bg }}>
            <Icon className="w-5 h-5" style={{ color }} />
          </div>
          <p className="text-sm text-[#5f5e5e] pt-2">{message}</p>
        </div>
        <div className="flex gap-3 justify-end">
          <Button
            variant="outline"
            onClick={onClose}
            className="border-[#d2c4b5]/50 text-[#5f5e5e] hover:bg-gray-50"
          >
            {cancelLabel}
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isPending}
            className={buttonClassMap[variant]}
          >
            {isPending ? pendingLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface AlertDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  variant?: 'success' | 'error' | 'warning' | 'info';
}

export function AlertDialog({
  isOpen,
  onClose,
  title,
  message,
  variant = 'info',
}: AlertDialogProps) {
  const iconMap = {
    success: { icon: CheckCircle, color: '#16a34a', bg: '#dcfce7' },
    error: { icon: XCircle, color: '#dc2626', bg: '#fef2f2' },
    warning: { icon: AlertTriangle, color: '#f59e0b', bg: '#fffbeb' },
    info: { icon: Info, color: '#2563eb', bg: '#eff6ff' },
  };

  const { icon: Icon, color, bg } = iconMap[variant];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: bg }}>
            <Icon className="w-5 h-5" style={{ color }} />
          </div>
          <p className="text-sm text-[#5f5e5e] pt-2">{message}</p>
        </div>
        <div className="flex justify-end">
          <Button onClick={onClose}>
            OK
          </Button>
        </div>
      </div>
    </Modal>
  );
}
