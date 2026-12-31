import React from 'react';

type ConfettiPiece = {
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  color: string;
  kind: 'star' | 'ribbon' | 'spark';
};

const NEW_YEAR_PIECES: ConfettiPiece[] = [
  { left: '4%', size: 11, duration: 9.5, delay: 0, opacity: 0.72, color: 'text-amber-400', kind: 'star' },
  { left: '10%', size: 10, duration: 12, delay: -3, opacity: 0.65, color: 'bg-amber-400', kind: 'ribbon' },
  { left: '17%', size: 9, duration: 8.5, delay: -5, opacity: 0.68, color: 'text-yellow-300', kind: 'spark' },
  { left: '24%', size: 10, duration: 11, delay: -1.5, opacity: 0.6, color: 'bg-emerald-400', kind: 'ribbon' },
  { left: '31%', size: 12, duration: 10, delay: -7, opacity: 0.66, color: 'text-amber-300', kind: 'star' },
  { left: '38%', size: 9, duration: 13, delay: -4, opacity: 0.58, color: 'bg-indigo-400', kind: 'ribbon' },
  { left: '45%', size: 11, duration: 9.2, delay: -2, opacity: 0.7, color: 'text-amber-400', kind: 'spark' },
  { left: '53%', size: 10, duration: 11.5, delay: -6, opacity: 0.62, color: 'bg-rose-400', kind: 'ribbon' },
  { left: '60%', size: 12, duration: 8.8, delay: -1, opacity: 0.72, color: 'text-yellow-400', kind: 'star' },
  { left: '68%', size: 10, duration: 12.5, delay: -8, opacity: 0.6, color: 'bg-sky-400', kind: 'ribbon' },
  { left: '75%', size: 9, duration: 9.4, delay: -3.5, opacity: 0.68, color: 'text-amber-300', kind: 'spark' },
  { left: '82%', size: 10, duration: 10.6, delay: -5.5, opacity: 0.64, color: 'bg-amber-300', kind: 'ribbon' },
  { left: '89%', size: 12, duration: 11.2, delay: -2.5, opacity: 0.7, color: 'text-amber-400', kind: 'star' },
  { left: '95%', size: 9, duration: 13.4, delay: -7.5, opacity: 0.58, color: 'bg-emerald-400', kind: 'ribbon' },
  { left: '14%', size: 11, duration: 14, delay: -9, opacity: 0.55, color: 'text-indigo-300', kind: 'star' },
  { left: '64%', size: 9, duration: 8.2, delay: -4.2, opacity: 0.65, color: 'text-amber-300', kind: 'spark' },
];

export const NewYearCelebration: React.FC = React.memo(() => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    >
      {NEW_YEAR_PIECES.map((piece, idx) =>
        piece.kind === 'ribbon' ? (
          <span
            key={idx}
            className={`animate-confetti absolute -top-6 rounded-sm shadow-sm ${piece.color}`}
            style={{
              left: piece.left,
              width: `${Math.max(4, Math.round(piece.size * 0.48))}px`,
              height: `${Math.round(piece.size * 1.1)}px`,
              opacity: piece.opacity,
              animationDuration: `${piece.duration}s`,
              animationDelay: `${piece.delay}s`,
            }}
          />
        ) : (
          <span
            key={idx}
            className={`animate-confetti absolute -top-6 drop-shadow-[0_1px_3px_rgba(245,158,11,0.35)] ${piece.color}`}
            style={{
              left: piece.left,
              fontSize: `${piece.size}px`,
              opacity: piece.opacity,
              animationDuration: `${piece.duration}s`,
              animationDelay: `${piece.delay}s`,
            }}
          >
            {piece.kind === 'star' ? '✦' : '✨'}
          </span>
        )
      )}
    </div>
  );
});
