import React from 'react';
import type { FoodMeshType, WeatherMode } from '../data/creatures';

export const MicIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="2.5" width="6" height="11" rx="3" fill="currentColor" fillOpacity="0.2" />
    <path d="M5 10.5a7 7 0 0 0 14 0" />
    <path d="M12 17.5v4" />
    <path d="M8.5 21.5h7" />
  </svg>
);

export const SpeakerIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" fillOpacity="0.22" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M18.8 5.8a9 9 0 0 1 0 12.4" />
  </svg>
);

export const FeedBowlIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12h18l-1.5 6.5A3 3 0 0 1 16.6 21H7.4a3 3 0 0 1-2.9-2.5L3 12z" fill="currentColor" fillOpacity="0.2" />
    <path d="M7 12c0-2.8 2.2-5 5-5s5 2.2 5 5" />
    <circle cx="12" cy="5" r="1.3" fill="currentColor" />
  </svg>
);

export const MusicNoteIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18V5l12-2v13" />
    <circle cx="6" cy="18" r="3" fill="currentColor" fillOpacity="0.28" />
    <circle cx="18" cy="16" r="3" fill="currentColor" fillOpacity="0.28" />
  </svg>
);

export const SparkleWandIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2l2.1 5.4L19.5 9.5l-5.4 2.1L12 17l-2.1-5.4L4.5 9.5l5.4-2.1L12 2z" fill="currentColor" fillOpacity="0.24" />
    <path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z" />
  </svg>
);

export const CameraIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 8h3l2-2.5h6L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" fill="currentColor" fillOpacity="0.16" />
    <circle cx="12" cy="13.5" r="3.5" />
  </svg>
);

export const MoonSleepIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.4 6.4 0 0 0 10.5 10.5z" fill="currentColor" fillOpacity="0.22" />
    <path d="M15 4h4l-4 4h4" />
  </svg>
);

export const BookDiscoverIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H12v17H5.5A2.5 2.5 0 0 0 3 22V5.5z" fill="currentColor" fillOpacity="0.18" />
    <path d="M21 5.5A2.5 2.5 0 0 0 18.5 3H12v17h6.5A2.5 2.5 0 0 1 21 22V5.5z" fill="currentColor" fillOpacity="0.18" />
  </svg>
);

export const StarBadgeIcon: React.FC<{ className?: string; filled?: boolean }> = ({
  className = 'w-5 h-5',
  filled = true,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill={filled ? '#FACC15' : 'none'} stroke="#D97706" strokeWidth="2">
    <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z" />
  </svg>
);

export const WeatherIcon: React.FC<{ mode: WeatherMode; className?: string }> = ({
  mode,
  className = 'w-6 h-6',
}) => {
  if (mode === 'sunny') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none">
        <circle cx="12" cy="12" r="5" fill="#FACC15" stroke="#EA580C" strokeWidth="2" />
        <g stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round">
          <path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
        </g>
      </svg>
    );
  }
  if (mode === 'sunset') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none">
        <path d="M4 17h16" stroke="#EA580C" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M7 17a5 5 0 0 1 10 0" fill="#FB923C" stroke="#C2410C" strokeWidth="2" />
        <path d="M12 6v3M6.5 9.5l2 1.8M17.5 9.5l-2 1.8" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (mode === 'monsoon') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none">
        <path d="M6.5 14h11a3.5 3.5 0 0 0 .6-6.9A5 5 0 0 0 8.2 5.6 4 4 0 0 0 6.5 14z" fill="#7DD3FC" stroke="#0284C7" strokeWidth="2" />
        <path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <path d="M19 14.2A7.5 7.5 0 1 1 9.8 5a6 6 0 0 0 9.2 9.2z" fill="#FEF08A" stroke="#6366F1" strokeWidth="2" />
      <circle cx="17.5" cy="6.5" r="1.4" fill="#FACC15" />
    </svg>
  );
};

/** Illustrated SVG icons for all 16 authentic Indian habitat foods */
export const FoodIllustration: React.FC<{ type: FoodMeshType; className?: string }> = ({
  type,
  className = 'w-11 h-11',
}) => {
  switch (type) {
    case 'roti':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <circle cx="24" cy="24" r="18" fill="#E9B872" stroke="#B45309" strokeWidth="2.5" />
          <circle cx="18" cy="19" r="3" fill="#B45309" opacity="0.55" />
          <circle cx="30" cy="22" r="2.5" fill="#92400E" opacity="0.5" />
          <circle cx="23" cy="30" r="3.2" fill="#B45309" opacity="0.5" />
        </svg>
      );
    case 'milk_bowl':
    case 'berry_milk':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M7 22h34l-3 14a6 6 0 0 1-5.8 4.8H15.8A6 6 0 0 1 10 36L7 22z" fill={type === 'berry_milk' ? '#EC4899' : '#38BDF8'} stroke="#1E293B" strokeWidth="2.2" />
          <ellipse cx="24" cy="22" rx="16.5" ry="5" fill="#FFFBEB" stroke="#1E293B" strokeWidth="2" />
          {type === 'berry_milk' && (
            <>
              <circle cx="19" cy="21" r="2.8" fill="#BE185D" />
              <circle cx="26" cy="22" r="2.8" fill="#9333EA" />
              <circle cx="31" cy="20" r="2.5" fill="#DB2777" />
            </>
          )}
        </svg>
      );
    case 'biscuit_bone':
    case 'honey_snack':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <rect x="13" y="19" width="22" height="10" rx="5" fill={type === 'honey_snack' ? '#F59E0B' : '#D97706'} stroke="#78350F" strokeWidth="2.2" />
          <circle cx="13" cy="18" r="5.5" fill={type === 'honey_snack' ? '#FBBF24' : '#D97706'} stroke="#78350F" strokeWidth="2.2" />
          <circle cx="13" cy="30" r="5.5" fill={type === 'honey_snack' ? '#FBBF24' : '#D97706'} stroke="#78350F" strokeWidth="2.2" />
          <circle cx="35" cy="18" r="5.5" fill={type === 'honey_snack' ? '#FBBF24' : '#D97706'} stroke="#78350F" strokeWidth="2.2" />
          <circle cx="35" cy="30" r="5.5" fill={type === 'honey_snack' ? '#FBBF24' : '#D97706'} stroke="#78350F" strokeWidth="2.2" />
        </svg>
      );
    case 'sugarcane':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M12 38L34 10" stroke="#65A30D" strokeWidth="9" strokeLinecap="round" />
          <path d="M16 33l5 4M22 25l5 4M28 17l5 4" stroke="#3F6212" strokeWidth="2.5" />
          <path d="M33 11c4-4 8-3 9 1-4 2-7 1-9-1z" fill="#22C55E" />
        </svg>
      );
    case 'banana_bunch':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M11 33c8 4 21-3 26-18 2 9-4 24-18 25-5 .4-9-2-8-7z" fill="#FACC15" stroke="#A16207" strokeWidth="2.2" />
          <path d="M16 27c7 2 16-4 20-14 1 7-4 17-14 18-4 .3-6-1.5-6-4z" fill="#FEF08A" stroke="#A16207" strokeWidth="2" />
          <rect x="34" y="9" width="5" height="6" rx="2" fill="#78350F" />
        </svg>
      );
    case 'coconut':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <circle cx="24" cy="27" r="14" fill="#16A34A" stroke="#14532D" strokeWidth="2.5" />
          <ellipse cx="24" cy="17" rx="8" ry="3.5" fill="#DCFCE7" stroke="#14532D" strokeWidth="2" />
          <path d="M26 17l4-10h5" stroke="#E11D48" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'forest_drumstick':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M11 35l10-10" stroke="#FEF3C7" strokeWidth="6" strokeLinecap="round" />
          <circle cx="9.5" cy="33.5" r="3.5" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.5" />
          <circle cx="13.5" cy="37.5" r="3.5" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.5" />
          <ellipse cx="29" cy="19" rx="12" ry="9" transform="rotate(-35 29 19)" fill="#C2410C" stroke="#7C2D12" strokeWidth="2.4" />
        </svg>
      );
    case 'wild_berries':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <circle cx="18" cy="29" r="7" fill="#9333EA" stroke="#581C87" strokeWidth="2" />
          <circle cx="30" cy="29" r="7" fill="#DB2777" stroke="#831843" strokeWidth="2" />
          <circle cx="24" cy="20" r="7.5" fill="#7C3AED" stroke="#4C1D95" strokeWidth="2" />
          <path d="M24 12c3-4 8-4 10-1-3 2-7 3-10 1z" fill="#22C55E" />
        </svg>
      );
    case 'golden_corn':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <ellipse cx="24" cy="22" rx="9" ry="15" transform="rotate(20 24 22)" fill="#FACC15" stroke="#B45309" strokeWidth="2.2" />
          <path d="M12 28c2 8 8 13 13 13-1-6-5-11-13-13z" fill="#22C55E" stroke="#15803D" strokeWidth="2" />
          <path d="M35 31c-3 7-9 10-13 10 2-5 6-9 13-10z" fill="#16A34A" stroke="#14532D" strokeWidth="2" />
        </svg>
      );
    case 'green_sprouts':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M24 39V22" stroke="#15803D" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 25C15 24 10 17 12 11c7 0 12 5 12 14z" fill="#4ADE80" stroke="#15803D" strokeWidth="2.2" />
          <path d="M24 22c9-1 14-8 12-14-7 0-12 5-12 14z" fill="#22C55E" stroke="#14532D" strokeWidth="2.2" />
        </svg>
      );
    case 'red_chili':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M33 14c2 12-5 24-21 25 7-6 11-14 12-24 2-3 7-4 9-1z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2.2" />
          <path d="M28 13c1-4 5-6 8-5" stroke="#16A34A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'pink_guava':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <circle cx="24" cy="25" r="15" fill="#84CC16" stroke="#3F6212" strokeWidth="2.4" />
          <circle cx="24" cy="25" r="11" fill="#FB7185" />
          <circle cx="20" cy="23" r="1.5" fill="#FFFBEB" />
          <circle cx="26" cy="21" r="1.5" fill="#FFFBEB" />
          <circle cx="27" cy="28" r="1.5" fill="#FFFBEB" />
          <circle cx="21" cy="29" r="1.5" fill="#FFFBEB" />
        </svg>
      );
    case 'ripe_mango':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M26 10c9 1 13 11 9 22-3 9-14 10-19 5-5-4-4-14 1-21 2-4 5-6 9-6z" fill="#F59E0B" stroke="#B45309" strokeWidth="2.3" />
          <path d="M26 10c4-4 9-4 11-1-3 2-7 3-11 1z" fill="#16A34A" />
        </svg>
      );
    case 'peanuts':
      return (
        <svg viewBox="0 0 48 48" className={className}>
          <path d="M16 14c5-4 12-1 12 5 0 3 2 4 5 5 5 2 6 10 1 14-5 4-12 2-13-4-1-3-3-4-5-5-5-2-5-11 0-15z" fill="#D9A05B" stroke="#78350F" strokeWidth="2.3" />
          <path d="M18 19l4 3M24 27l5 4" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
};
