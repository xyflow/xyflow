import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { ReactFlow, type Node } from '@xyflow/react';
import flowStyles from '@xyflow/react/dist/style.css?inline';

const nodes: Node[] = [{ id: 'a', position: { x: 40, y: 40 }, data: { label: 'Node A' } }];

export default function ShadowDom() {
  const [root, setRoot] = useState<ShadowRoot | null>(null);
  const [lastClick, setLastClick] = useState('No clicks');

  const attachRoot = useCallback((host: HTMLDivElement | null) => {
    if (host) {
      setRoot(host.shadowRoot ?? host.attachShadow({ mode: 'open' }));
    }
  }, []);

  return (
    <>
      <output data-testid="last-click">{lastClick}</output>
      <div ref={attachRoot} style={{ height: 400 }} />
      {root &&
        createPortal(
          <>
            <style>{flowStyles}</style>
            <ReactFlow
              defaultNodes={nodes}
              nodeDragThreshold={20}
              onNodeClick={(_, node) => setLastClick(`Node ${node.id}`)}
              onPaneClick={() => setLastClick('Pane')}
            />
          </>,
          root
        )}
    </>
  );
}
