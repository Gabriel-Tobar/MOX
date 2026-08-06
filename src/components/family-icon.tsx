import {
  Sun,
  Wind,
  Zap,
  Cog,
  BatteryCharging,
  Gem,
  Factory,
  Cable,
  type LucideIcon,
} from "lucide-react";
import type { MaterialFamily } from "@/lib/types";

const map: Record<MaterialFamily, LucideIcon> = {
  solar: Sun,
  eolica: Wind,
  transformadores: Zap,
  motores: Cog,
  baterias: BatteryCharging,
  terrasraras: Gem,
  planta: Factory,
  cabos: Cable,
};

export function FamilyIcon({
  family,
  className,
}: {
  family: MaterialFamily;
  className?: string;
}) {
  const Icon = map[family] ?? Factory;
  return <Icon className={className} />;
}
