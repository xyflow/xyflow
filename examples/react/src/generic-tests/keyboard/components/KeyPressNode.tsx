import { useEffect, useState } from 'react';
import { useKeyPress } from '@xyflow/react';

// Renders the results of useKeyPress, so that the Playwright tests can read them
export default function KeyPressNode() {
  const shiftPressed = useKeyPress('Shift');
  // an inline array on purpose: it is a new array on every render
  const comboPressed = useKeyPress(['Shift+Z', 'Control+z']);
  const [comboCount, setComboCount] = useState(0);
  const threeKeysPressed = useKeyPress('Control+Shift+Z');
  // a modifier and a key without modifier, so the modifier can't be released based on the key codes alone
  const shiftOrSpacePressed = useKeyPress(['Shift', 'Space']);
  // the space bar as a key instead of a code
  const spacePressed = useKeyPress(' ');
  // '+' separates the keys of a combination, but it is a key as well
  const plusPressed = useKeyPress('+');
  const plusComboPressed = useKeyPress(['Shift++', '++x']);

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
      <div data-testid="three-keys-pressed">{String(threeKeysPressed)}</div>
      <div data-testid="shift-or-space-pressed">{String(shiftOrSpacePressed)}</div>
      <div data-testid="space-pressed">{String(spacePressed)}</div>
      <div data-testid="plus-pressed">{String(plusPressed)}</div>
      <div data-testid="plus-combo-pressed">{String(plusComboPressed)}</div>
    </div>
  );
}
