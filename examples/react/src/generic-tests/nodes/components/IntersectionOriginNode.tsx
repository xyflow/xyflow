import { useState } from 'react';
import { useReactFlow } from '@xyflow/react';

export default function IntersectionOriginNode() {
  const { getNode, getInternalNode, getIntersectingNodes, isNodeIntersecting } = useReactFlow();
  const [result, setResult] = useState('');

  const checkIntersections = () => {
    const root = getNode('root')!;
    const area = { x: 55, y: 55, width: 5, height: 5 };
    const child = getNode('child')!;
    const childArea = { x: 426, y: 426, width: 5, height: 5 };
    const movedChild = { ...child, position: { x: 150, y: 50 } };
    const ownOriginChild: typeof child = { ...child, origin: [0, 0] };

    setResult(
      JSON.stringify({
        rootObject: isNodeIntersecting(root, area),
        rootId: isNodeIntersecting({ id: root.id }, area),
        explicitTargets: getIntersectingNodes(area, true, [root]).map((node) => node.id),
        implicitTargets: getIntersectingNodes(area).map((node) => node.id),
        ownOrigin: isNodeIntersecting(getNode('own-origin')!, { x: 295, y: 295, width: 2, height: 2 }),
        child: isNodeIntersecting(child, childArea),
        explicitChild: getIntersectingNodes(childArea, true, [child]).map((node) => node.id),
        explicitChildFull: getIntersectingNodes(childArea, false, [child]).map((node) => node.id),
        childByNodeId: getIntersectingNodes({ id: 'target-probe' }, true, [child]).map((node) => node.id),
        internalChild: getIntersectingNodes(childArea, true, [getInternalNode('child')!]).map((node) => node.id),
        movedChildOutside: getIntersectingNodes(childArea, true, [movedChild]).map((node) => node.id),
        movedChildHit: getIntersectingNodes({ x: 526, y: 426, width: 5, height: 5 }, true, [movedChild]).map(
          (node) => node.id
        ),
        childOwnOrigin: getIntersectingNodes({ x: 490, y: 490, width: 5, height: 5 }, true, [ownOriginChild]).map(
          (node) => node.id
        ),
        externalChild: getIntersectingNodes(childArea, true, [{ ...child, id: 'external' }]).map((node) => node.id),
      })
    );
  };

  return (
    <div>
      <button className="nodrag" data-testid="check-intersections" onClick={checkIntersections}>
        Check intersections
      </button>
      <output data-testid="intersection-result">{result}</output>
    </div>
  );
}
