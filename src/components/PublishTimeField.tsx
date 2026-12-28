import type { CSSProperties } from 'react';
import type { Lang } from '../data/i18n';
import { formatManilaTime, fromManilaInput, toManilaInput } from '../lib/manilaTime';

/** False for an empty or past time. Both are in Philippine time, so they compare as text. */
export function isFutureInput(value: string): boolean {
  return value > toManilaInput(new Date());
}

/** Date and time picker for scheduled publishing, always in Philippine time. */
export function PublishTimeField({
  id,
  lang,
  value,
  onChange,
  labelStyle,
  inputStyle,
}: {
  id: string;
  lang: Lang;
  /** Value of the datetime-local input, in Philippine time. */
  value: string;
  onChange: (value: string) => void;
  labelStyle: CSSProperties;
  inputStyle: CSSProperties;
}) {
  const isEn = lang === 'en';
  const chosen = value ? formatManilaTime(fromManilaInput(value), lang) : '';
  const isPast = Boolean(value) && !isFutureInput(value);
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>
        {isEn ? 'Go live at (Philippine time)' : 'Oras ng pag-publish (oras sa Pilipinas)'}
      </label>
      <input
        id={id}
        type="datetime-local"
        required
        value={value}
        min={toManilaInput(new Date())}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={isPast}
        aria-describedby={`${id}-help`}
        style={inputStyle}
      />
      <p id={`${id}-help`} style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.5, color: '#555' }}>
        {chosen && <strong style={{ color: isPast ? '#C62828' : '#111' }}>{chosen}. </strong>}
        {isPast ? (
          <span role="alert" style={{ color: '#C62828' }}>
            {isEn ? 'This time has passed. Choose a later one.' : 'Lumipas na ang oras na ito. Pumili ng mas huli.'}
          </span>
        ) : isEn ? (
          'It goes live by itself within 5 minutes of this time.'
        ) : (
          'Kusa itong lalabas sa loob ng 5 minuto mula sa oras na ito.'
        )}
      </p>
    </div>
  );
}
