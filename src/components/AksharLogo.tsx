interface AksharLogoProps {
  variant?: 'light' | 'dark' | 'mark-light' | 'mark-dark';
  className?: string;
}

const ASSETS = {
  light: '/assets/aistudio/1_ee8042a9.png',
  dark: '/assets/aistudio/5_47be3351.png',
  'mark-light': '/assets/aistudio/4_be9ca28e.png',
  'mark-dark': '/assets/aistudio/7_2b576ffd.png',
} as const;

/**
 * Displays the official Akshar Digital Creative Agency logo variants.
 * Horizontal 240x240 assets contain solid top/bottom padding; object-cover
 * frames the exact artwork tightly with zero seam on matching backgrounds.
 */
export function AksharLogo({ variant = 'light', className = '' }: AksharLogoProps) {
  if (variant === 'mark-light' || variant === 'mark-dark') {
    return (
      <img
        src={ASSETS[variant]}
        alt="Akshar Digital"
        className={`object-contain shrink-0 ${className || 'w-8 h-8'}`}
      />
    );
  }

  return (
    <div
      className={`overflow-hidden shrink-0 flex items-center justify-center ${
        variant === 'dark' ? 'bg-black' : 'bg-white'
      } ${className || 'w-[148px] h-[48px]'}`}
    >
      <img
        src={ASSETS[variant]}
        alt="Akshar Digital Creative Agency"
        className="w-full h-full object-cover object-[50%_49%] scale-[1.08]"
      />
    </div>
  );
}
