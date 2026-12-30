/**
 * The photos on the page, with their words from the editors. To take one off the page, set `show` to false: its place
 * closes, the notes leave out what belongs to it, and the build does not publish its files.
 *
 * The files are in public/budgetwatch/photos/, two widths each, without metadata (tests check it). The shape and the
 * lines round each photo are a layer of their own: art/photo-frame.js and art/photo-frame.css.
 */
export interface Picture {
  /** The files are `<name>-<width>.webp`. */
  name: string;
  widths: readonly [small: number, large: number];
  /** The size of the large file, which keeps the photo's room before it has loaded. */
  size: readonly [width: number, height: number];
  sizes: string;
}

export interface Photo {
  show: boolean;
  picture: Picture;
  /** Another crop for a narrow window. */
  narrow?: Picture;
  /** On a wide window the words stand next to the photo, not below it. */
  beside?: boolean;
  alt: string;
  caption: string;
  credit: { name: string; url?: string; rest?: string };
}

export type PhotoId = 'market' | 'shelters' | 'bridge' | 'river' | 'banner';

export const PHOTOS: Record<PhotoId, Photo> = {
  market: {
    show: true,
    picture: { name: 'market', widths: [640, 870], size: [870, 580], sizes: '(min-width: 48rem) 38rem, 90vw' },
    beside: true,
    alt: 'A street market seen from above, packed with shoppers between rows of stalls under colourful umbrellas and awnings.',
    caption: 'A crowded street market. The national budget is public money, spent for everyone.',
    credit: { name: 'DKmm Watanabe', url: 'https://www.nipino.com/profile/dkmm-watanabe', rest: ' / Nipino.com' },
  },
  shelters: {
    show: true,
    picture: { name: 'shelters', widths: [900, 1400], size: [1400, 490], sizes: 'min(100vw, 70rem)' },
    narrow: { name: 'shelters-phone', widths: [640, 750], size: [750, 430], sizes: '90vw' },
    alt: 'At dusk, people sit and stand among low tarpaulin shelters. Smoke rises beside a large cooking pot.',
    caption: 'People cook outside shelters made of tarpaulin. The photo does not show applicants to these two programs.',
    credit: { name: 'Jared Ferrie/IRIN' },
  },
  bridge: {
    show: true,
    picture: { name: 'bridge', widths: [640, 1100], size: [1100, 733], sizes: '(min-width: 48rem) 34rem, 90vw' },
    alt: 'A steel bridge with its middle span fallen and its red frame bent. Three trucks are on the broken roadway: one at the left edge, one in the middle and one with a yellow cover further back.',
    caption:
      'The Piggatan Bridge in Alcala, Cagayan, fell on 6\u00a0October\u00a02025 with three overloaded trucks on it, the public works department said. Its secretary said the bridge was already rusting and was first retrofitted only in 2016.',
    credit: { name: 'Cagayan PIO' },
  },
  river: {
    show: true,
    picture: { name: 'river', widths: [480, 750], size: [750, 500], sizes: '(min-width: 48rem) 34rem, 90vw' },
    alt: 'Seen from above, a brown river bends between banks covered with the wreckage of houses. A few people walk along its concrete edge.',
    caption: 'What was left of homes along the Mananga River in Talisay City, Cebu, after Typhoon Kalmaegi (Tino), 5\u00a0November\u00a02025.',
    credit: { name: 'Jacqueline Hernandez—AP' },
  },
  banner: {
    show: true,
    picture: { name: 'banner', widths: [640, 880], size: [880, 225], sizes: '(min-width: 48rem) 40rem, 90vw' },
    beside: true,
    alt: 'Two people hold a long blue banner across a street. It reads “Tama na! Sobra na! Managot na!” and, below that, “Ateneo de Manila”.',
    caption:
      'A banner from Ateneo de Manila University at an anti-corruption protest, 21\u00a0September\u00a02025. It says in Filipino: “Enough! This is too much! Answer for it now!” It is not part of the letter.',
    credit: { name: 'Prince Nathaniel Del Rosario' },
  },
};

export const PHOTO_FOLDER = '/budgetwatch/photos';

export const photoFiles = ({ picture, narrow }: Photo): string[] =>
  [picture, narrow].flatMap((one) => (one ? one.widths.map((width) => `${PHOTO_FOLDER}/${one.name}-${width}.webp`) : []));

/** What the build must not publish. */
export const hiddenPhotoFiles = (): string[] => Object.values(PHOTOS).filter(({ show }) => !show).flatMap(photoFiles);
