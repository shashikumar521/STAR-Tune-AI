interface BrandLogoProps {
  size?: number;
  variant?: 'light' | 'dark';
}

export function BrandLogo({size = 32, variant = 'light'}: BrandLogoProps) {
  const bg = variant === 'dark' ? '#312E81' : '#1E1B4B';
  const stroke = variant === 'dark' ? '#C7D2FE' : '#E0E7FF';
  const accent = variant === 'dark' ? '#A5B4FC' : '#818CF8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="9" fill={bg} />
      <path
        d="M18 7L20.6 15.4L29 18L20.6 20.6L18 29L15.4 20.6L7 18L15.4 15.4L18 7Z"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="18" cy="18" r="2.6" fill={accent} />
      <circle cx="18" cy="7" r="1.5" fill="#FFFFFF" />
      <circle cx="29" cy="18" r="1.5" fill="#FFFFFF" />
      <circle cx="18" cy="29" r="1.5" fill="#FFFFFF" />
      <circle cx="7" cy="18" r="1.5" fill="#FFFFFF" />
    </svg>
  );
}
