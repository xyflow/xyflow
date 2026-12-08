import { ReactFlow, type Edge, type Node } from '@xyflow/react';

const nodes: Node[] = [
  { id: 'a', data: { label: 'a' }, position: { x: 100, y: 100 } },
  { id: 'unknown', type: 'unknown', data: { label: 'unknown type' }, position: { x: 100, y: 300 } },
];

const edges: Edge[] = [{ id: 'a-unknown', type: 'unknown', source: 'a', target: 'unknown' }];

// Controlled nodes and edges without any change handler. Uses unknown node and edge types on purpose.
export default function ControlledProps() {
  return <ReactFlow nodes={nodes} edges={edges} nodeDragThreshold={0} defaultViewport={{ x: 0, y: 0, zoom: 1 }} />;
}
