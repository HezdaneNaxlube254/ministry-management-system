interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  asWatermark?: boolean;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8',
  md: 'w-16 h-16',
  lg: 'w-32 h-32',
  xl: 'w-48 h-48',
};

export function Logo({ size = 'md', className = '', asWatermark = false }: LogoProps) {
  if (asWatermark) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none print:opacity-10 opacity-[0.06]"
        style={{ zIndex: 0 }}
        aria-hidden="true"
      >
        <img
          src="/logo.png"
          alt=""
          className="w-full max-w-2xl h-auto object-contain"
        />
      </div>
    );
  }

  return (
    <img
      src="/logo.png"
      alt="JKUATC HSM — High School Ministry"
      className={`${SIZE_CLASSES[size]} object-contain ${className}`}
    />
  );
}
