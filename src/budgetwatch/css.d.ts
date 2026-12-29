import 'react';

/** Lets `style` set this page's own custom properties. */
declare module 'react' {
  interface CSSProperties {
    [name: `--bw-${string}`]: string | number | undefined;
  }
}
