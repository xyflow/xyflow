import { describe, expect, it } from 'vitest';

import { MarkerType } from '../types';
import { createMarkerIds } from './marker';

describe('createMarkerIds', () => {
  it('uses the default color when a marker sets color to undefined', () => {
    const markers = createMarkerIds(
      [
        {
          id: 'e1-2',
          source: '1',
          target: '2',
          markerEnd: { type: MarkerType.ArrowClosed, color: undefined },
        },
      ],
      { defaultColor: '#b1b1b7' }
    );

    expect(markers).toHaveLength(1);
    expect(markers[0].color).toBe('#b1b1b7');
  });

  it('keeps the color of a marker over the default color', () => {
    const markers = createMarkerIds(
      [{ id: 'e1-2', source: '1', target: '2', markerEnd: { type: MarkerType.Arrow, color: 'red' } }],
      { defaultColor: '#b1b1b7' }
    );

    expect(markers[0].color).toBe('red');
  });
});
