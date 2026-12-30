import type { ReactNode } from 'react';
import { CREDIT_CURVES } from '../art/photo-curves';
import { CROPS, photoFile, PHOTOS, type PhotoId } from '../photos';

/** Wide pictures that fill more, or less, than the usual room. */
const WIDE_SIZES: Partial<Record<PhotoId, { sizes: string }>> = { shelters: { sizes: '1120px' }, bridge: { sizes: '580px' }, river: { sizes: '580px' } };

/**
 * One photo in its lobed shape, joined to the bubble that carries its words. The credit runs along the photo's edge as
 * a drawing; the plain line after the caption is for screen readers and the keyboard, and shows where the curve has no
 * room. Both crops are in the HTML, and the browser loads only the one that shows.
 */
function Figure({ id }: { id: PhotoId }) {
  const photo = PHOTOS[id];
  const { alt, caption, credit } = photo;
  return (
    <figure className={`photo is-${id}`}>
      <div className="photo-shape">
        {CROPS.map(({ crop, sizes }) => {
          const { widths, size } = photo[crop];
          return (
            <img
              key={crop} className={`photo-${crop}-only`} src={photoFile(id, crop, size[0])}
              srcSet={widths.map((width) => `${photoFile(id, crop, width)} ${width}w`).join(', ')} sizes={(crop === 'wide' && WIDE_SIZES[id]?.sizes) || sizes}
              width={size[0]} height={size[1]} alt={alt} loading="lazy" decoding="async"
            />
          );
        })}
      </div>
      {CROPS.map(({ crop }) => (
        <svg key={crop} className={`photo-curve photo-${crop}-only`} viewBox={CREDIT_CURVES[id][crop].box} aria-hidden="true">
          <path id={`edge-${id}-${crop}`} d={CREDIT_CURVES[id][crop].line} />
          <text>
            <textPath href={`#edge-${id}-${crop}`} startOffset={START}>
              Photo: {credit.url ? <a href={credit.url} tabIndex={-1}>{credit.name}</a> : credit.name}{credit.rest}
            </textPath>
          </text>
        </svg>
      ))}
      <figcaption className="photo-words">
        <p>{caption}</p>
        <p className="photo-credit">Photo: {credit.url ? <a href={credit.url}>{credit.name}</a> : credit.name}{credit.rest}</p>
      </figcaption>
    </figure>
  );
}

/** Where the credit starts on its curve. */
const START = 8;

/** A place for one photo, or for a pair under one line of text. It leaves nothing behind when its photos are switched off. */
export function Photos({ ids, children }: { ids: readonly PhotoId[]; children?: ReactNode }) {
  const shown = ids.filter((id) => PHOTOS[id].show);
  if (!shown.length) return null;
  const figures = shown.map((id) => <Figure key={id} id={id} />);
  return (
    <div className="bw-wrap photo-place">
      <div className="photo-stage">{children ? <div className="photo-pair"><p>{children}</p>{figures}</div> : figures}</div>
    </div>
  );
}
