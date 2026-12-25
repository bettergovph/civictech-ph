import { useRef, useState, type ChangeEvent } from 'react';
import type { Lang } from '../data/i18n';
import { optimizeImageToWebp } from '../lib/imageToWebp';
import { RichBody } from './RichBody';

interface InlineImageModalProps {
  lang: Lang;
  imageUrl: string;
  onImageUrlChange: (url: string) => void;
  watermark?: boolean;
  onWatermarkChange?: (watermark: boolean) => void;
  getToken: () => Promise<string | null>;
  onOpenLibrary: () => void;
  onInsert: (markdown: string) => void;
  onClose: () => void;
}

const ACCENT = '#0A44BD';

export function InlineImageModal({
  lang,
  imageUrl,
  onImageUrlChange,
  watermark: controlledWatermark,
  onWatermarkChange,
  getToken,
  onOpenLibrary,
  onInsert,
  onClose,
}: InlineImageModalProps) {
  const isEn = lang === 'en';
  const [caption, setCaption] = useState('');
  const [localWatermark, setLocalWatermark] = useState(controlledWatermark ?? true);
  const watermark = controlledWatermark ?? localWatermark;
  const setWatermark = (next: boolean) => {
    setLocalWatermark(next);
    onWatermarkChange?.(next);
  };
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setUploadNote(null);
    setUploading(true);
    try {
      const optimized = await optimizeImageToWebp(file, { watermark });
      const token = await getToken();
      const form = new FormData();
      form.set('file', optimized.blob, `inline.${optimized.ext}`);
      form.set('filename', caption.trim() || file.name);
      const res = await fetch('/api/upload-image', {
        method: 'POST',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        setError(data.error || (isEn ? 'Failed to upload photo.' : 'Hindi nai-upload ang larawan.'));
        return;
      }
      onImageUrlChange(data.url);
      const outKb = Math.max(1, Math.round(optimized.outputBytes / 1024));
      const origKb = Math.max(1, Math.round(optimized.originalBytes / 1024));
      setUploadNote(
        isEn
          ? `Uploaded ${optimized.ext.toUpperCase()} (${outKb} KB, down from ${origKb} KB)`
          : `Nai-upload ang ${optimized.ext.toUpperCase()} (${outKb} KB mula sa ${origKb} KB)`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not process image.'
            : 'Hindi maproseso ang larawan.'
      );
    } finally {
      setUploading(false);
    }
  };

  const trimmedUrl = imageUrl.trim();
  const safeCaption = caption.replace(/[\[\]\r\n]+/g, ' ').trim();
  const safeUrl = trimmedUrl.replace(/[)\s]/g, '');
  const isValidUrl =
    (safeUrl.startsWith('/') && !safeUrl.startsWith('//')) || /^https?:\/\//i.test(safeUrl);
  const previewMarkdown = isValidUrl ? `![${safeCaption}](${safeUrl})` : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Embed Photo with Caption' : 'Maglagay ng Larawan na may Caption'}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 20, 30, 0.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#fff',
          border: '1px solid #D4D8E0',
          padding: 24,
          boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
          fontFamily: 'var(--font-sans)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: '#111' }}>
              {isEn ? 'Embed Photo with Caption' : 'Maglagay ng Larawan na may Caption'}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#555' }}>
              {isEn
                ? 'Upload a photo, pick one from the Media Library, or paste an image URL, then add a caption.'
                : 'Mag-upload ng larawan, pumili sa Media Library, o mag-paste ng URL at magdagdag ng caption.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Isara'}
            style={{
              background: 'none',
              border: '1px solid #D4D8E0',
              padding: '6px 10px',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label
              htmlFor="inline-image-url"
              style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#222' }}
            >
              {isEn ? 'Photo URL' : 'URL ng Larawan'}
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <input
                id="inline-image-url"
                type="text"
                value={imageUrl}
                onChange={(e) => {
                  setError(null);
                  onImageUrlChange(e.target.value);
                }}
                placeholder="/media/images/photo.webp or https://example.com/photo.jpg"
                style={{
                  flex: '1 1 240px',
                  padding: '9px 11px',
                  border: '1px solid #D4D8E0',
                  fontSize: 13,
                }}
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                style={{
                  padding: '9px 14px',
                  border: '1px solid #111',
                  background: uploading ? '#E8EEF8' : '#fff',
                  color: '#111',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: uploading ? 'wait' : 'pointer',
                }}
              >
                {uploading
                  ? isEn
                    ? 'Uploading…'
                    : 'Ina-upload…'
                  : isEn
                    ? 'Upload photo'
                    : 'Mag-upload'}
              </button>
              <button
                type="button"
                onClick={onOpenLibrary}
                style={{
                  padding: '9px 14px',
                  border: '1px solid #D4D8E0',
                  background: '#F7F8FA',
                  color: '#111',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {isEn ? 'Media library' : 'Media library'}
              </button>
            </div>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 8,
                fontSize: 12,
                color: '#444',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={watermark}
                onChange={(e) => setWatermark(e.target.checked)}
              />
              {isEn
                ? 'Watermark with CivicTech logo (75%)'
                : 'Lagyan ng CivicTech logo watermark (75%)'}
            </label>
            {uploadNote && (
              <p style={{ margin: '6px 0 0', fontSize: 12, color: '#0A6E3A', fontWeight: 600 }}>
                {uploadNote}
              </p>
            )}
            {error && (
              <p style={{ margin: '6px 0 0', fontSize: 12, color: '#B42318', fontWeight: 600 }}>
                {error}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="inline-image-caption"
              style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#222' }}
            >
              {isEn ? 'Caption (displayed below the photo)' : 'Caption (makikita sa ilalim ng larawan)'}
            </label>
            <input
              id="inline-image-caption"
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={
                isEn
                  ? 'e.g. Budget watchdogs gather outside the PICC before Day 3 talks. Photo by BetterGov.ph'
                  : 'hal. Nagtipon ang mga budget watchdog sa PICC. Kuha ng BetterGov.ph'
              }
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 11px',
                border: '1px solid #D4D8E0',
                fontSize: 13,
              }}
            />
          </div>

          {previewMarkdown && (
            <div style={{ borderTop: '1px solid #E5E5E5', paddingTop: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#555', marginBottom: 8 }}>
                {isEn ? 'Preview' : 'Silip'}
              </div>
              <div style={{ padding: '0 12px', border: '1px solid #EFEFEF', background: '#fff' }}>
                <RichBody blocks={[previewMarkdown]} />
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '9px 16px',
              border: '1px solid #D4D8E0',
              background: '#fff',
              color: '#111',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {isEn ? 'Cancel' : 'Kanselahin'}
          </button>
          <button
            type="button"
            disabled={!isValidUrl}
            onClick={() => {
              if (!isValidUrl) return;
              onInsert(`\n\n![${safeCaption}](${safeUrl})\n\n`);
              onClose();
            }}
            style={{
              padding: '9px 18px',
              border: 'none',
              background: isValidUrl ? ACCENT : '#A5BCE8',
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: isValidUrl ? 'pointer' : 'not-allowed',
            }}
          >
            {isEn ? 'Insert photo' : 'Ilagay ang larawan'}
          </button>
        </div>
      </div>
    </div>
  );
}
