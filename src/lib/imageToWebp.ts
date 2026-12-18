export interface OptimizedImageResult {
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  ext: 'webp' | 'jpg';
  width: number;
  height: number;
  originalBytes: number;
  outputBytes: number;
}

const MAX_EDGE = 1600;
const WEBP_QUALITY_PRIMARY = 0.82;
const WEBP_QUALITY_COMPACT = 0.72;
const COMPACT_THRESHOLD_BYTES = 320 * 1024;
const WATERMARK_OPACITY = 0.75;

// CivicTech Journal emblem from public/favicon.svg without the white background rectangle.
const WATERMARK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 287.32 287.32">' +
  '<path fill="#0a44bd" d="M190.14,119.86c-9.67,1.77-19.25,1.34-27.12.21v63.44H62.83v-100.18h33.06c1.48-2.51,3.01-5.06,4.58-7.63q1.38-2.27,2.82-4.59c5.05-8.14,11.39-15.14,18.58-21.17H29.45v166.95h166.95v-98.82C194.42,118.84,192.33,119.45,190.14,119.86Z"/>' +
  '<path fill="#ed1c24" d="M256.5,34.16c-1.35,6.16-4.02,13.74-9.2,21.38-2.13,3.15-4.7,6.31-7.78,9.39-6.92,6.92-16.51,11.24-26.16,13.93-5.25,1.46-10.53,2.44-15.4,3.08-.52.08-1.04.14-1.56.21-11.81,1.43-20.88.97-20.88.97l5.93.57,14.95,1.42,1.79.17,15.17,1.45,1.62.16s-.1.23-.29.64c-.26.55-.7,1.44-1.33,2.56-2.22,3.96-6.76,10.78-13.8,15.66-1.01.69-2.06,1.34-3.16,1.95-2.85,1.54-6.04,2.74-9.58,3.34-8.56,1.46-17.03.98-23.8-.01-8.25-1.21-13.98-3.16-14.3-3.27l11.63,7.84s-31.72-8.64-52.26,11.92c-3.6,3.59-7.31,7.62-11,11.85-17.26,19.79-33.92,43.65-34.25,44.13.03-.1.38-1.18,1.09-3.13,3.9-10.85,18.52-48.83,47.92-97.04q1.38-2.28,2.82-4.6c7.35-11.84,17.43-21.27,28.86-28.79,16.4-10.8,35.58-17.65,53.51-22.01,5.61-1.35,11.09-2.47,16.32-3.38,13.8-2.42,25.88-3.44,33.94-3.85,2.01-.11,3.77-.18,5.25-.23,3.37-.1,5.26-.08,5.26-.08C257.81,20.39,258.3,26.03,256.5,34.16Z"/>' +
  '<path fill="#0a44bd" d="M247.3,74.85v192.09H29.45v-33.95h183.91v-121.06c1.8-1.72,3.62-3.73,5.36-6.05,8.11-10.82,11.58-20.93,11.58-20.93C230.3,84.95,237.74,82.89,247.3,74.85Z"/>' +
  '</svg>';
export const WATERMARK_SVG_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(WATERMARK_SVG)}`;

function loadWatermarkImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const wm = new Image();
    wm.onload = () => resolve(wm);
    wm.onerror = () => resolve(null);
    wm.src = WATERMARK_SVG_URI;
  });
}

function loadImageElement(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const cleanup = () => URL.revokeObjectURL(objectUrl);

    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Some browsers reject decode() even when onload succeeded; safe to continue.
      }
      resolve({ img, cleanup });
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Could not read the selected image.'));
    };

    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Resize and convert any browser-readable image (including iOS/iPhone HEIC, JPEG, PNG)
 * into a compact WebP while preserving visual quality and staying well within iOS Safari's
 * 16.7MP canvas memory limit.
 */
export interface OptimizeImageOptions {
  watermark?: boolean;
}

export async function optimizeImageToWebp(
  file: File,
  options?: OptimizeImageOptions
): Promise<OptimizedImageResult> {
  const { img, cleanup } = await loadImageElement(file);
  try {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('Image has invalid dimensions.');
    }

    const scale = Math.min(1, MAX_EDGE / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    if (options?.watermark) {
      const wm = await loadWatermarkImage();
      if (wm) {
        const markSize = Math.max(36, Math.min(128, Math.round(Math.min(width, height) * 0.1)));
        const pad = Math.max(12, Math.round(markSize * 0.3));
        ctx.save();
        ctx.globalAlpha = WATERMARK_OPACITY;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
        ctx.shadowBlur = Math.max(2, Math.round(markSize * 0.08));
        ctx.drawImage(wm, width - markSize - pad, height - markSize - pad, markSize, markSize);
        ctx.restore();
      }
    }

    let blob = await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY_PRIMARY);
    if (blob && blob.type === 'image/webp' && blob.size > COMPACT_THRESHOLD_BYTES) {
      const compact = await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY_COMPACT);
      if (compact && compact.type === 'image/webp' && compact.size < blob.size) {
        blob = compact;
      }
    }

    let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
    let ext: 'webp' | 'jpg' = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', 0.84);
      mimeType = 'image/jpeg';
      ext = 'jpg';
    }

    if (!blob) {
      throw new Error('Could not convert image in this browser.');
    }

    // Release canvas backing store promptly on iOS Safari.
    canvas.width = 0;
    canvas.height = 0;

    return {
      blob,
      mimeType,
      ext,
      width,
      height,
      originalBytes: file.size,
      outputBytes: blob.size,
    };
  } finally {
    cleanup();
  }
}
