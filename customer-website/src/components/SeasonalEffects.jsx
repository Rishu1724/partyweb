const seasonalEffects = {
  christmas: {
    className: "seasonal-effects--christmas",
    particles: [
      ...Array.from({ length: 16 }, (_, index) => ({
        type: "snow",
        symbol: "❄",
        left: `${(index * 37) % 100}%`,
        duration: `${18 + (index % 6) * 2}s`,
        delay: `-${(index % 9) * 2}s`,
        drift: `${index % 2 === 0 ? 5 : -5}vw`,
        size: `${9 + (index % 4) * 3}px`,
      })),
      ...Array.from({ length: 5 }, (_, index) => ({
        type: "gift",
        symbol: "🎁",
        left: `${(index * 39 + 13) % 100}%`,
        duration: `${24 + index * 2}s`,
        delay: `-${index * 5}s`,
        drift: `${index % 2 === 0 ? 6 : -6}vw`,
        size: `${20 + (index % 3) * 4}px`,
      })),
    ],
  },
};

export default function SeasonalEffects({ season = "christmas" }) {
  const effect = seasonalEffects[season];
  if (!effect) return null;

  return (
    <div className={`seasonal-effects ${effect.className}`} aria-hidden="true">
      {effect.particles.map((particle, index) => (
        <span
          className={`seasonal-particle seasonal-particle--${particle.type}`}
          key={`${season}-${particle.type}-${index}`}
          style={{
            "--particle-left": particle.left,
            "--particle-duration": particle.duration,
            "--particle-delay": particle.delay,
            "--particle-drift": particle.drift,
            "--particle-size": particle.size,
          }}
        >
          {particle.symbol}
        </span>
      ))}
    </div>
  );
}
