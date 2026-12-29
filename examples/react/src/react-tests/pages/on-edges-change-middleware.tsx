import { useCallback, useState } from 'react';
import {
  ReactFlow,
  Panel,
  useReactFlow,
  useEdgesState,
  experimental_useOnEdgesChangeMiddleware,
  type Node,
  type Edge,
  type EdgeChange,
  type OnEdgesChange,
} from '@xyflow/react';

const nodes: Node[] = [
  { id: 'a', position: { x: 100, y: 100 }, data: { label: 'A' } },
  { id: 'b', position: { x: 300, y: 300 }, data: { label: 'B' } },
];
const initialEdges: Edge[] = [{ id: 'a-b', source: 'a', target: 'b', label: 'Original' }];

declare global {
  interface Window {
    edgeMiddlewareCalls: EdgeChange[][];
    edgeChangeCalls: EdgeChange[][];
  }
}

window.edgeMiddlewareCalls = [];
window.edgeChangeCalls = [];

function Middleware({ mode }: { mode: string }) {
  experimental_useOnEdgesChangeMiddleware(
    useCallback(
      (changes: EdgeChange[]): EdgeChange[] => {
        window.edgeMiddlewareCalls.push(changes);
        if (mode === 'block') {
          return [];
        }
        return changes.map((change) =>
          change.type === 'replace' ? { ...change, item: { ...change.item, label: 'Transformed' } } : change
        );
      },
      [mode]
    )
  );
  return null;
}

function Actions() {
  const { deleteElements, setEdges } = useReactFlow();
  return (
    <Panel position="top-right">
      <button onClick={() => void deleteElements({ edges: [{ id: 'a-b' }] })}>Delete edge</button>
      <button onClick={() => setEdges((edges) => edges.map((edge) => ({ ...edge, label: 'Updated' })))}>
        Update edge
      </button>
    </Panel>
  );
}

export default function EdgeMiddlewareFlow() {
  const [edges, setEdges] = useEdgesState(initialEdges);
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') ?? 'block';
  const uncontrolled = params.has('uncontrolled');
  const [enabled, setEnabled] = useState(mode !== 'none');
  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => {
      window.edgeChangeCalls.push(changes.toArray());
      if (!uncontrolled) {
        setEdges((eds) => changes.applyTo(eds));
      }
    },
    [setEdges, uncontrolled]
  );

  return (
    <ReactFlow
      nodes={nodes}
      {...(uncontrolled ? { defaultEdges: initialEdges } : { edges })}
      onEdgesChange={onEdgesChange}
    >
      {enabled && <Middleware mode={mode} />}
      <Actions />
      <Panel position="bottom-right">
        <button onClick={() => setEnabled(false)}>Remove middleware</button>
      </Panel>
    </ReactFlow>
  );
}
