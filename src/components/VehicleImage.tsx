import { useState } from 'react';
import { CarFront } from 'lucide-react';

interface VehicleImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function VehicleImage({ src, alt, className = 'w-full h-full object-cover' }: VehicleImageProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc =
    src === '/src/assets/images/fleet_hiace_white_1797515670347.jpg' ||
    src === '/src/assets/images/fleet_hiace_commuter_2025_1797517815126.jpg'
      ? '/src/assets/images/fleet_hiace_commuter_left_1797517945669.jpg'
      : src === '/src/assets/images/fleet_family_mpv_1797510680558.jpg'
      ? '/src/assets/images/fleet_xpander_cross_twotone_1797518120621.jpg'
      : src === '/src/assets/images/fleet_executive_suv_1797510678026.jpg'
      ? '/src/assets/images/fleet_veloz_black_1797518230705.jpg'
      : src === '/src/assets/images/fleet_xpander_graphite_1797515671791.jpg' && /cross/i.test(alt)
      ? '/src/assets/images/fleet_xpander_cross_graphite_1797518748345.jpg'
      : src;

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`bg-gradient-to-br from-[#0b1324] via-[#131f38] to-[#1e2d4d] flex flex-col items-center justify-center text-slate-300 p-6 text-center ${className}`}
      >
        <CarFront className="w-10 h-10 text-[#c89d4c] mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide text-slate-300 line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
