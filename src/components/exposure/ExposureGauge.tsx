import { EXPOSURE_LEVEL_LABELS, type ExposureLevel } from '@/lib/exposure';

const SEGMENTS: Array<{ level: ExposureLevel; color: string }> = [
  { level: 'low', color: '#14b8a6' },
  { level: 'elevated', color: '#f5a524' },
  { level: 'high', color: '#fb7a3c' },
  { level: 'critical', color: '#ff4d4f' },
];

export const LEVEL_TEXT_CLASS: Record<ExposureLevel, string> = {
  low: 'text-safe-400',
  elevated: 'text-warn-400',
  high: 'text-[#fb7a3c]',
  critical: 'text-signal-400',
};

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 180) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

/** A half-dial: four bands, a needle at the level. Static SVG, no motion needed. */
export function ExposureGauge({ level, score, max }: { level: ExposureLevel; score: number; max: number }) {
  const index = SEGMENTS.findIndex((s) => s.level === level);
  // Needle sits in the middle of its band, nudged by the score inside the band.
  const bandStart = index * 45;
  const within = Math.min(1, Math.max(0, score / max));
  const angle = Math.min(bandStart + 40, Math.max(bandStart + 5, within * 180));
  const tip = polar(100, 100, 70, angle);
  return (
    <figure className="flex flex-col items-center" aria-label={`Exposure: ${EXPOSURE_LEVEL_LABELS[level]}, ${score} of ${max}`}>
      <svg viewBox="0 0 200 112" className="w-full max-w-[260px]" role="img" aria-hidden="true">
        {SEGMENTS.map((s, i) => (
          <path
            key={s.level}
            d={arc(100, 100, 80, i * 45 + 1.5, (i + 1) * 45 - 1.5)}
            stroke={s.color}
            strokeOpacity={i === index ? 1 : 0.25}
            strokeWidth={16}
            fill="none"
            strokeLinecap="butt"
          />
        ))}
        <line x1="100" y1="100" x2={tip.x.toFixed(2)} y2={tip.y.toFixed(2)} stroke="#eef2f6" strokeWidth="3" strokeLinecap="round" />
        <circle cx="100" cy="100" r="6" fill="#eef2f6" />
      </svg>
      <figcaption className="-mt-1 text-center">
        <span className={`block text-3xl font-bold tracking-tight ${LEVEL_TEXT_CLASS[level]}`}>{EXPOSURE_LEVEL_LABELS[level]}</span>
        <span className="font-mono text-xs text-console-400">exposure score {score}/{max}</span>
      </figcaption>
    </figure>
  );
}
