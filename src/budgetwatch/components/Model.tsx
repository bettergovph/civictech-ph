import type { ModelId } from '../art/models';

/**
 * One wireframe object. The script draws it, alive, on a canvas (motion/objects.ts). Without the
 * script the reader sees its still picture. It is decorative: say in words what matters.
 */
export function Model({ id, className }: { id: ModelId; className?: string }) {
  return (
    <span className={className ? `bw-object ${className}` : 'bw-object'} data-object={id} aria-hidden="true">
      <noscript><img src={`/budgetwatch/art/${id}.svg`} alt="" loading="lazy" decoding="async" /></noscript>
    </span>
  );
}
