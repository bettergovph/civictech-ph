/**
 * The photos on the page, with their words from the editors. To take one off the page, set `show` to false: its place
 * closes, the notes leave out what belongs to it, and the build does not publish its files.
 *
 * Each photo has two crops, because its shape differs: one for a wide space and one for a narrow one. The files are in
 * public/budgetwatch/photos/, without metadata (tests check it). The shapes, their movement and the curve that carries
 * the credit are in art/bubbles.css, art/photo.css and art/photo-curves.ts.
 */
export interface Picture {
  /** The files are `<photo>-<phone or wide>-<width>.webp`. */
  widths: readonly number[];
  /** The size of the largest file, which keeps the photo's room before it has loaded. */
  size: readonly [width: number, height: number];
}

export interface Photo {
  show: boolean;
  phone: Picture;
  wide: Picture;
  alt: string;
  caption: string;
  credit: { name: string; url?: string; rest?: string };
}

export type PhotoId = 'market' | 'shelters' | 'bridge' | 'river' | 'banner';

export const PHOTOS: Record<PhotoId, Photo> = {
  market: {
    show: true,
    phone: { widths: [670], size: [670, 498] },
    wide: { widths: [700, 870], size: [870, 580] },
    alt: 'A street market seen from above, packed with shoppers between rows of stalls under colourful umbrellas and awnings.',
    caption: 'A crowded street market.',
    credit: { name: 'DKmm Watanabe', url: 'https://www.nipino.com/profile/dkmm-watanabe', rest: ' / Nipino.com' },
  },
  shelters: {
    show: true,
    phone: { widths: [670, 830], size: [830, 630] },
    wide: { widths: [1120, 1400], size: [1400, 660] },
    alt: 'At dusk, people sit and stand among low tarpaulin shelters. Smoke rises beside a large cooking pot.',
    caption: 'Archive photo: tarpaulin shelters at dusk.',
    credit: { name: 'Jared Ferrie/IRIN' },
  },
  bridge: {
    show: true,
    phone: { widths: [670, 1000], size: [1000, 773] },
    wide: { widths: [560, 1120], size: [1120, 926] },
    alt: 'A steel bridge with its middle span fallen and its red frame bent. Three trucks are on the broken roadway: one at the left edge, one in the middle and one with a yellow cover further back.',
    caption: 'Piggatan Bridge, Alcala, Cagayan. It fell on 6\u00a0October\u00a02025 with three overloaded trucks on it.',
    credit: { name: 'Cagayan PIO' },
  },
  river: {
    show: true,
    phone: { widths: [670], size: [670, 472] },
    wide: { widths: [560, 750], size: [750, 500] },
    alt: 'Seen from above, a brown river bends between banks covered with the wreckage of houses. A few people walk along its concrete edge.',
    caption: 'Mananga River, Talisay City, Cebu, after Typhoon Kalmaegi (Tino), 5\u00a0November\u00a02025.',
    credit: { name: 'Jacqueline Hernandez—AP' },
  },
  banner: {
    show: true,
    phone: { widths: [670, 1000], size: [1000, 590] },
    wide: { widths: [690, 1000], size: [1000, 590] },
    alt: 'Two people hold a long blue banner across a street. It reads “Tama na! Sobra na! Managot na!” (Enough! This is too much! Answer for it now!) and, below that, “Ateneo de Manila”.',
    caption: 'Anti-corruption protest, Ateneo de Manila University, 21\u00a0September\u00a02025.',
    credit: { name: 'Prince Nathaniel Del Rosario' },
  },
};

const PHOTO_FOLDER = '/budgetwatch/photos';

/** The two crops, and the room each of them takes. */
export const CROPS = [
  { crop: 'phone', sizes: 'min(90vw, 600px)' },
  { crop: 'wide', sizes: '760px' },
] as const;

export const photoFile = (id: PhotoId, crop: 'phone' | 'wide', width: number) => `${PHOTO_FOLDER}/${id}-${crop}-${width}.webp`;

export const photoFiles = (id: PhotoId): string[] => CROPS.flatMap(({ crop }) => PHOTOS[id][crop].widths.map((width) => photoFile(id, crop, width)));

/** What the build must not publish. */
export const hiddenPhotoFiles = (): string[] => (Object.keys(PHOTOS) as PhotoId[]).filter((id) => !PHOTOS[id].show).flatMap(photoFiles);
