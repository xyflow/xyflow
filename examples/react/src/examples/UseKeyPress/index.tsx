import { useKeyPress } from '@xyflow/react';
import { useEffect, useState } from 'react';

const UseKeyPressComponent = () => {
  const metaPressed = useKeyPress(['Meta']);
  // hold Shift and press "z" repeatedly: the counter should go up on every press
  const comboPressed = useKeyPress(['Shift+Z', 'Control+z']);
  const [comboCount, setComboCount] = useState(0);

  useEffect(() => {
    console.log({ metaPressed });
  }, [metaPressed]);

  useEffect(() => {
    if (comboPressed) {
      setComboCount((count) => count + 1);
    }
  }, [comboPressed]);

  return (
    <div style={{ padding: 20 }}>
      <div>Meta pressed: {String(metaPressed)}</div>
      <div>
        Shift+Z / Control+z pressed: {String(comboPressed)} (count: {comboCount})
      </div>
    </div>
  );
};

export default UseKeyPressComponent;
