import { useMemo } from 'react';
import { mulberry32 } from '@/lib/math';

export interface ProceduralFibreArtProps {
  assetId: string;
  className?: string;
}

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function ProceduralFibreArt({ assetId, className = '' }: ProceduralFibreArtProps) {
  const paths = useMemo(() => {
    const rng = mulberry32(hashId(assetId));
    const count = 14;
    const list: { d: string; opacity: number; width: number }[] = [];

    const startY = 30 + rng() * 60;
    for (let i = 0; i < count; i += 1) {
      const spread = (i / (count - 1) - 0.5) * 90;
      const cx1 = 90 + (rng() - 0.5) * 40;
      const cy1 = startY + spread * 0.45 + (rng() - 0.5) * 24;
      const cx2 = 190 + (rng() - 0.5) * 40;
      const cy2 = 60 + spread * 0.85 + (rng() - 0.5) * 28;
      const endY = 60 + spread;
      list.push({
        d: `M 0 ${startY.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, 280 ${endY.toFixed(1)}`,
        opacity: Number((0.18 + rng() * 0.52).toFixed(2)),
        width: Number((0.8 + rng() * 1.1).toFixed(2)),
      });
    }
    return list;
  }, [assetId]);

  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden rounded-md border border-line bg-stage ${className}`}
    >
      <svg viewBox="0 0 280 120" className="block h-full w-full" preserveAspectRatio="none">
        <defs>
          <radialGradient id={`g-${assetId}`} cx="85%" cy="50%" r="85%">
            <stop offset="0%" stopColor="#f7e6c4" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#e7bd64" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0e0904" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="280" height="120" fill={`url(#g-${assetId})`} />
        {paths.map((p, i) => (
          <path
            key={i}
            d={p.d}
            fill="none"
            stroke="#e7bd64"
            strokeOpacity={p.opacity}
            strokeWidth={p.width}
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
}
