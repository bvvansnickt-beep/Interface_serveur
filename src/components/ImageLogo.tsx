"use client";

import Image from "next/image";
import { useState } from "react";
import type { LucideIcon } from "lucide-react";

const iconBaseUrl = "https://cdn.jsdelivr.net/gh/selfhst/icons@main/svg";

interface ImageLogoProps {
  reference: string | null;
  label: string;
  Fallback?: LucideIcon;
  className?: string;
}

export function ImageLogo({ reference, label, Fallback, className = "" }: ImageLogoProps): React.JSX.Element {
  const [failed, setFailed] = useState(false);
  const source = reference ? `${iconBaseUrl}/${reference}.svg` : null;
  return (
    <span className={`service-logo ${className}`} aria-label={label} role="img">
      {source && !failed ? (
        <Image src={source} alt="" width={32} height={32} unoptimized onError={() => setFailed(true)} />
      ) : Fallback ? <Fallback aria-hidden="true" size={19} strokeWidth={1.7} /> : <span className="logo-monogram" aria-hidden="true">{label.slice(0, 2).toUpperCase()}</span>}
    </span>
  );
}
