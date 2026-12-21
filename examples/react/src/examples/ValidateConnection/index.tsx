import { useCallback, useState } from 'react';
import {
  ReactFlow,
  addEdge,
  Background,
  Controls,
  Panel,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type IsValidConnection,
  type Node,
  type OnConnect,
  type OnConnectEnd,
} from '@xyflow/react';

type WorkflowNodeData = {
  label: string;
  role: 'start' | 'task' | 'end';
};

const initialNodes: Node<WorkflowNodeData>[] = [
  {
    id: 'start-1',
    type: 'input',
    position: { x: 80, y: 140 },
    data: { label: 'Start (Source only)', role: 'start' },
  },
  {
    id: 'task-1',
    position: { x: 320, y: 60 },
    data: { label: 'Task A', role: 'task' },
  },
  {
    id: 'task-2',
    position: { x: 320, y: 220 },
    data: { label: 'Task B', role: 'task' },
  },
  {
    id: 'end-1',
    type: 'output',
    position: { x: 580, y: 140 },
    data: { label: 'End (Target only)', role: 'end' },
  },
];

const initialEdges: Edge[] = [
  { id: 'e-start-task1', source: 'start-1', target: 'task-1' },
];

export default function ValidateConnectionFlow() {
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [feedback, setFeedback] = useState<string>(
    'Drag from a source handle to a target handle to test connection rules.'
  );

  const validatePair = useCallback(
    (connection: Pick<Connection | Edge, 'source' | 'target'>): { valid: boolean; reason: string } => {
      if (!connection.source || !connection.target) {
        return { valid: false, reason: 'Missing source or target node.' };
      }
      if (connection.source === connection.target) {
        return { valid: false, reason: 'Rejected: self-loop connections are not allowed.' };
      }

      const sourceNode = nodes.find((n) => n.id === connection.source);
      const targetNode = nodes.find((n) => n.id === connection.target);

      if (!sourceNode || !targetNode) {
        return { valid: false, reason: 'Rejected: source or target node not found.' };
      }
      if (sourceNode.data.role === 'end') {
        return { valid: false, reason: 'Rejected: End nodes cannot have outgoing edges.' };
      }
      if (targetNode.data.role === 'start') {
        return { valid: false, reason: 'Rejected: Start nodes cannot have incoming edges.' };
      }

      const duplicate = edges.some(
        (e) => e.source === connection.source && e.target === connection.target
      );
      if (duplicate) {
        return { valid: false, reason: 'Rejected: edge already exists between these nodes.' };
      }

      return {
        valid: true,
        reason: `Connected ${sourceNode.data.label} -> ${targetNode.data.label}.`,
      };
    },
    [edges, nodes]
  );

  const isValidConnection: IsValidConnection = useCallback(
    (connection) => validatePair(connection).valid,
    [validatePair]
  );

  const onConnect: OnConnect = useCallback(
    (connection) => {
      const check = validatePair(connection);
      setFeedback(check.reason);
      if (check.valid) {
        setEdges((eds) => addEdge(connection, eds));
      }
    },
    [setEdges, validatePair]
  );

  const onConnectEnd: OnConnectEnd = useCallback((_, connectionState) => {
    if (!connectionState.isValid && connectionState.fromNode && connectionState.toNode) {
      setFeedback(
        `Rejected connection from ${connectionState.fromNode.id} to ${connectionState.toNode.id}.`
      );
    }
  }, []);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      isValidConnection={isValidConnection}
      onConnect={onConnect}
      onConnectEnd={onConnectEnd}
      fitView
    >
      <Background />
      <Controls />
      <Panel position="top-right">
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #d4d4d8',
            borderRadius: 8,
            padding: '8px 12px',
            fontSize: 13,
            maxWidth: 320,
          }}
        >
          <strong>Connection Validation:</strong> {feedback}
        </div>
      </Panel>
    </ReactFlow>
  );
}
