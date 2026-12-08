import { useRef } from 'react';
import { useEdgesData, useReactFlow } from '@xyflow/react';

export default function EdgesDataPanel() {
  const { setEdges, updateEdgeData } = useReactFlow();
  const edge = useEdgesData('a-b');
  const edges = useEdgesData(['a-b', 'b-c', 'missing']);
  const missingEdge = useEdgesData('missing');
  const renders = useRef(0);
  renders.current++;

  return (
    <div style={{ display: 'grid', gap: 4, padding: 8, background: 'white', border: '1px solid #ddd' }}>
      {/* only used by the e2e test to check that selection changes don't re-render */}
      <output data-testid="data-renders" hidden>
        {renders.current}
      </output>
      <div>
        useEdgesData('a-b'): <output data-testid="edge-data">{String(edge?.data?.value ?? 'missing')}</output>
      </div>
      <div>
        useEdgesData(['a-b', 'b-c', 'missing']):{' '}
        <output data-testid="edges-data">
          {edges.map(({ id, data }) => `${id}:${String(data?.value ?? '')}`).join(',')}
        </output>
      </div>
      <div>
        useEdgesData('missing'): <output data-testid="missing-edge-data">{JSON.stringify(missingEdge)}</output>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button
          onClick={() =>
            setEdges((edges) => edges.map((edge) => (edge.id === 'a-b' ? { ...edge, selected: !edge.selected } : edge)))
          }
        >
          Select observed edge
        </button>
        <button onClick={() => updateEdgeData('a-b', (edge) => ({ value: Number(edge.data?.value ?? 0) + 1 }))}>
          Increment observed data
        </button>
      </div>
    </div>
  );
}
