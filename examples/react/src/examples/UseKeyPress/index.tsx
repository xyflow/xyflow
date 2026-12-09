import { useEffect, useState } from 'react';
import { ReactFlow, Background, Panel, useKeyPress, useOptionsStore, type Node, type Edge } from '@xyflow/react';

const initialNodes: Node[] = [
  { id: '1', type: 'input', data: { label: 'Node 1' }, position: { x: 250, y: 5 } },
  { id: '2', data: { label: 'Node 2' }, position: { x: 100, y: 100 } },
  { id: '3', data: { label: 'Node 3' }, position: { x: 400, y: 100 } },
];

const initialEdges: Edge[] = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e1-3', source: '1', target: '3' },
];

function KeyPressPanel() {
  // the same hook the flow uses for its selection key
  const selectionKeyPressed = useKeyPress('Shift');
  const multiSelectionActive = useOptionsStore((state) => state.multiSelectionActive);
  // hold Shift and press "z" repeatedly: the counter should go up on every press
  const comboPressed = useKeyPress(['Shift+Z', 'Control+z']);
  const [comboCount, setComboCount] = useState(0);

  useEffect(() => {
    if (comboPressed) {
      setComboCount((count) => count + 1);
    }
  }, [comboPressed]);

  return (
    <Panel position="top-left">
      <div>Selection key (Shift) pressed: {String(selectionKeyPressed)}</div>
      <div>Multi selection (Meta on macOS, Control elsewhere) active: {String(multiSelectionActive)}</div>
      <div>
        Shift+Z / Control+z pressed: {String(comboPressed)} (count: {comboCount})
      </div>
      <div style={{ marginTop: 8, fontSize: 12, maxWidth: 320 }}>
        Hold Shift and press Cmd+4 (macOS screenshot), then cancel with Esc and release all keys. The keys should be
        released with the next click, scroll or key press.
      </div>
    </Panel>
  );
}

const UseKeyPressFlow = () => (
  <ReactFlow defaultNodes={initialNodes} defaultEdges={initialEdges} fitView>
    <Background />
    <KeyPressPanel />
  </ReactFlow>
);

export default UseKeyPressFlow;
