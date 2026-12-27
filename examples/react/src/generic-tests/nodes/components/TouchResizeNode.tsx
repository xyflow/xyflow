import { useState } from 'react';
import { NodeResizer, type NodeProps } from '@xyflow/react';

// `maxHeight` and `onResizeEnd` change with every resize step
export default function TouchResizeNode({ width = 0 }: NodeProps) {
  const [finishedWidth, setFinishedWidth] = useState<number>();

  return (
    <>
      <NodeResizer maxHeight={width * 2} onResizeEnd={() => setFinishedWidth(width)} />
      <output data-testid="finished-width">{finishedWidth}</output>
    </>
  );
}
