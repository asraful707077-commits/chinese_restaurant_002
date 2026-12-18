import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  accent?: string;
  loading?: 'lazy' | 'eager';
}

export function ResilientImage({
  src,
  alt,
  className = '',
  accent = '#275b4c',
  loading = 'lazy',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-6 text-center ${className}`}
        style={{
          background: `radial-gradient(circle at 30% 20%, ${accent}33, var(--surface-muted))`,
          color: 'var(--text-muted)',
        }}
        role="img"
        aria-label={alt}
      >
        <Utensils className="h-6 w-6 opacity-60 mb-2" strokeWidth={1.25} />
        <span className="font-display text-sm italic opacity-80 max-w-[18ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
