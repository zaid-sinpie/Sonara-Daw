import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

function generateIcon() {
  const size = 256;
  const png = new PNG({ width: size, height: size });

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;
      const nx = (x - size / 2) / (size / 2);
      const ny = (y - size / 2) / (size / 2);
      const dist = Math.sqrt(nx * nx + ny * ny);

      // Rounded dark charcoal badge
      const rx = Math.abs(nx);
      const ry = Math.abs(ny);
      const inside = rx < 0.92 && ry < 0.92 && (rx < 0.72 || ry < 0.72 || Math.hypot(rx - 0.72, ry - 0.72) < 0.2);

      if (!inside) {
        png.data[idx] = 0;
        png.data[idx + 1] = 0;
        png.data[idx + 2] = 0;
        png.data[idx + 3] = 0;
        continue;
      }

      // Base background gradient
      let r = 18 + Math.round((1 - y / size) * 14);
      let g = 20 + Math.round((1 - y / size) * 16);
      let b = 27 + Math.round((1 - y / size) * 20);

      // Outer glowing orange/violet ring
      if (dist > 0.64 && dist < 0.74) {
        const t = x / size;
        r = Math.round(255 * (1 - t * 0.35));
        g = Math.round(107 * (1 - t * 0.4) + 70 * t);
        b = Math.round(43 + t * 195);
      }

      // Waveform bars inside ring
      if (dist <= 0.56) {
        const barIdx = Math.floor((x - 56) / 14);
        const inBar = (x - 56) % 14 < 9 && barIdx >= 0 && barIdx < 10;
        if (inBar) {
          const heights = [0.22, 0.45, 0.72, 0.92, 0.58, 0.85, 0.96, 0.64, 0.38, 0.24];
          const barHalfH = heights[barIdx] * 56;
          if (Math.abs(y - size / 2) < barHalfH) {
            r = 255;
            g = 115 + barIdx * 10;
            b = 45 + barIdx * 18;
          }
        }
      }

      png.data[idx] = r;
      png.data[idx + 1] = g;
      png.data[idx + 2] = b;
      png.data[idx + 3] = 255;
    }
  }

  fs.mkdirSync('build', { recursive: true });
  const pngBuffer = PNG.sync.write(png);
  fs.writeFileSync(path.join('build', 'icon.png'), pngBuffer);

  // Wrap PNG directly inside a single-image 256x256 Windows .ico container (Vista+ standard)
  const icoHeader = Buffer.alloc(6 + 16);
  icoHeader.writeUInt16LE(0, 0); // Reserved
  icoHeader.writeUInt16LE(1, 2); // Type: ICO
  icoHeader.writeUInt16LE(1, 4); // Count: 1 image
  icoHeader.writeUInt8(0, 6);  // Width 0 = 256
  icoHeader.writeUInt8(0, 7);  // Height 0 = 256
  icoHeader.writeUInt8(0, 8);  // Color palette
  icoHeader.writeUInt8(0, 9);  // Reserved
  icoHeader.writeUInt16LE(1, 10); // Color planes
  icoHeader.writeUInt16LE(32, 12); // Bits per pixel
  icoHeader.writeUInt32LE(pngBuffer.length, 14); // Size of PNG payload
  icoHeader.writeUInt32LE(22, 18); // Offset of PNG payload

  fs.writeFileSync(path.join('build', 'icon.ico'), Buffer.concat([icoHeader, pngBuffer]));
  console.log('Generated build/icon.png and build/icon.ico');
}

generateIcon();
