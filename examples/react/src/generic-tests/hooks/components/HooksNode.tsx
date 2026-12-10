import { useCallback, useEffect, useState } from 'react';
import {
  useEdges,
  useNodes,
  useNodesInitialized,
  useOnViewportChange,
  useReactFlow,
  useViewport,
  type Viewport,
} from '@xyflow/react';

const round = (value: number) => Math.round(value * 100) / 100;
const formatViewport = ({ x, y, zoom }: Viewport) => [x, y, zoom].map(round).join(',');

// Renders the results of the hooks, so that the Playwright tests can read them
export default function HooksNode() {
  const nodes = useNodes();
  const edges = useEdges();
  const nodesInitialized = useNodesInitialized();
  const viewport = useViewport();
  const { addNodes, deleteElements } = useReactFlow();

  const [initializedHistory, setInitializedHistory] = useState<boolean[]>([]);
  const [viewportEvents, setViewportEvents] = useState<string[]>([]);
  const [viewportChanges, setViewportChanges] = useState(0);

  useEffect(() => {
    setInitializedHistory((history) =>
      history.at(-1) === nodesInitialized ? history : [...history, nodesInitialized]
    );
  }, [nodesInitialized]);

  useOnViewportChange({
    onStart: useCallback(
      (vp: Viewport) => setViewportEvents((events) => [...events, `start:${formatViewport(vp)}`]),
      []
    ),
    onChange: useCallback(() => setViewportChanges((changes) => changes + 1), []),
    onEnd: useCallback((vp: Viewport) => setViewportEvents((events) => [...events, `end:${formatViewport(vp)}`]), []),
  });

  const userNodes = nodes
    .filter((node) => node.id !== 'probe')
    .map(
      (node) =>
        `${node.id}@${round(node.position.x)},${round(node.position.y)}:${node.measured?.width ? 'measured' : 'unmeasured'}`
    );

  return (
    <div className="nodrag nopan">
      <output data-testid="hook-nodes">{userNodes.join(';')}</output>
      <output data-testid="hook-edges">{edges.map((edge) => edge.id).join(',')}</output>
      <output data-testid="hook-nodes-initialized">{initializedHistory.join(',')}</output>
      <output data-testid="hook-viewport">{formatViewport(viewport)}</output>
      <output data-testid="hook-viewport-events">{viewportEvents.join(';')}</output>
      <output data-testid="hook-viewport-changes">{viewportChanges}</output>
      <button onClick={() => addNodes({ id: 'c', data: { label: 'c' }, position: { x: 500, y: 200 } })}>
        Add node
      </button>
      <button onClick={() => deleteElements({ edges: [{ id: 'ab' }] })}>Delete edge</button>
    </div>
  );
}
