import { useCallback, useState } from 'react';
import {
  ReactFlow,
  Panel,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
  type OnNodeDrag,
} from '@xyflow/react';

const initialNodes: Node[] = [
  { id: '1', data: { label: 'Node 1' }, position: { x: 0, y: 0 } },
  { id: '2', data: { label: 'Node 2' }, position: { x: 200, y: 200 } },
];

const initialEdges: Edge[] = [{ id: '1-2', source: '1', target: '2' }];

// Calls useReactFlow updates in the same event that emits a change to the controlled nodes or edges
function Flow() {
  const [nodes, setNodes] = useState(initialNodes);
  const [edges, setEdges] = useState(initialEdges);
  const { getNodes, setNodes: setFlowNodes, updateEdge } = useReactFlow();
  const onNodesChange: OnNodesChange = useCallback((changes) => setNodes((nds) => changes.applyTo(nds)), []);
  const onEdgesChange: OnEdgesChange = useCallback((changes) => setEdges((eds) => changes.applyTo(eds)), []);
  const onNodeDrag: OnNodeDrag = (_, draggedNode) => {
    setFlowNodes((nds) => nds.map((node) => ({ ...node, className: node.id === draggedNode.id ? '' : 'highlight' })));
  };

  // getNodes doesn't return the new node yet, but passing its result to setNodes shouldn't remove it
  const addNode = () => {
    setNodes((nds) => [...nds, { id: '3', data: { label: 'Node 3' }, position: { x: 200, y: 0 } }]);
    setFlowNodes(getNodes().map((node) => ({ ...node, className: 'highlight' })));
  };

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeDrag={onNodeDrag}
      nodeDragThreshold={0}
      onEdgeClick={(_, edge) => updateEdge(edge.id, { animated: true })}
      defaultViewport={{ x: 100, y: 100, zoom: 1 }}
    >
      <Panel position="top-right">
        <button onClick={addNode}>Add node</button>
      </Panel>
    </ReactFlow>
  );
}

export default function QueuedUpdatesFlow() {
  return (
    <ReactFlowProvider>
      <Flow />
    </ReactFlowProvider>
  );
}
