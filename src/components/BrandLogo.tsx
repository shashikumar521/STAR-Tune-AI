interface BrandLogoProps {
  size?: number;
  variant?: 'light' | 'dark';
}

export function BrandLogo({size = 32, variant = 'light'}: BrandLogoProps) {
  const rectFill = variant === 'dark' ? '#3730A3' : '#1F108E';
  const starFill = variant === 'dark' ? '#1F108E' : '#3730A3';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="8" fill={rectFill} />
      <path
        d="M18 6L20.8 15.2L30 18L20.8 20.8L18 30L15.2 20.8L6 18L15.2 15.2L18 6Z"
        stroke="#C3C0FF"
        strokeWidth="1.75"
        fill={starFill}
      />
      <circle cx="18" cy="6" r="2.1" fill="#FFFFFF" />
      <circle cx="30" cy="18" r="2.1" fill="#FFFFFF" />
      <circle cx="18" cy="30" r="2.1" fill="#FFFFFF" />
      <circle cx="6" cy="18" r="2.1" fill="#FFFFFF" />
      {variant === 'light' && <circle cx="18" cy="18" r="2.4" fill="#D3BBFF" />}
    </svg>
  );
}
