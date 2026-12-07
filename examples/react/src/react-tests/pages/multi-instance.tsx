import {
  ReactFlow,
  ReactFlowProvider,
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';

function LabelEdge(props: EdgeProps) {
  const [path, labelX, labelY] = getSmoothStepPath(props);

  return (
    <>
      <BaseEdge path={path} />
      <EdgeLabelRenderer>
        <div
          className="label"
          style={{ position: 'absolute', transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
        >
          {props.id}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const edgeTypes = { default: LabelEdge };

const nodes = [
  { id: 'a', data: { label: 'a' }, position: { x: 0, y: 0 } },
  { id: 'b', data: { label: 'b' }, position: { x: 0, y: 150 } },
];

// Two flows with their own provider, each edge label must end up in the EdgeLabelRenderer of its own flow
export default function MultiInstance() {
  return (
    <div style={{ display: 'flex', height: '100%' }}>
      {['flow-a', 'flow-b'].map((id) => (
        <div key={id} style={{ flex: 1 }}>
          <ReactFlowProvider>
            <ReactFlow
              id={id}
              defaultNodes={nodes}
              defaultEdges={[{ id: `${id}-edge`, source: 'a', target: 'b' }]}
              edgeTypes={edgeTypes}
            />
          </ReactFlowProvider>
        </div>
      ))}
    </div>
  );
}
