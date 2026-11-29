import React, { useState } from 'react';

interface SpeciesVisualProps {
  commonName: string;
  scientificName: string;
  imageUrl?: string | null;
  accentTone?: string;
  className?: string;
}

export const SpeciesVisual: React.FC<SpeciesVisualProps> = ({
  commonName,
  scientificName,
  imageUrl,
  accentTone = '#1B4332',
  className = 'aspect-[4/3]',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !imgFailed;

  if (showImage && imageUrl) {
    return (
      <div
        className={`relative overflow-hidden bg-[#EBF0EA] dark:bg-[#1A2D23] ${className}`}
      >
        <img
          src={imageUrl}
          alt={`${commonName} (${scientificName})`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden p-5 text-[#FAF9F5] ${className}`}
      style={{
        background: `linear-gradient(135deg, ${accentTone} 0%, #14241B 100%)`,
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 200 200"
        className="pointer-events-none absolute -right-5 -bottom-5 h-40 w-40 opacity-20"
        fill="none"
      >
        <circle cx="100" cy="100" r="82" stroke="#E6B85C" strokeWidth="2" />
        <path
          d="M52 130C74 130 92 117 107 100C125 79 138 50 166 36C174 32 183 32 190 36C182 44 179 54 181 64C167 70 158 83 153 99C145 128 121 151 85 155C69 156 57 150 45 141L24 159L37 132C42 131 47 130 52 130Z"
          fill="#FAF9F5"
        />
      </svg>

      <div className="relative z-10 text-xs font-medium tracking-wide text-[#E6B85C]">
        {scientificName}
      </div>
      <div className="relative z-10">
        <p className="font-display text-2xl font-semibold leading-tight text-[#FAF9F5]">
          {commonName}
        </p>
      </div>
    </div>
  );
};
