import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <Button
        type="button"
        variant="outline"
        size={variant === 'compact' ? 'sm' : 'default'}
        onClick={install}
        className="whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
        <span>Pasang Aplikasi</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size={variant === 'compact' ? 'sm' : 'default'}
          onClick={() => setShowIOSGuide(true)}
          className="whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
          <span>Pasang di iOS</span>
        </Button>

        <Dialog
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Pasang LaVa BirdCare di iPhone / iPad"
          description="Ikuti langkah singkat berikut untuk memasang aplikasi ke layar utama."
          maxWidthClass="max-w-md"
        >
          <ol className="space-y-3 text-sm text-[#14241B] dark:text-[#F2F5F0]">
            <li>1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.</li>
            <li>2. Gulir ke bawah dan pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
            <li>3. Ketuk <strong>Tambah</strong> untuk membuka LaVa BirdCare layaknya aplikasi native.</li>
          </ol>
          <div className="mt-5 flex justify-end">
            <Button type="button" onClick={() => setShowIOSGuide(false)}>
              Mengerti
            </Button>
          </div>
        </Dialog>
      </>
    );
  }

  return null;
};
