import { useEffect, useState } from 'react';
import { ReactFlow, useNodesInitialized, useNodesState, type Node } from '@xyflow/react';

const initialNodes: Node[] = [
  { id: 'a', data: { label: 'a' }, position: { x: 0, y: 0 } },
  { id: 'b', data: { label: 'b' }, position: { x: 200, y: 100 } },
];

function InitializedHistory() {
  const nodesInitialized = useNodesInitialized();
  const [history, setHistory] = useState<boolean[]>([]);

  useEffect(() => {
    setHistory((h) => (h.at(-1) === nodesInitialized ? h : [...h, nodesInitialized]));
  }, [nodesInitialized]);

  return <output data-testid="nodes-initialized">{history.join(',')}</output>;
}

function ControlledFlow({ withHandler }: { withHandler: boolean }) {
  const [nodes, , onNodesChange] = useNodesState(initialNodes);

  return (
    <ReactFlow nodes={nodes} onNodesChange={withHandler ? onNodesChange : undefined}>
      <InitializedHistory />
    </ReactFlow>
  );
}

// ?mode=empty | controlled-without-handler | controlled | default
export default function UseNodesInitializedFlow() {
  const mode = new URLSearchParams(window.location.search).get('mode');

  switch (mode) {
    case 'empty':
      return (
        <ReactFlow nodes={[]}>
          <InitializedHistory />
        </ReactFlow>
      );
    case 'default':
      return (
        <ReactFlow defaultNodes={initialNodes}>
          <InitializedHistory />
        </ReactFlow>
      );
    default:
      return <ControlledFlow withHandler={mode === 'controlled'} />;
  }
}
