"use client";

import { Activity, Boxes, HardDrive, Radio, Server, Settings2, type LucideIcon } from "lucide-react";

export type PortalSection = "overview" | "infrastructure" | "services" | "monitoring" | "storage" | "settings";

const sections: Array<{ id: PortalSection; label: string; icon: LucideIcon; index: string }> = [
  { id: "overview", label: "Overview", icon: Activity, index: "01" },
  { id: "infrastructure", label: "Infrastructure", icon: Server, index: "02" },
  { id: "services", label: "Services", icon: Boxes, index: "03" },
  { id: "monitoring", label: "Monitoring", icon: Radio, index: "04" },
  { id: "storage", label: "Stockage", icon: HardDrive, index: "05" },
  { id: "settings", label: "Paramètres", icon: Settings2, index: "06" },
];

interface PortalNavigationProps {
  activeSection: PortalSection;
  onSelect: (section: PortalSection) => void;
}

export function PortalNavigation({ activeSection, onSelect }: PortalNavigationProps): React.JSX.Element {
  return (
    <nav className="portal-nav" aria-label="Sections du portail">
      <span className="portal-nav__label">CONSOLE</span>
      <div className="portal-nav__items">
        {sections.map(({ id, label, icon: Icon, index }) => (
          <button
            key={id}
            type="button"
            className={"portal-nav__item" + (activeSection === id ? " is-active" : "")}
            aria-pressed={activeSection === id}
            onClick={() => onSelect(id)}
          >
            <Icon aria-hidden="true" size={14} />
            <span>{label}</span>
            <small>{index}</small>
          </button>
        ))}
      </div>
      <span className="portal-nav__signal"><i aria-hidden="true" /> PRIVATE SYSTEM</span>
    </nav>
  );
}
