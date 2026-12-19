const fs = require('fs');
const path = require('path');
const PNG = require('pngjs').PNG;

// Source images
const TG_RAW_PATH = '/Users/macbookpro/.gemini/antigravity-ide/brain/49f7c257-acc6-44a9-9087-102f5da83491/tg_logo_4k_raw.png';
const USER_ATTACHED_PATH = '/Users/macbookpro/.gemini/antigravity-ide/brain/49f7c257-acc6-44a9-9087-102f5da83491/.user_uploaded/media_1792056111753.png';

const OUTPUT_DIR = path.resolve(__dirname, '../apps/mobile/assets/images');
const BRANDING_DIR = path.join(OUTPUT_DIR, 'branding');

if (!fs.existsSync(BRANDING_DIR)) {
  fs.mkdirSync(BRANDING_DIR, { recursive: true });
}

console.log('Loading raw 4K image...');
const rawBuffer = fs.readFileSync(TG_RAW_PATH);
const rawPng = PNG.sync.read(rawBuffer);

const srcCX = 1982.5;
const srcCY = 1844;
const srcRadius = 3075 / 2; // ~1537.5

// Helper: Bilinear interpolation sampler
function sampleBilinear(png, x, y) {
  if (x < 0 || x >= png.width - 1 || y < 0 || y >= png.height - 1) {
    return [0, 0, 0, 0];
  }
  const x0 = Math.floor(x);
  const x1 = x0 + 1;
  const y0 = Math.floor(y);
  const y1 = y0 + 1;

  const dx = x - x0;
  const dy = y - y0;

  const idx00 = (png.width * y0 + x0) << 2;
  const idx10 = (png.width * y0 + x1) << 2;
  const idx01 = (png.width * y1 + x0) << 2;
  const idx11 = (png.width * y1 + x1) << 2;

  const out = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    const val0 = png.data[idx00 + c] * (1 - dx) + png.data[idx10 + c] * dx;
    const val1 = png.data[idx01 + c] * (1 - dx) + png.data[idx11 + c] * dx;
    out[c] = val0 * (1 - dy) + val1 * dy;
  }
  return out;
}

// Function to render the official HSGA emblem with a solid pure WHITE background inside the circular emblem
function renderEmblemWithWhiteBackground({
  width,
  height,
  targetRadius,
  canvasBgColor = [0, 0, 0, 0], // transparent outside circle by default
}) {
  const dest = new PNG({ width, height });
  const destCX = width / 2;
  const destCY = height / 2;
  const scale = srcRadius / targetRadius;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const destIdx = (width * y + x) << 2;

      // Start with canvas background
      dest.data[destIdx] = canvasBgColor[0];
      dest.data[destIdx + 1] = canvasBgColor[1];
      dest.data[destIdx + 2] = canvasBgColor[2];
      dest.data[destIdx + 3] = canvasBgColor[3];

      const dx = x - destCX;
      const dy = y - destCY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Outside target circle with smooth 1.5px AA
      if (dist > targetRadius + 1.5) {
        continue;
      }

      // Inside circle: base color is PURE WHITE
      // Calculate anti-aliasing feathering at the outer perimeter of the circle
      let circleEdgeAlpha = 1.0;
      if (dist > targetRadius - 1.0) {
        circleEdgeAlpha = Math.max(0, Math.min(1, (targetRadius + 1.0 - dist) / 2.0));
      }

      // Map to source coordinate to get artwork
      const srcX = srcCX + dx * scale;
      const srcY = srcCY + dy * scale;
      const sample = sampleBilinear(rawPng, srcX, srcY);

      const artAlpha = sample[3] / 255;
      const artR = sample[0];
      const artG = sample[1];
      const artB = sample[2];

      // Artwork composited over solid white (255, 255, 255) inside the emblem
      const emblemR = Math.round(artR * artAlpha + 255 * (1 - artAlpha));
      const emblemG = Math.round(artG * artAlpha + 255 * (1 - artAlpha));
      const emblemB = Math.round(artB * artAlpha + 255 * (1 - artAlpha));

      // Now composite the emblem with circleEdgeAlpha over canvasBgColor
      const bgA = dest.data[destIdx + 3] / 255;
      const finalA = circleEdgeAlpha + bgA * (1 - circleEdgeAlpha);

      if (finalA > 0) {
        dest.data[destIdx] = Math.round((emblemR * circleEdgeAlpha + dest.data[destIdx] * bgA * (1 - circleEdgeAlpha)) / finalA);
        dest.data[destIdx + 1] = Math.round((emblemG * circleEdgeAlpha + dest.data[destIdx + 1] * bgA * (1 - circleEdgeAlpha)) / finalA);
        dest.data[destIdx + 2] = Math.round((emblemB * circleEdgeAlpha + dest.data[destIdx + 2] * bgA * (1 - circleEdgeAlpha)) / finalA);
        dest.data[destIdx + 3] = Math.round(finalA * 255);
      }
    }
  }

  return dest;
}

// Function to generate monochrome themed icon
function renderMonochromeIcon({ width, height, targetRadius }) {
  const dest = new PNG({ width, height });
  const destCX = width / 2;
  const destCY = height / 2;
  const scale = srcRadius / targetRadius;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const destIdx = (width * y + x) << 2;
      const dx = x - destCX;
      const dy = y - destCY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > targetRadius + 1.5) {
        dest.data[destIdx + 3] = 0;
        continue;
      }

      const srcX = srcCX + dx * scale;
      const srcY = srcCY + dy * scale;
      const sample = sampleBilinear(rawPng, srcX, srcY);

      let edgeAlphaFactor = 1.0;
      if (dist > targetRadius - 1.0) {
        edgeAlphaFactor = Math.max(0, Math.min(1, (targetRadius + 1.0 - dist) / 2.0));
      }

      const sampleAlpha = (sample[3] / 255) * edgeAlphaFactor;

      if (sampleAlpha > 0.1) {
        dest.data[destIdx] = 255;
        dest.data[destIdx + 1] = 255;
        dest.data[destIdx + 2] = 255;
        dest.data[destIdx + 3] = Math.round(sampleAlpha * 255);
      } else {
        dest.data[destIdx + 3] = 0;
      }
    }
  }

  return dest;
}

console.log('1. Generating 4K Master Logo (4096x4096) with pure white emblem background...');
const logo4k = renderEmblemWithWhiteBackground({
  width: 4096,
  height: 4096,
  targetRadius: 1850,
  canvasBgColor: [0, 0, 0, 0], // transparent outside circle
});
fs.writeFileSync(path.join(BRANDING_DIR, 'hsga-telangana-logo-4k.png'), PNG.sync.write(logo4k));

// Also generate full 4K with white square background for print / full-bleed usage
console.log('1b. Generating 4K Full White Square Master Logo (4096x4096)...');
const logo4kWhite = renderEmblemWithWhiteBackground({
  width: 4096,
  height: 4096,
  targetRadius: 1850,
  canvasBgColor: [255, 255, 255, 255],
});
fs.writeFileSync(path.join(BRANDING_DIR, 'hsga-telangana-logo-4k-whitebg.png'), PNG.sync.write(logo4kWhite));

console.log('2. Generating 1024x1024 Master Transparent Logo...');
const logo1024 = renderEmblemWithWhiteBackground({
  width: 1024,
  height: 1024,
  targetRadius: 460,
  canvasBgColor: [0, 0, 0, 0],
});
fs.writeFileSync(path.join(BRANDING_DIR, 'hsga-telangana-logo.png'), PNG.sync.write(logo1024));

console.log('3. Generating 512x512 Emblem Component...');
const emblem512 = renderEmblemWithWhiteBackground({
  width: 512,
  height: 512,
  targetRadius: 230,
  canvasBgColor: [0, 0, 0, 0],
});
fs.writeFileSync(path.join(BRANDING_DIR, 'hsga-telangana-emblem.png'), PNG.sync.write(emblem512));

console.log('4. Generating App Launcher Icon (1024x1024) with Pure White Background (#FFFFFF)...');
// Pure white background requested by user
const appIcon = renderEmblemWithWhiteBackground({
  width: 1024,
  height: 1024,
  targetRadius: 460, // Clean, prominent emblem with comfortable margin
  canvasBgColor: [255, 255, 255, 255], // Pure white background
});
fs.writeFileSync(path.join(OUTPUT_DIR, 'icon.png'), PNG.sync.write(appIcon));

console.log('5. Generating Android Adaptive Foreground Icon (512x512) centered in 66% safe zone...');
// Safe zone diameter is 72/108 of 512 = 341px. Target radius = 162px (diameter 324px).
const adaptiveForeground = renderEmblemWithWhiteBackground({
  width: 512,
  height: 512,
  targetRadius: 162,
  canvasBgColor: [0, 0, 0, 0],
});
fs.writeFileSync(path.join(OUTPUT_DIR, 'android-icon-foreground.png'), PNG.sync.write(adaptiveForeground));

console.log('6. Generating Android Adaptive Background Icon (512x512) Pure White #FFFFFF...');
const adaptiveBackground = new PNG({ width: 512, height: 512 });
for (let i = 0; i < 512 * 512 * 4; i += 4) {
  adaptiveBackground.data[i] = 255;     // R
  adaptiveBackground.data[i + 1] = 255; // G
  adaptiveBackground.data[i + 2] = 255; // B
  adaptiveBackground.data[i + 3] = 255;
}
fs.writeFileSync(path.join(OUTPUT_DIR, 'android-icon-background.png'), PNG.sync.write(adaptiveBackground));

console.log('7. Generating Android Adaptive Monochrome Icon (432x432)...');
const adaptiveMonochrome = renderMonochromeIcon({
  width: 432,
  height: 432,
  targetRadius: 136,
});
fs.writeFileSync(path.join(OUTPUT_DIR, 'android-icon-monochrome.png'), PNG.sync.write(adaptiveMonochrome));

console.log('8. Generating Native Splash Screen Icon (512x512) with solid white emblem...');
const splashIcon = renderEmblemWithWhiteBackground({
  width: 512,
  height: 512,
  targetRadius: 210,
  canvasBgColor: [0, 0, 0, 0],
});
fs.writeFileSync(path.join(OUTPUT_DIR, 'splash-icon.png'), PNG.sync.write(splashIcon));

console.log('9. Generating Web Favicon (48x48)...');
const favicon = renderEmblemWithWhiteBackground({
  width: 48,
  height: 48,
  targetRadius: 22,
  canvasBgColor: [255, 255, 255, 255],
});
fs.writeFileSync(path.join(OUTPUT_DIR, 'favicon.png'), PNG.sync.write(favicon));

console.log('10. Copying National Emblem to branding directory...');
if (fs.existsSync(USER_ATTACHED_PATH)) {
  fs.copyFileSync(USER_ATTACHED_PATH, path.join(BRANDING_DIR, 'hsga-national-logo.png'));
}

console.log('All branding assets generated successfully with white background!');
