import { Handle, Position } from '@xyflow/react';

// a source handle that can start connections but never be a connection's end
export default function SourceOnlyNode() {
  return (
    <div style={{ padding: 10, border: '1px solid #1a192b', background: 'white' }}>
      Source only
      <Handle type="source" position={Position.Bottom} isConnectableEnd={false} />
    </div>
  );
}
