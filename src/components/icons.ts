import {
  Activity, AppWindow, Blocks, BookOpen, Clapperboard, Cloud, Code2, Database,
  Gamepad2, Globe, HardDrive, Images, KeyRound, LayoutDashboard, LockKeyhole,
  Monitor, Network, PanelsTopLeft, Radio, Server, Shield, ShieldCheck, Wifi,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  Activity, AppWindow, Blocks, BookOpen, Clapperboard, Cloud, Code2, Database,
  Gamepad2, Globe, HardDrive, Images, KeyRound, LayoutDashboard, LockKeyhole,
  Monitor, Network, PanelsTopLeft, Radio, Server, Shield, ShieldCheck, Wifi,
};

export function getServiceIcon(name: string): LucideIcon {
  return icons[name] ?? AppWindow;
}
