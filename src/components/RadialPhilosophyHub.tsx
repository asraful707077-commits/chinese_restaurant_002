import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { RADIAL_PHILOSOPHY_NODES } from '../lib/editorialData.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface RadialPhilosophyHubProps {
  onExploreStory: () => void;
}

/**
 * Interactive Radial Culinary Philosophy Layout.
 * Desktop arranges 6 culinary pillars around a central concentric circular medallion.
 * Mobile gracefully stacks into crisp circular-accent rows.
 */
export function RadialPhilosophyHub({ onExploreStory }: RadialPhilosophyHubProps) {
  const [activeId, setActiveId] = useState(RADIAL_PHILOSOPHY_NODES[0].id);
  const active = RADIAL_PHILOSOPHY_NODES.find((n) => n.id === activeId) || RADIAL_PHILOSOPHY_NODES[0];

  return (
    <div className="w-full">
      {/* Desktop Radial Orbital Stage */}
      <div className="hidden lg:flex relative mx-auto h-[600px] w-full max-w-[920px] items-center justify-center">
        {/* Outer & Inner Concentric Guide Rings */}
        <div
          className="pointer-events-none absolute h-[520px] w-[520px] rounded-full border border-dashed opacity-45"
          style={{ borderColor: 'var(--border-strong)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute h-[380px] w-[380px] rounded-full border opacity-30"
          style={{ borderColor: 'var(--primary)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute h-[585px] w-[585px] rounded-full border opacity-20"
          style={{ borderColor: 'var(--primary)' }}
          aria-hidden="true"
        />

        {/* Central Circular Readout Medallion */}
        <div
          className="relative z-10 flex h-[310px] w-[310px] flex-col items-center justify-center rounded-full border p-7 text-center overflow-hidden"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col items-center"
            >
              <div className="h-16 w-16 rounded-full overflow-hidden mb-3 border p-0.5" style={{ borderColor: 'var(--primary)' }}>
                <ResilientImage src={active.imageUrl} alt={active.title} className="h-full w-full rounded-full object-cover theme-photo" />
              </div>
              <div className="text-[11px] tracking-widest mb-0.5" style={{ color: 'var(--primary)' }}>
                {active.chinese} · {active.metric}
              </div>
              <h3 className="font-display text-3xl font-normal leading-tight" style={{ color: 'var(--text)' }}>
                {active.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed max-w-[210px]" style={{ color: 'var(--text-secondary)' }}>
                {active.summary}
              </p>
              <button
                type="button"
                onClick={onExploreStory}
                className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--primary)' }}
              >
                Read craft notes
                <ArrowRight className="h-3 w-3" />
              </button>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* 6 Orbital Interactive Circular Nodes */}
        {RADIAL_PHILOSOPHY_NODES.map((node) => {
          const isActive = node.id === activeId;
          const rad = (node.angleDeg * Math.PI) / 180;
          const rx = 285;
          const ry = 250;
          const x = Math.cos(rad) * rx;
          const y = Math.sin(rad) * ry;

          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setActiveId(node.id)}
              onMouseEnter={() => setActiveId(node.id)}
              style={{
                transform: `translate(${x}px, ${y}px)`,
                borderColor: isActive ? 'var(--primary)' : 'var(--border)',
                backgroundColor: isActive ? 'var(--cta-bg)' : 'var(--surface)',
                color: isActive ? 'var(--cta-ink)' : 'var(--text)',
                boxShadow: isActive ? 'var(--shadow-soft)' : 'var(--shadow-float)',
              }}
              className="absolute z-20 flex items-center gap-3 rounded-full border pl-1.5 pr-5 py-1.5 text-left cursor-pointer transition-all duration-300 hover:scale-105"
            >
              <span className="h-11 w-11 shrink-0 rounded-full overflow-hidden border" style={{ borderColor: isActive ? 'rgba(255,255,255,0.4)' : 'var(--border-strong)' }}>
                <ResilientImage src={node.imageUrl} alt={node.title} className="h-full w-full rounded-full object-cover" />
              </span>
              <div>
                <div className="text-xs font-medium leading-tight whitespace-nowrap">{node.title}</div>
                <div className="text-[10px] opacity-75 font-mono leading-tight mt-0.5 whitespace-nowrap">
                  {node.metric} · {node.chinese}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Mobile & Tablet Clean Stacked Selector */}
      <div className="lg:hidden space-y-6">
        <div
          className="mx-auto flex flex-col items-center text-center rounded-[40px] border p-7"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-soft)' }}
        >
          <div className="h-24 w-24 rounded-full overflow-hidden mb-4 border-2 p-1" style={{ borderColor: 'var(--primary)' }}>
            <ResilientImage src={active.imageUrl} alt={active.title} className="h-full w-full rounded-full object-cover theme-photo" />
          </div>
          <div className="text-xs font-mono mb-1" style={{ color: 'var(--primary)' }}>
            {active.chinese} · {active.metric} ({active.metricLabel})
          </div>
          <h3 className="font-display text-3xl font-normal">{active.title}</h3>
          <p className="mt-2 text-xs leading-relaxed max-w-sm" style={{ color: 'var(--text-secondary)' }}>
            {active.summary}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {RADIAL_PHILOSOPHY_NODES.map((node) => {
            const isActive = node.id === activeId;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setActiveId(node.id)}
                className="flex items-center gap-2.5 rounded-full border p-1.5 pr-3 text-left cursor-pointer transition-all"
                style={{
                  borderColor: isActive ? 'var(--primary)' : 'var(--border)',
                  backgroundColor: isActive ? 'var(--cta-bg)' : 'var(--surface)',
                  color: isActive ? 'var(--cta-ink)' : 'var(--text)',
                }}
              >
                <span className="h-9 w-9 shrink-0 rounded-full overflow-hidden">
                  <ResilientImage src={node.imageUrl} alt={node.title} className="h-full w-full object-cover" />
                </span>
                <span className="text-xs font-medium leading-tight truncate">{node.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
