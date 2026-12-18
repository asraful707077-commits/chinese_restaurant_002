import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/**
 * Full-circle scroll-to-top button with a subtle concentric scaling fill.
 * Uses only complete 360° circles — zero partial arcs or semicircular gauges.
 */
export function ScrollProgressRing() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      setProgress(pct);
      setVisible(scrollTop > 380);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  if (!visible) return null;

  const innerScale = 0.25 + progress * 0.75;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label={`Scroll back to top (${Math.round(progress * 100)}% read)`}
      className="hidden lg:flex fixed bottom-7 right-7 z-40 h-12 w-12 items-center justify-center rounded-full glass-panel border cursor-pointer transition-transform hover:scale-110 overflow-hidden"
      style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
    >
      {/* Complete concentric scaling full-circle progress fill */}
      <span
        className="pointer-events-none absolute inset-1.5 rounded-full transition-transform duration-150"
        style={{
          backgroundColor: 'var(--accent-soft)',
          transform: `scale(${innerScale})`,
        }}
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute inset-1 rounded-full border"
        style={{ borderColor: 'var(--border)' }}
        aria-hidden="true"
      />
      <ArrowUp className="h-4 w-4 relative z-10" strokeWidth={1.8} />
    </button>
  );
}
