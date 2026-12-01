import { describe, expect, it } from 'vitest';

import { computePageGaps, formatPageNumber, pageNumberFor, PAGE_CONTENT_HEIGHT, PAGE_GAP_BAND, PAGE_MARGIN_V, PagePoint, toRoman } from './page-breaks';
import type { PageNumbering } from '../../core/models/document.model';

const CONTENT = PAGE_CONTENT_HEIGHT; // 960
const MARGIN = PAGE_MARGIN_V;        // 80
const BAND = PAGE_GAP_BAND;          // 48

function pts(...strides: number[]): PagePoint[] {
  return strides.map((stride, i) => ({ pos: i * 100, stride }));
}

describe('computePageGaps', () => {
  it('returns no gaps when all content fits on one page', () => {
    expect(computePageGaps(pts(300, 200, 400), CONTENT, MARGIN, BAND)).toEqual([]);
  });

  it('inserts a gap before the point that would cross the boundary', () => {
    // 700 used; next (400) would land at 1100 > 960 → pushed to page 2.
    const gaps = computePageGaps(pts(700, 400, 100), CONTENT, MARGIN, BAND);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].index).toBe(1);
    expect(gaps[0].pos).toBe(100);
    expect(gaps[0].height).toBe(260 + 2 * MARGIN + BAND); // fill + margins + band
    expect(gaps[0].bandTop).toBe(260 + MARGIN);           // band sits after prev-page margin
  });

  it('produces a gap per page boundary on multi-page documents', () => {
    const gaps = computePageGaps(pts(600, 500, 500, 200), CONTENT, MARGIN, BAND);
    // point1 pushed (600+500 > 960), point2 pushed again (500+500 > 960)
    expect(gaps.map(g => g.index)).toEqual([1, 2]);
    expect(gaps[1].height).toBe(460 + 2 * MARGIN + BAND);
  });

  it('does not slice an oversized segment taller than a page', () => {
    const gaps = computePageGaps(pts(200, 1500, 100), CONTENT, MARGIN, BAND);
    // 200 + 1500 > 960 but 1500 > 960 → straddles invisibly, no gap before it.
    // After straddling, used = (200+1500) % 960 = 740; +100 fits.
    expect(gaps).toEqual([]);
  });

  it('keeps tracking page position after an oversized segment', () => {
    // used after straddle = 740; next point 400 → 1140 > 960 → gap before index 2.
    const gaps = computePageGaps(pts(200, 1500, 400), CONTENT, MARGIN, BAND);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].index).toBe(2);
    expect(gaps[0].height).toBe(220 + 2 * MARGIN + BAND);
  });

  it('emits a gap after a page that is exactly full', () => {
    const gaps = computePageGaps(pts(960, 100), CONTENT, MARGIN, BAND);
    expect(gaps.map(g => g.index)).toEqual([1]);
    expect(gaps[0].height).toBe(0 + 2 * MARGIN + BAND);
  });

  it('ignores zero-height points', () => {
    expect(computePageGaps(pts(0, 500, 0, 100), CONTENT, MARGIN, BAND)).toEqual([]);
  });

  it('pulls the break back over a keep-with-next heading', () => {
    const points: PagePoint[] = [
      { pos: 0, stride: 900 },                              // long paragraph
      { pos: 10, stride: 30, keepWithNext: true },          // heading at page bottom
      { pos: 20, stride: 50 },                              // paragraph that overflows
    ];
    const gaps = computePageGaps(points, CONTENT, MARGIN, BAND);
    // Break lands before the heading (pos 10), not before the paragraph.
    expect(gaps).toHaveLength(1);
    expect(gaps[0].index).toBe(1);
    expect(gaps[0].pos).toBe(10);
    expect(gaps[0].height).toBe(60 + 2 * MARGIN + BAND);    // fill = 960 - 900
  });

  it('walks back over consecutive headings', () => {
    const points: PagePoint[] = [
      { pos: 0, stride: 890 },
      { pos: 10, stride: 30, keepWithNext: true },          // h2
      { pos: 20, stride: 25, keepWithNext: true },          // h3 nested heading
      { pos: 30, stride: 60 },                              // paragraph
    ];
    const gaps = computePageGaps(points, CONTENT, MARGIN, BAND);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].index).toBe(1);                          // break before the h2
    expect(gaps[0].pos).toBe(10);
    expect(gaps[0].height).toBe(70 + 2 * MARGIN + BAND);    // fill = 960 - 890
  });

  it('does not pull a break back across an existing gap', () => {
    const points: PagePoint[] = [
      { pos: 0, stride: 900 },
      { pos: 10, stride: 100, keepWithNext: true },         // pushed (900+100>960) → gap at 1
      { pos: 20, stride: 900 },                             // 100+900>960 → gap at 2
      { pos: 30, stride: 30, keepWithNext: true },          // fits: 900+30<=960 on page 3
      { pos: 40, stride: 960 },                             // 930+960>960 → gap pulled back to 3
      { pos: 50, stride: 50 },                              // 960+50>960 → gap at 5
    ];
    const gaps = computePageGaps(points, CONTENT, MARGIN, BAND);
    expect(gaps.map(g => g.index)).toEqual([1, 2, 3, 5]);
  });

  it('leaves top whitespace equal to fill + margins, not a raw seam', () => {
    const gaps = computePageGaps(pts(900, 200), CONTENT, MARGIN, BAND);
    expect(gaps[0].height - gaps[0].bandHeight - (960 - 900)).toBe(2 * MARGIN);
  });

  it('assigns sequential page numbers starting at 2 for the first gap', () => {
    const gaps = computePageGaps(pts(600, 500, 500, 200), CONTENT, MARGIN, BAND);
    expect(gaps.map(g => g.pageNumber)).toEqual([2, 3]);
  });
});

describe('toRoman', () => {
  it('converts numbers to roman numerals', () => {
    expect(toRoman(1)).toBe('I');
    expect(toRoman(4)).toBe('IV');
    expect(toRoman(9)).toBe('IX');
    expect(toRoman(14)).toBe('XIV');
    expect(toRoman(40)).toBe('XL');
    expect(toRoman(90)).toBe('XC');
    expect(toRoman(400)).toBe('CD');
    expect(toRoman(900)).toBe('CM');
    expect(toRoman(1994)).toBe('MCMXCIV');
    expect(toRoman(2024)).toBe('MMXXIV');
  });

  it('falls back to the plain number outside 1-3999', () => {
    expect(toRoman(0)).toBe('0');
    expect(toRoman(4000)).toBe('4000');
    expect(toRoman(-5)).toBe('-5');
  });
});

describe('formatPageNumber', () => {
  it('formats numeric, roman, dashed and prefixed styles', () => {
    expect(formatPageNumber(3, 'numeric')).toBe('3');
    expect(formatPageNumber(4, 'roman')).toBe('IV');
    expect(formatPageNumber(2, 'dashed')).toBe('- 2 -');
    expect(formatPageNumber(1, 'prefixed')).toBe('Page 1');
  });

  it('defaults unknown formats to the plain number', () => {
    expect(formatPageNumber(7, 'unknown')).toBe('7');
  });
});

const pn = (overrides: Partial<PageNumbering> = {}): PageNumbering => ({
  enabled: true, position: 'header', alignment: 'center',
  format: 'numeric', different_first_page: false, start_page: 1, ...overrides,
});

describe('pageNumberFor', () => {
  it('returns null when numbering is disabled or settings are missing', () => {
    expect(pageNumberFor(1, undefined)).toBeNull();
    expect(pageNumberFor(1, pn({ enabled: false }))).toBeNull();
  });

  it('numbers every page from 1 by default', () => {
    expect([1, 2, 3].map(p => pageNumberFor(p, pn()))).toEqual([1, 2, 3]);
  });

  it('skips pages before start_page and restarts the count at 1', () => {
    const settings = pn({ start_page: 3 });
    expect([1, 2, 3, 4].map(p => pageNumberFor(p, settings))).toEqual([null, null, 1, 2]);
  });

  it('blanks only physical page 1 when different_first_page is set', () => {
    const settings = pn({ different_first_page: true });
    expect([1, 2, 3].map(p => pageNumberFor(p, settings))).toEqual([null, 2, 3]);
  });

  it('combines start_page with different_first_page', () => {
    const settings = pn({ start_page: 2, different_first_page: true });
    expect([1, 2, 3].map(p => pageNumberFor(p, settings))).toEqual([null, 1, 2]);
  });
});
