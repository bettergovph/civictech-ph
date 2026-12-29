import type { ReactNode } from 'react';

export interface SceneTiming {
  /** Height of the whole scene while pinned, in hundredths of the window's height. */
  height: number;
  /** Where each step starts: the distance scrolled since the stage stuck, in the same unit. */
  at: readonly number[];
}

interface SceneProps extends SceneTiming {
  className?: string;
  children: ReactNode;
}

/**
 * A picture that stays in place while the reader scrolls through its steps.
 *
 * Write `children` and their CSS as the finished picture. Then hide what comes later inside the
 * pinning condition from scenes.css, copied exactly (a test compares them):
 *
 *   .bw-stage:not([data-reached~='4'])[data-step] .bw-s3-mark { opacity: 0; }
 *
 * Use opacity: 0, never display: none, and move things with transform only. Put nothing focusable
 * inside a stage.
 */
export function Scene({ height, at, className, children }: SceneProps) {
  return (
    <div className="bw-scene" data-scene="" style={{ '--bw-scene-height': `${height}svh` }}>
      {at.map((start, i) => (
        <i key={i} className="bw-scene-marker" data-marker={i + 1} aria-hidden="true" style={{ top: `${start}svh` }} />
      ))}
      <i className="bw-scene-marker" data-end="" aria-hidden="true" style={{ top: `${height - 100}svh` }} />
      <div className={className ? `bw-stage ${className}` : 'bw-stage'} data-stage="">
        {children}
      </div>
    </div>
  );
}
