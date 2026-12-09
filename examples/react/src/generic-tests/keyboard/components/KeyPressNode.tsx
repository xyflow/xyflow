import { useEffect, useState } from 'react';
import { useKeyPress } from '@xyflow/react';

// Renders the results of useKeyPress, so that the Playwright tests can read them
export default function KeyPressNode() {
  const shiftPressed = useKeyPress('Shift');
  // an inline array on purpose: it is a new array on every render
  const comboPressed = useKeyPress(['Shift+Z', 'Control+z']);
  const [comboCount, setComboCount] = useState(0);

  useEffect(() => {
    if (comboPressed) {
      setComboCount((count) => count + 1);
    }
  }, [comboPressed]);

  return (
    <div>
      <div data-testid="shift-pressed">{String(shiftPressed)}</div>
      <div data-testid="combo-pressed">{String(comboPressed)}</div>
      <div data-testid="combo-count">{comboCount}</div>
    </div>
  );
}
