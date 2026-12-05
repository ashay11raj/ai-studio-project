import React, { useState } from 'react';
import { CatalogItem, SvgMotif } from '../types/party';

interface ProductVisualProps {
  item: CatalogItem;
  className?: string;
}

function renderMotifSvg(motif: SvgMotif, primaryColor: string, secondaryColor: string) {
  switch (motif) {
    case 'plate':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <circle cx="80" cy="60" r="44" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <circle cx="80" cy="60" r="32" stroke="#27272A" strokeWidth="1" strokeDasharray="2 3" opacity="0.55" />
          <circle cx="80" cy="60" r="22" fill={secondaryColor} opacity="0.35" />
        </svg>
      );
    case 'napkin':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <rect x="38" y="24" width="68" height="68" rx="3" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <rect x="52" y="34" width="68" height="68" rx="3" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M52 88 H120" stroke="#27272A" strokeWidth="1" opacity="0.4" />
        </svg>
      );
    case 'cutlery':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <path d="M52 22 V52 M46 22 V44 C46 50 58 50 58 44 V22 M52 52 V98" stroke={primaryColor} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M80 22 C86 22 88 38 82 50 V98 M80 22 V98" stroke="#27272A" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="108" cy="36" rx="8" ry="13" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M108 49 V98" stroke="#27272A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'runner':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <rect x="24" y="42" width="112" height="36" rx="2" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M34 42 L44 78 M54 42 L64 78 M74 42 L84 78 M94 42 L104 78 M114 42 L124 78" stroke={secondaryColor} strokeWidth="1.2" opacity="0.6" />
        </svg>
      );
    case 'coupe':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <path d="M44 30 H88 C88 52 74 58 66 58 C58 58 44 52 44 30 Z" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M66 58 V92 M52 92 H80" stroke="#27272A" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M104 28 H124 L120 48 C126 58 128 74 124 92 H104 C100 74 102 58 108 48 Z" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
        </svg>
      );
    case 'tumbler':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <path d="M52 26 H92 L87 94 H57 Z" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M62 28 L65 92 M72 28 V92 M82 28 L79 92" stroke="#27272A" strokeWidth="1" opacity="0.35" />
          <path d="M96 36 H120 L116 94 H99 Z" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
        </svg>
      );
    case 'carafe':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <rect x="54" y="24" width="52" height="68" rx="14" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <rect x="64" y="16" width="32" height="8" rx="2" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M106 74 H118 V82" stroke={secondaryColor} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="60" y1="62" x2="100" y2="62" stroke="#27272A" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
        </svg>
      );
    case 'icebucket':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <path d="M52 38 H108 L102 94 H58 Z" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M48 34 H112" stroke={secondaryColor} strokeWidth="3" strokeLinecap="round" />
          <path d="M68 34 C68 20 92 20 92 34" stroke={secondaryColor} strokeWidth="2" />
        </svg>
      );
    case 'coaster':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <circle cx="72" cy="64" r="30" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <circle cx="94" cy="54" r="28" fill={secondaryColor} fillOpacity="0.25" stroke="#27272A" strokeWidth="1.5" />
          <circle cx="88" cy="50" r="3" fill={secondaryColor} />
          <circle cx="102" cy="60" r="2.5" fill="#27272A" />
        </svg>
      );
    case 'candlestick':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <rect x="52" y="24" width="6" height="44" fill={secondaryColor} stroke="#27272A" strokeWidth="1.2" />
          <rect x="77" y="16" width="6" height="52" fill={secondaryColor} stroke="#27272A" strokeWidth="1.2" />
          <rect x="102" y="30" width="6" height="38" fill={secondaryColor} stroke="#27272A" strokeWidth="1.2" />
          <path d="M55 68 V94 M45 94 H65 M80 68 V94 M70 94 H90 M105 68 V94 M95 94 H115" stroke={primaryColor} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'balloon':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <circle cx="56" cy="54" r="22" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <circle cx="86" cy="44" r="18" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
          <circle cx="104" cy="68" r="16" fill="#FAF8F5" stroke="#27272A" strokeWidth="1.5" />
        </svg>
      );
    case 'lantern':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <path d="M58 40 C58 26 102 26 102 40 Z" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <line x1="80" y1="40" x2="80" y2="92" stroke={primaryColor} strokeWidth="2.5" />
          <path d="M66 92 H94" stroke={primaryColor} strokeWidth="3" strokeLinecap="round" />
          <circle cx="80" cy="48" r="7" fill={secondaryColor} opacity="0.65" />
        </svg>
      );
    case 'garland':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <path d="M24 70 C54 44 106 76 136 48" stroke={primaryColor} strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="46" cy="54" rx="10" ry="6" transform="rotate(-25 46 54)" fill={secondaryColor} stroke="#27272A" strokeWidth="1.2" />
          <ellipse cx="76" cy="62" rx="11" ry="6" transform="rotate(20 76 62)" fill={primaryColor} stroke="#27272A" strokeWidth="1.2" />
          <ellipse cx="108" cy="56" rx="10" ry="6" transform="rotate(-18 108 56)" fill={secondaryColor} stroke="#27272A" strokeWidth="1.2" />
        </svg>
      );
    case 'board':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <rect x="26" y="42" width="96" height="40" rx="16" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <circle cx="130" cy="62" r="10" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
          <circle cx="62" cy="62" r="10" fill="#FAF8F5" stroke="#27272A" strokeWidth="1.2" />
        </svg>
      );
    case 'tier':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <line x1="80" y1="22" x2="80" y2="94" stroke={secondaryColor} strokeWidth="2.5" strokeLinecap="round" />
          <rect x="46" y="40" width="68" height="8" rx="3" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <rect x="32" y="72" width="96" height="9" rx="3" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M64 94 H96" stroke={secondaryColor} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'bowl':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <path d="M36 52 H124 C122 80 104 92 80 92 C56 92 38 80 36 52 Z" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <path d="M52 44 H108 C106 62 94 70 80 70 C66 70 54 62 52 44 Z" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
        </svg>
      );
    case 'invite':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <rect x="42" y="26" width="56" height="72" rx="2" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <rect x="62" y="36" width="56" height="58" rx="2" fill="#FFFFFF" stroke="#27272A" strokeWidth="1.5" />
          <line x1="72" y1="54" x2="108" y2="54" stroke={secondaryColor} strokeWidth="2" />
          <line x1="72" y1="64" x2="100" y2="64" stroke="#27272A" strokeWidth="1.2" opacity="0.5" />
        </svg>
      );
    case 'favor':
      return (
        <svg viewBox="0 0 160 120" className="w-32 h-24" fill="none" aria-hidden="true">
          <rect x="52" y="38" width="56" height="54" rx="6" fill={primaryColor} stroke="#27272A" strokeWidth="1.5" />
          <rect x="48" y="30" width="64" height="10" rx="3" fill={secondaryColor} stroke="#27272A" strokeWidth="1.5" />
          <rect x="64" y="54" width="32" height="22" rx="2" fill="#FAF8F5" stroke="#27272A" strokeWidth="1" />
        </svg>
      );
  }
}

export const ProductVisual: React.FC<ProductVisualProps> = ({ item, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (item.imagePath && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#F3F1ED] ${className}`}>
        <img
          src={item.imagePath}
          alt={item.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const primary = item.swatchColors[0] || '#E7E5E4';
  const secondary = item.swatchColors[1] || '#C5A869';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#F3F1ED] ${className}`}
    >
      <div className="transition-transform duration-300 group-hover:scale-105">
        {renderMotifSvg(item.svgMotif, primary, secondary)}
      </div>
      <div className="mt-2 flex items-center gap-1.5" aria-hidden="true">
        {item.swatchColors.map((hex) => (
          <span
            key={hex}
            className="h-2.5 w-2.5 rounded-full border border-black/15"
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>
    </div>
  );
};
