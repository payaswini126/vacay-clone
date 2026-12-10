export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#F9D65C" stroke="#14303A" strokeWidth="2" />
      <path d="M5 13 Q16 26 27 13" fill="none" stroke="#14303A" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 13 L5 9 M27 13 L27 9" stroke="#14303A" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="22" cy="8" r="3" fill="#F26B5B" stroke="#14303A" strokeWidth="1.5" />
    </svg>
  );
}
