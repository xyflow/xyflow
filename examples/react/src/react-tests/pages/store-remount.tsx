import { useEffect, useLayoutEffect, useState } from 'react';
import { ReactFlow, ReactFlowProvider, useReactFlowStoreApi, type Node, type NodeProps } from '@xyflow/react';

type StoreCheck = { nodes: number; nodeLookup: number };

declare global {
  interface Window {
    storeChecks: StoreCheck[];
  }
}

window.storeChecks = [];

// Reports the store state from inside a custom node effect. Both nodes report on every render.
function CheckerNode({ data }: NodeProps) {
  const { nodesStore } = useReactFlowStoreApi();
  const useCheckEffect = data.layoutEffect ? useLayoutEffect : useEffect;

  useCheckEffect(() => {
    const { nodes, nodeLookup } = nodesStore.getState();
    window.storeChecks.push({ nodes: nodes.length, nodeLookup: nodeLookup.size });
  });

  return <div>{data.label as string}</div>;
}

const nodeTypes = { checker: CheckerNode };

// ?effect=layout uses useLayoutEffect in the custom nodes, ?mode=default passes defaultNodes instead of nodes
export default function StoreRemount() {
  const params = new URLSearchParams(window.location.search);
  const layoutEffect = params.get('effect') === 'layout';
  const uncontrolled = params.get('mode') === 'default';

  const [nodes] = useState<Node[]>(() =>
    ['1', '2'].map((id, index) => ({
      id,
      type: 'checker',
      data: { label: `Node ${id}`, layoutEffect },
      position: { x: index * 200, y: index * 200 },
    }))
  );
  const [remountKey, setRemountKey] = useState(0);

  return (
    <ReactFlowProvider>
      <button onClick={() => setRemountKey((key) => key + 1)}>Remount</button>
      <ReactFlow
        key={remountKey}
        {...(uncontrolled ? { defaultNodes: nodes } : { nodes })}
        nodeTypes={nodeTypes}
        style={{ height: 500 }}
      />
    </ReactFlowProvider>
  );
}
