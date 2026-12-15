import { describe, it, expect } from 'vitest';
import { DEFAULT_LAYOUT, WIDGET_META } from '../widget-meta';

// Skipped: upstream v3.2.0 ships this test but not the script it imports
// (.github/scripts/ui-check/widgets.mjs). Re-enable once upstream adds the file.
const TOUR_SCRIPT = '../../../../.github/scripts/ui-check/widgets.mjs';
const loadTour = () => import(/* @vite-ignore */ TOUR_SCRIPT);

describe.skip('UI tour widget list', () => {
  it('lists every look of WIDGET_META in board order with its family, sizes and default size', async () => {
    const { LOOKS } = await loadTour();
    expect(LOOKS).toEqual(WIDGET_META.map((w) => ({
      id: w.id, family: w.family, sizes: w.sizes.join(''), defaultSize: w.defaultSize,
    })));
  });

  it('builds the same standard arrangement as the app', async () => {
    const { DEFAULT_LAYOUT: TOUR_DEFAULT } = await loadTour();
    expect(TOUR_DEFAULT).toEqual(DEFAULT_LAYOUT);
  });
});
