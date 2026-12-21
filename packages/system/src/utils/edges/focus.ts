import type {
  AutoPanOnEdgeFocus,
  BezierPathOptions,
  EdgeBase,
  Position,
  SmoothStepPathOptions,
  Transform,
  XYPosition,
} from '../../types';
import { getBezierPath } from './bezier-edge';
import { getEdgeCenter } from './general';
import { getSmoothStepPath } from './smoothstep-edge';

/**
 * Checks whether a point in flow coordinates lies within the visible viewport.
 * @internal
 */
export function isPointInViewport(
  point: XYPosition,
  { width, height, transform }: { width: number; height: number; transform: Transform }
): boolean {
  if (width <= 0 || height <= 0 || transform[2] <= 0) {
    return false;
  }

  const minX = -transform[0] / transform[2];
  const maxX = (width - transform[0]) / transform[2];
  const minY = -transform[1] / transform[2];
  const maxY = (height - transform[1]) / transform[2];

  return point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY;
}

export type GetEdgeFocusCenterParams<EdgeType extends EdgeBase = EdgeBase> = {
  edge: EdgeType;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  sourcePosition: Position;
  targetPosition: Position;
  autoPanOnEdgeFocus: AutoPanOnEdgeFocus<EdgeType>;
  pathOptions?: SmoothStepPathOptions & BezierPathOptions;
};

/**
 * Computes the target center point for panning to a focused edge, or `null` if panning should be skipped.
 * @internal
 */
export function getEdgeFocusCenter<EdgeType extends EdgeBase = EdgeBase>({
  edge,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  autoPanOnEdgeFocus,
  pathOptions,
}: GetEdgeFocusCenterParams<EdgeType>): XYPosition | null {
  if (!autoPanOnEdgeFocus) {
    return null;
  }

  if (typeof autoPanOnEdgeFocus === 'function') {
    const center = autoPanOnEdgeFocus(edge);
    return center && Number.isFinite(center.x) && Number.isFinite(center.y) ? center : null;
  }

  const resolvedPathOptions =
    pathOptions ??
    ('pathOptions' in edge
      ? (edge as EdgeBase & { pathOptions?: SmoothStepPathOptions & BezierPathOptions }).pathOptions
      : undefined);

  const edgeType = edge.type ?? 'default';

  switch (edgeType) {
    case 'default':
    case 'bezier': {
      const [, labelX, labelY] = getBezierPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
        curvature: resolvedPathOptions?.curvature,
      });
      return { x: labelX, y: labelY };
    }
    case 'smoothstep': {
      const [, labelX, labelY] = getSmoothStepPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
        borderRadius: resolvedPathOptions?.borderRadius,
        offset: resolvedPathOptions?.offset,
        stepPosition: resolvedPathOptions?.stepPosition,
      });
      return { x: labelX, y: labelY };
    }
    case 'step': {
      const [, labelX, labelY] = getSmoothStepPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
        offset: resolvedPathOptions?.offset,
        stepPosition: resolvedPathOptions?.stepPosition,
        borderRadius: 0,
      });
      return { x: labelX, y: labelY };
    }
    default: {
      const [centerX, centerY] = getEdgeCenter({
        sourceX,
        sourceY,
        targetX,
        targetY,
      });
      return { x: centerX, y: centerY };
    }
  }
}
