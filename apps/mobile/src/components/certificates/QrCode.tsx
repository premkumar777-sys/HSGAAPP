import React, { useMemo } from 'react';
import { create } from 'qrcode';
import Svg, { Path, Rect } from 'react-native-svg';

/** A QR code drawn as SVG, with the standard 4-module quiet zone. */
export function QrCode({ value, size = 180, label }: { value: string; size?: number; label: string }) {
  const { path, count } = useMemo(() => {
    const qr = create(value, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        if (qr.modules.get(x, y)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
      }
    }
    return { path: d, count: n + 8 };
  }, [value]);

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${count} ${count}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}>
      <Rect width={count} height={count} fill="#fff" />
      <Path d={path} fill="#000" />
    </Svg>
  );
}
