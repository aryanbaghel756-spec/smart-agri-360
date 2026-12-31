import React from 'react';

const SNOWFLAKES = [
  { left: '4%', size: 10, duration: 9, delay: 0, opacity: 0.7 },
  { left: '11%', size: 14, duration: 12, delay: -3, opacity: 0.55 },
  { left: '18%', size: 8, duration: 8, delay: -5, opacity: 0.65 },
  { left: '26%', size: 13, duration: 11, delay: -1, opacity: 0.5 },
  { left: '33%', size: 9, duration: 10, delay: -7, opacity: 0.65 },
  { left: '41%', size: 15, duration: 13, delay: -4, opacity: 0.45 },
  { left: '49%', size: 10, duration: 9.5, delay: -2, opacity: 0.6 },
  { left: '57%', size: 12, duration: 11.5, delay: -6, opacity: 0.55 },
  { left: '65%', size: 9, duration: 8.5, delay: -1.5, opacity: 0.7 },
  { left: '72%', size: 14, duration: 12.5, delay: -8, opacity: 0.5 },
  { left: '80%', size: 10, duration: 9, delay: -3.5, opacity: 0.6 },
  { left: '88%', size: 13, duration: 10.5, delay: -5.5, opacity: 0.55 },
  { left: '94%', size: 9, duration: 11, delay: -2.5, opacity: 0.65 },
  { left: '15%', size: 11, duration: 14, delay: -9, opacity: 0.45 },
  { left: '61%', size: 8, duration: 7.8, delay: -4.2, opacity: 0.6 },
  { left: '84%', size: 11, duration: 13.5, delay: -7.2, opacity: 0.45 },
];

export const ChristmasSnowfall: React.FC = React.memo(() => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    >
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="animate-snowfall absolute -top-6 text-sky-200 drop-shadow-[0_1px_2px_rgba(15,23,42,0.2)]"
          style={{
            left: flake.left,
            fontSize: `${flake.size}px`,
            opacity: flake.opacity,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
});
