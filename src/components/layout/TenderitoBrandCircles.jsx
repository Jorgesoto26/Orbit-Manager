import React from 'react';

const PEACH = '#FFE4D0';
const ORANGE = '#FF6B00';

/**
 * Decorative circles & droplets background inspired by tenderito-web's DynamicBrandCurves.
 */
export function TenderitoBrandCircles() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Top-right large soft circle + droplets */}
      <div
        className="absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-55"
        style={{ backgroundColor: PEACH }}
      />
      <div
        className="absolute top-12 right-10 w-36 h-36 rounded-full opacity-20"
        style={{ backgroundColor: ORANGE }}
      />
      <div
        className="absolute top-36 right-14 w-5 h-5 rounded-full opacity-75"
        style={{ backgroundColor: ORANGE }}
      />
      <div
        className="absolute top-28 right-32 w-6 h-6 rounded-full opacity-90"
        style={{ backgroundColor: PEACH }}
      />
      <div
        className="absolute top-20 right-48 w-3.5 h-3.5 rounded-full opacity-65"
        style={{ backgroundColor: ORANGE }}
      />

      {/* Bottom-left soft circle + droplets */}
      <div
        className="absolute -bottom-28 -left-24 w-96 h-96 rounded-full opacity-50"
        style={{ backgroundColor: PEACH }}
      />
      <div
        className="absolute bottom-16 left-12 w-28 h-28 rounded-full opacity-15"
        style={{ backgroundColor: ORANGE }}
      />
      <div
        className="absolute bottom-36 left-16 w-4 h-4 rounded-full opacity-75"
        style={{ backgroundColor: ORANGE }}
      />
      <div
        className="absolute bottom-28 left-32 w-6 h-6 rounded-full opacity-85"
        style={{ backgroundColor: PEACH }}
      />
      <div
        className="absolute bottom-20 left-48 w-3 h-3 rounded-full opacity-60"
        style={{ backgroundColor: ORANGE }}
      />
    </div>
  );
}
