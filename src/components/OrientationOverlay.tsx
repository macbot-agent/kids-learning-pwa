import { useEffect, useState } from 'react';

export function OrientationOverlay() {
  const [isPortrait, setIsPortrait] = useState(false);

  useEffect(() => {
    const check = () => {
      const portraitBySize = window.innerHeight > window.innerWidth;
      setIsPortrait(portraitBySize);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortrait) return null;

  return (
    <div className="orientation-overlay" role="dialog" aria-live="polite">
      <div className="orientation-card">
        <svg
          className="orientation-icon"
          viewBox="0 0 120 120"
          width="96"
          height="96"
          aria-hidden="true"
        >
          <rect
            x="32"
            y="18"
            width="56"
            height="84"
            rx="10"
            fill="#E0EEF5"
            stroke="#2A6F97"
            strokeWidth="4"
          />
          <circle cx="60" cy="92" r="3.5" fill="#2A6F97" />
          <path
            d="M92 34 A36 36 0 0 1 92 86"
            fill="none"
            stroke="#E76F51"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <polygon points="92,92 84,79 99,82" fill="#E76F51" />
        </svg>
        <h2>태블릿을 가로로 돌려주세요</h2>
        <p>넓은 가로 화면에서 더 편하게 손으로 움직이며 생각할 수 있어요.</p>
      </div>
    </div>
  );
}
