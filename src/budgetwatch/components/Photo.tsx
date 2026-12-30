import type { ReactNode } from 'react';
import { behindPhoto, beforePhoto } from '../art/photo-frame';
import { PHOTO_FOLDER, PHOTOS, type PhotoId, type Picture } from '../photos';

const srcSet = ({ name, widths }: Picture) => widths.map((width) => `${PHOTO_FOLDER}/${name}-${width}.webp ${width}w`).join(', ');

function Lines({ className, drawing }: { className: string; drawing: string }) {
  return <svg className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawing }} />;
}

/**
 * One photo with its words. Three layers in this order: lines behind it, the photo in its shape, lines in front. The
 * lines may reach past the photo, into the room that `--room` keeps for them. Only the lines follow the scroll; the
 * photo and its words never move and never wait.
 */
function Figure({ id }: { id: PhotoId }) {
  const { picture, narrow, beside, alt, caption, credit } = PHOTOS[id];
  const [width, height] = picture.size;
  return (
    <figure className={beside ? 'photo is-beside' : 'photo'} data-photo={id} data-scroll="0.95 0.5">
      <div className="photo-view">
        <Lines className="photo-lines is-behind" drawing={behindPhoto(id)} />
        <picture>
          {narrow && <source media="(max-width: 47.99rem)" srcSet={srcSet(narrow)} sizes={narrow.sizes} width={narrow.size[0]} height={narrow.size[1]} />}
          <img
            src={`${PHOTO_FOLDER}/${picture.name}-${picture.widths[1]}.webp`} srcSet={srcSet(picture)} sizes={picture.sizes}
            width={width} height={height} alt={alt} loading="lazy" decoding="async"
          />
        </picture>
        <Lines className="photo-lines" drawing={beforePhoto(id)} />
      </div>
      <figcaption className="photo-words">
        <p>{caption}</p>
        <p className="photo-credit">
          Photo: {credit.url ? <a href={credit.url}>{credit.name}</a> : credit.name}{credit.rest}
        </p>
      </figcaption>
    </figure>
  );
}

/** A place for one photo, or for a pair under one line of text. It leaves nothing behind when its photos are switched off. */
export function Photos({ ids, children }: { ids: readonly PhotoId[]; children?: ReactNode }) {
  const shown = ids.filter((id) => PHOTOS[id].show);
  if (!shown.length) return null;
  return (
    <div className="bw-wrap photo-place">
      {children && <p className="photo-lead">{children}</p>}
      <div className={shown.length > 1 ? 'photo-pair' : undefined}>{shown.map((id) => <Figure key={id} id={id} />)}</div>
    </div>
  );
}
