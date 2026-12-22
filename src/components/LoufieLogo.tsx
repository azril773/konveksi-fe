import React from 'react';

interface LoufieLogoProps {
  vertical?: boolean;
  compact?: boolean;
  watermark?: boolean;
  showSubtext?: boolean;
  className?: string;
}

/**
 * Logo resmi Loufie Collection:
 * Monogram huruf serif L & F saling bertaut di dalam dua bingkai oval/stadium
 * yang sedikit bergeser (offset double-oval frame) dengan teks LOUFIE di bawahnya.
 */
export const LoufieLogo: React.FC<LoufieLogoProps> = ({
  vertical = false,
  compact = false,
  watermark = false,
  showSubtext = true,
  className = '',
}) => {
  const emblemSvg = (w: number, h: number) => (
    <svg
      width={w}
      height={h}
      viewBox="0 0 220 310"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      {/* Bingkai oval/stadium luar pertama */}
      <rect
        x="18"
        y="14"
        width="178"
        height="276"
        rx="89"
        stroke="#111111"
        strokeWidth="2.8"
      />
      {/* Bingkai oval/stadium kedua yang sedikit offset */}
      <rect
        x="24"
        y="20"
        width="178"
        height="276"
        rx="89"
        stroke="#111111"
        strokeWidth="2.8"
      />

      {/* Huruf L Serif Tinggi (Kiri Atas) */}
      <g fill="#111111">
        {/* Serif atas L */}
        <rect x="57" y="72" width="24" height="2.4" />
        {/* Batang vertikal L */}
        <rect x="65.5" y="72" width="7.2" height="96" />
        {/* Serif bawah kiri L */}
        <rect x="57" y="166.5" width="49" height="2.4" />
        {/* Kurva penghubung bawah L */}
        <path d="M92 168.9C101 168.9 107 161 108 151H106C104.5 159.5 99 166.5 90 166.5H92V168.9Z" />
      </g>

      {/* Huruf F Serif Bertaut (Kanan Bawah) */}
      <g fill="#111111">
        {/* Serif kiri palang atas F */}
        <rect x="98" y="109" width="60" height="2.4" />
        {/* Batang vertikal F */}
        <rect x="108" y="109" width="7.2" height="95" />
        {/* Serif kaki bawah F */}
        <rect x="100" y="202.5" width="23" height="2.4" />
        {/* Ekor melengkung kanan atas F */}
        <path d="M144 109H161L143 157H141L151.5 127C153.5 120 150 111.4 142 111.4H144V109Z" />
        {/* Palang tengah F */}
        <rect x="114" y="143.5" width="17" height="2.3" />
        {/* Serif ujung palang tengah F */}
        <rect x="130.5" y="133" width="2.2" height="43" />
      </g>

      {/* Teks L O U F I E di dalam oval bagian bawah */}
      <text
        x="111"
        y="246"
        textAnchor="middle"
        fill="#111111"
        fontSize="14.5"
        fontWeight="700"
        letterSpacing="5.5"
        fontFamily="Inter, -apple-system, BlinkMacSystemFont, sans-serif"
      >
        LOUFIE
      </text>
    </svg>
  );

  if (watermark) {
    return (
      <div className={`pointer-events-none select-none ${className}`}>
        {emblemSvg(220, 310)}
      </div>
    );
  }

  if (vertical) {
    return (
      <div className={`inline-flex flex-col items-center text-center select-none ${className}`}>
        <div className="rounded-3xl bg-[#EAE8E6] p-5 shadow-inner border border-stone-200/80">
          {emblemSvg(148, 208)}
        </div>
        <div className="mt-4">
          <div className="text-2xl font-extrabold tracking-[0.22em] text-stone-900">
            LOUFIE COLLECTION
          </div>
          {showSubtext && (
            <div className="mt-1 text-xs font-medium text-stone-500">
              Tanah Abang Jakarta Pusat &bull; Produksi &amp; Konveksi
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <div className="rounded-2xl bg-[#EAE8E6] px-2 py-1.5 border border-stone-200">
        {emblemSvg(compact ? 34 : 42, compact ? 48 : 58)}
      </div>
      <div className="leading-tight">
        <div
          className={`font-extrabold tracking-[0.14em] text-stone-900 ${
            compact ? 'text-base' : 'text-lg'
          }`}
        >
          LOUFIE
        </div>
        {showSubtext && (
          <div className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase">
            Collection
          </div>
        )}
      </div>
    </div>
  );
};
