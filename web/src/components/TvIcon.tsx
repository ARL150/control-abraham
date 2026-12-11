import { Baby, Bed, Briefcase, ChefHat, Clapperboard, Dumbbell, Gamepad2, Sofa, Sun, Tv, type LucideIcon } from 'lucide-react';

/** Íconos que el usuario puede asignar a cada pantalla (se guarda la clave). */
export const TV_ICON_SET: Record<string, { icon: LucideIcon; label: string }> = {
  tv: { icon: Tv, label: 'TV' },
  sofa: { icon: Sofa, label: 'Sala' },
  bed: { icon: Bed, label: 'Recámara' },
  kitchen: { icon: ChefHat, label: 'Cocina' },
  game: { icon: Gamepad2, label: 'Juegos' },
  gym: { icon: Dumbbell, label: 'Gym' },
  kids: { icon: Baby, label: 'Niños' },
  office: { icon: Briefcase, label: 'Oficina' },
  terrace: { icon: Sun, label: 'Terraza' },
  cinema: { icon: Clapperboard, label: 'Cine' },
};

export default function TvIcon({ icon, className = 'size-5' }: { icon?: string | null; className?: string }) {
  const Icon = (icon && TV_ICON_SET[icon]?.icon) || Tv;
  return <Icon className={className} />;
}
