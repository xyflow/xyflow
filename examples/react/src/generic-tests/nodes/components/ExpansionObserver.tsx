import { useEffect, useState } from 'react';
import { useOptionsStore } from '@xyflow/react';

export default function ExpansionObserver() {
  const middleware = useOptionsStore((state) => state.onNodesChangeMiddlewareMap);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    middleware.set('expansion-observer', (changes) => {
      const positions = changes.filter((change) => change.id === 'child' && change.type === 'position');
      if (positions.some((change) => change.type === 'position' && change.dragging !== undefined)) {
        setCount((value) => value + 1);
        if (positions.length !== 1) {
          setError('Duplicate drag positions');
        }
      }
      return changes;
    });
    return () => {
      middleware.delete('expansion-observer');
    };
  }, [middleware]);
  return (
    <span id="expansion-events" title={String(count)} aria-label={error}>
      Drag
    </span>
  );
}
