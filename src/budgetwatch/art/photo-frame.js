/**
 * The lines round the photos. For now one plain double frame for all five: the shapes come from the graphic designer.
 * Each photo may get lines of its own here, and a shape of its own in photo-frame.css (`--shape`).
 *
 * Positions are in percent of the photo, and dots hang on nested <svg>s, so one drawing fits every size and no script
 * measures. Every line has pathLength 1, and --at is when it starts to draw.
 */
const line = (x1, y1, x2, y2, at) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" pathLength="1" style="--at:${at}"/>`;
const corners = [['0', '0'], ['100%', '0'], ['100%', '100%'], ['0', '100%']];
const dots = (radius) => corners.map(([x, y]) => `<svg x="${x}" y="${y}" overflow="visible"><circle r="${radius}"/></svg>`).join('');

const front = line('0', '0', '100%', '0', 0) + line('100%', '0', '100%', '100%', 0.08) + line('100%', '100%', '0', '100%', 0.16)
  + line('0', '100%', '0', '0', 0.24) + dots(2.4);
const back = `<rect width="100%" height="100%" pathLength="1" style="--at:0.3"/>${dots(1.8)}`;

export const behindPhoto = () => back;
export const beforePhoto = () => front;
