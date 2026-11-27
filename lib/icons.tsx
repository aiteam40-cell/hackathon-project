import * as L from "lucide-react";
import type { LucideIcon } from "lucide-react";

const map: Record<string, LucideIcon> = {
  HeartPulse: L.HeartPulse, Flame: L.Flame, CarFront: L.CarFront, Waves: L.Waves, Mountain: L.Mountain, ShieldAlert: L.ShieldAlert,
  UserSearch: L.UserSearch, CircleHelp: L.CircleHelp, Ambulance: L.Ambulance, Stethoscope: L.Stethoscope, LifeBuoy: L.LifeBuoy,
  PackageOpen: L.PackageOpen, Shield: L.Shield,
};
export function Icon({ name, ...p }: { name: string } & React.ComponentProps<LucideIcon>) {
  const C = map[name] ?? L.CircleHelp;
  return <C {...p} />;
}
