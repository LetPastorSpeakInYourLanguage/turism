import type { ElementType, ReactNode } from 'react';

/* The wireframe frame every card, figure and primary button wears.

   The design system's one hard rule is that a framed element never loses
   its four `+` registration marks. Rendering them here rather than by hand
   means it can't happen. */

interface BlueprintProps {
  as?: ElementType;
  className?: string;
  children?: ReactNode;
  [key: string]: unknown;
}

export function Blueprint({
  as: Tag = 'div',
  className = '',
  children,
  ...rest
}: BlueprintProps) {
  return (
    <Tag className={`blueprint ${className}`.trim()} {...rest}>
      <i className="corner tl" />
      <i className="corner tr" />
      <i className="corner bl" />
      <i className="corner br" />
      {children}
    </Tag>
  );
}

/** A photograph, treated the way the system treats photographs: square,
 *  hairline-framed, and washed into the steel accent. */
export function Duotone({
  src,
  alt,
  className = '',
  style,
}: {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span className={`duotone ${className}`.trim()} style={style}>
      <img src={src} alt={alt} />
    </span>
  );
}

/** Inline Lucide-style glyph at the system's 1.5 stroke. */
export function Glyph({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none', display: 'block' }}
    >
      <path d={d} />
    </svg>
  );
}
