import { BedDouble, Car, Fuel, MapPin, Utensils } from 'lucide-react';
import type { StopCategoryKey } from '../lib/itineraryTheme';

interface StopCategoryIconProps {
  categoryKey: StopCategoryKey;
  className?: string;
}

export function StopCategoryIcon({ categoryKey, className = 'w-3.5 h-3.5' }: StopCategoryIconProps) {
  switch (categoryKey) {
    case 'charging':
      return <Fuel className={className} />;
    case 'food':
      return <Utensils className={className} />;
    case 'stay':
      return <BedDouble className={className} />;
    case 'drive':
      return <Car className={className} />;
    case 'landmark':
    default:
      return <MapPin className={className} />;
  }
}
