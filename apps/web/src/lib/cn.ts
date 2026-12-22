import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Keep named scales aligned with the CSS-first Zest theme so text sizes and colors can coexist.
const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        'page-title',
        'heading-2',
        'heading-3',
        'emphasis',
        'body',
        'body-small',
        'label',
        'caption',
      ],
      spacing: [
        'public-header',
        'sidebar',
        'breadcrumb',
        'content-gutter',
        'public-gutter',
        'control',
        'control-hit',
        'control-compact',
        'control-compact-hit',
        'button-icon',
        'button-icon-gap',
      ],
      radius: ['tight', 'control', '10', 'card', 'panel'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}
