export function CyberTopographyBackdrop({ variant = 'studio', className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${
        variant === 'alt' ? 'tg-studio-alt' : 'tg-studio-bg'
      } ${className}`}
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        {/* Architectural Drafting Axis Lines */}
        <line x1="120" y1="0" x2="120" y2="900" stroke="#20231F" strokeWidth="1" />
        <line x1="720" y1="0" x2="720" y2="900" stroke="#242823" strokeWidth="1" />
        <line x1="1320" y1="0" x2="1320" y2="900" stroke="#20231F" strokeWidth="1" />
        <line x1="0" y1="220" x2="1440" y2="220" stroke="#20231F" strokeWidth="1" />
        <line x1="0" y1="450" x2="1440" y2="450" stroke="#262A24" strokeWidth="1" />
        <line x1="0" y1="700" x2="1440" y2="700" stroke="#20231F" strokeWidth="1" />

        {/* Cyber-Topography Elevation Contours */}
        <path
          d="M -60 640 C 180 560, 320 420, 560 440 C 780 458, 920 310, 1180 340 C 1320 356, 1410 290, 1500 260"
          fill="none"
          stroke="#2A2E28"
          strokeWidth="1.2"
        />
        <path
          d="M -40 700 C 210 610, 370 475, 610 500 C 830 525, 980 375, 1230 400 C 1350 412, 1420 355, 1500 330"
          fill="none"
          stroke="#252923"
          strokeWidth="1"
        />
        <path
          d="M -20 770 C 250 675, 430 545, 670 570 C 900 595, 1050 450, 1280 470 C 1380 480, 1440 435, 1500 410"
          fill="none"
          stroke="#20231F"
          strokeWidth="1"
        />
        <path
          d="M 80 -30 C 290 120, 480 180, 740 140 C 980 102, 1140 210, 1460 110"
          fill="none"
          stroke="#282D27"
          strokeWidth="1.1"
        />
        <path
          d="M 180 -30 C 370 90, 560 135, 810 100 C 1020 70, 1180 160, 1460 75"
          fill="none"
          stroke="#222621"
          strokeWidth="1"
        />

        {/* Concentric Sector Survey Rings */}
        <circle cx="960" cy="430" r="190" fill="none" stroke="#282D27" strokeWidth="1" />
        <circle
          cx="960"
          cy="430"
          r="295"
          fill="none"
          stroke="#262A24"
          strokeWidth="1"
          strokeDasharray="6 8"
        />
        <circle cx="960" cy="430" r="420" fill="none" stroke="#20231F" strokeWidth="1" />

        {/* Sparse Precision Crosshair Markers (Solid Palette Colors) */}
        <g stroke="#343832" strokeWidth="1.2">
          <line x1="114" y1="220" x2="126" y2="220" />
          <line x1="120" y1="214" x2="120" y2="226" />
          <line x1="714" y1="450" x2="726" y2="450" />
          <line x1="720" y1="444" x2="720" y2="456" />
          <line x1="1314" y1="700" x2="1326" y2="700" />
          <line x1="1320" y1="694" x2="1320" y2="706" />
        </g>

        {/* Minimal Solid Coordinate Anchor Ticks */}
        <rect x="718" y="218" width="4" height="4" fill="#7896AE" />
        <rect x="118" y="448" width="4" height="4" fill="#C8D76A" />
        <rect x="1318" y="448" width="4" height="4" fill="#CFD6D2" />
      </svg>
    </div>
  );
}
