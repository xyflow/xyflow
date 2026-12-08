import { useCallback, useState } from 'react';
import { ReactFlow, Panel, useReactFlow, type Node, type NodeChange, type OnNodesChange } from '@xyflow/react';

declare global {
  interface Window {
    nodeChanges: NodeChange[][];
  }
}

window.nodeChanges = [];

const initialNodes: Node[] = [
  { id: '1', data: { label: 'Node 1' }, position: { x: 0, y: 0 }, style: { width: 100, height: 40 } },
  { id: '2', data: { label: 'Node 2' }, position: { x: 200, y: 200 }, style: { width: 80, height: 50 } },
];

function ResizeButton() {
  const { updateNode } = useReactFlow();

  return (
    <Panel position="top-right">
      <button onClick={() => updateNode('1', { style: { width: 200, height: 100 } })}>Resize node</button>
    </Panel>
  );
}

// Records every batch of changes passed to onNodesChange
export default function OnNodesChangeFlow() {
  const [nodes, setNodes] = useState(initialNodes);
  const onNodesChange: OnNodesChange = useCallback((changes) => {
    window.nodeChanges.push(changes.toArray());
    setNodes((nds) => changes.applyTo(nds));
  }, []);

  return (
    <ReactFlow
      nodes={nodes}
      onNodesChange={onNodesChange}
      nodeDragThreshold={0}
      defaultViewport={{ x: 100, y: 100, zoom: 1 }}
    >
      <ResizeButton />
    </ReactFlow>
  );
}
