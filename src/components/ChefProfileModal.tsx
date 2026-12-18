import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import type { ChefProfile } from '../lib/editorialData.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface ChefProfileModalProps {
  chef: ChefProfile | null;
  onClose: () => void;
  onExploreSignature?: (dishId?: string) => void;
}

export function ChefProfileModal({ chef, onClose, onExploreSignature }: ChefProfileModalProps) {
  useEffect(() => {
    if (!chef) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chef, onClose]);

  return (
    <AnimatePresence>
      {chef && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl overflow-hidden rounded-[40px] border p-7 sm:p-10"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-6 right-6 flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
              aria-label="Close chef profile"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-col sm:flex-row items-center gap-6 mb-6">
              {chef.imageUrl ? (
                <div className="h-32 w-32 shrink-0 rounded-full overflow-hidden border-2 p-1" style={{ borderColor: 'var(--border-strong)' }}>
                  <ResilientImage
                    src={chef.imageUrl}
                    alt={chef.name}
                    className="h-full w-full rounded-full object-cover object-top theme-photo"
                  />
                </div>
              ) : (
                <div
                  className="h-32 w-32 shrink-0 rounded-full flex flex-col items-center justify-center border-2"
                  style={{ borderColor: 'var(--border-strong)', backgroundColor: chef.accent, color: '#f8f5ef' }}
                >
                  <span className="font-display text-4xl leading-none">{chef.chineseName}</span>
                  <span className="font-mono text-[10px] tracking-[0.2em] mt-1.5 opacity-80">{chef.monogram}</span>
                </div>
              )}

              <div className="text-center sm:text-left">
                <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                  {chef.chineseName} · {chef.experience} Experience
                </div>
                <h3 className="font-display text-4xl font-normal leading-tight">{chef.name}</h3>
                <div className="text-sm font-medium mt-1" style={{ color: 'var(--primary)' }}>
                  {chef.title}
                </div>
              </div>
            </div>

            <blockquote className="rounded-[24px] border p-4 mb-5 font-display text-xl italic leading-relaxed" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
              &ldquo;{chef.philosophy}&rdquo;
            </blockquote>

            <p className="text-sm leading-relaxed mb-5" style={{ color: 'var(--text-secondary)' }}>
              {chef.fullBio}
            </p>

            <div className="mb-6">
              <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                Culinary Lineage &amp; Training
              </div>
              <div className="flex flex-wrap gap-2">
                {chef.training.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border px-3.5 py-1.5 text-xs"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', color: 'var(--text-secondary)' }}
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Signature Work: <strong className="font-medium" style={{ color: 'var(--text)' }}>{chef.signatureDishName}</strong>
              </div>
              {onExploreSignature && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExploreSignature(chef.signatureDishId);
                  }}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  Explore Dish
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
