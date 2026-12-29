import { MAKER } from '../config';

/** Who made the page: a photo and one link. */
export function Byline() {
  return (
    <p className="bw-byline">
      <img src={MAKER.photo} alt={MAKER.name} width="192" height="192" loading="lazy" />
      <span>
        Made by{' '}
        <a href={MAKER.url} target="_blank" rel="noopener">
          {MAKER.name}<span className="sr-only"> (LinkedIn, opens in a new tab)</span>
        </a>
      </span>
    </p>
  );
}
