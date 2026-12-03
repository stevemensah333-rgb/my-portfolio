/**
 * Design-token colours for canvas drawing.
 *
 * Canvas can't parse `light-dark()` or `var()`: given either, it keeps its
 * previous fill and draws in the wrong colour (the prototype's bug). So a
 * token is resolved the way the page resolves it: set it as the `color`
 * of a hidden probe inside the component and read back the computed
 * rgb() value. The probe inherits the component's `color-scheme`, so the
 * light or dark value comes out as the page shows it.
 *
 * `onSchemeChange` lets a canvas redraw when the system scheme flips.
 */

export interface TokenReader {
  colour(token: string): string;
  font(token: string): string;
}

export function tokenReader(host: HTMLElement): TokenReader {
  const probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.display = 'none';
  host.append(probe);

  return {
    colour(token) {
      probe.style.color = `var(${token})`;
      return getComputedStyle(probe).color;
    },
    font(token) {
      probe.style.fontFamily = `var(${token})`;
      return getComputedStyle(probe).fontFamily;
    },
  };
}

const DARK = window.matchMedia('(prefers-color-scheme: dark)');

export function onSchemeChange(callback: () => void): void {
  DARK.addEventListener('change', callback);
}
