import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { fetchAuthenticatedPhotoBlobUrl } from '../services/api';
import { Skeleton } from './ui/dialog';

interface ProtectedBirdPhotoProps {
  src: string;
  alt: string;
  className?: string;
}

function isDirectImageUrl(url: string): boolean {
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:') ||
    url.startsWith('/src/') ||
    url.startsWith('/assets/')
  );
}

export const ProtectedBirdPhoto: React.FC<ProtectedBirdPhotoProps> = ({
  src,
  alt,
  className = 'h-full w-full object-cover',
}) => {
  const direct = isDirectImageUrl(src);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(direct ? src : null);
  const [loading, setLoading] = useState(!direct);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isDirectImageUrl(src)) {
      setResolvedUrl(src);
      setLoading(false);
      setFailed(false);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;

    setLoading(true);
    setFailed(false);

    fetchAuthenticatedPhotoBlobUrl(src)
      .then((url) => {
        if (!active) {
          if (url.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        if (url.startsWith('blob:')) createdUrl = url;
        setResolvedUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src]);

  if (loading) {
    return <Skeleton className="h-full w-full rounded-none" />;
  }

  if (failed || !resolvedUrl) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F1F5F0] text-[#52665A] dark:bg-[#1A2D23] dark:text-[#9EB3A6]">
        <ImageOff className="h-6 w-6" />
        <span className="text-xs">Foto tidak dapat dimuat</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
