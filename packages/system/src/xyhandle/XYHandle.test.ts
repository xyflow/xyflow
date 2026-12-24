import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ConnectionMode, Position, type InternalNodeBase, type NodeLookup } from '../types';
import { XYHandle } from './XYHandle';
import type { Result } from './types';

function createNode(id: string, x: number, y: number): InternalNodeBase {
  const node = { id, position: { x, y }, data: {} };

  return {
    ...node,
    measured: { width: 100, height: 40 },
    internals: {
      positionAbsolute: { x, y },
      z: 0,
      userNode: node,
      isParent: false,
      handleBounds: {
        source: [
          { id: null, nodeId: id, type: 'source', position: Position.Right, x: 95, y: 15, width: 10, height: 10 },
        ],
        target: [
          { id: null, nodeId: id, type: 'target', position: Position.Left, x: -5, y: 15, width: 10, height: 10 },
        ],
      },
    },
  };
}

class FakeMouseEvent {
  constructor(
    readonly clientX: number,
    readonly clientY: number
  ) {}
}

describe('XYHandle.getClickConnectEndState', () => {
  beforeAll(() => {
    vi.stubGlobal('MouseEvent', FakeMouseEvent);
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  const nodeA = createNode('A', 0, 0);
  const nodeB = createNode('B', 300, 200);
  const nodeLookup: NodeLookup = new Map([
    ['A', nodeA],
    ['B', nodeB],
  ]);
  const toHandle = {
    id: null,
    nodeId: 'B',
    type: 'target' as const,
    position: Position.Left,
    x: 300,
    y: 220,
    width: 10,
    height: 10,
  };
  const event = new FakeMouseEvent(320, 240) as unknown as MouseEvent;
  const params = {
    fromHandle: { nodeId: 'A', type: 'source' as const, id: null },
    nodeLookup,
    connectionMode: ConnectionMode.Strict,
    domNode: null,
    transform: [0, 0, 1] as [number, number, number],
  };

  it('reports the start and end handles of a valid click connection', () => {
    const result: Result = {
      handleDomNode: null,
      isValid: true,
      connection: { source: 'A', sourceHandle: null, target: 'B', targetHandle: null },
      toHandle,
    };

    expect(XYHandle.getClickConnectEndState(event, { ...params, result })).toEqual({
      isValid: true,
      from: { x: 100, y: 20 },
      fromHandle: nodeA.internals.handleBounds!.source![0],
      fromPosition: Position.Right,
      fromNode: nodeA,
      to: { x: 300, y: 220 },
      toHandle,
      toPosition: Position.Left,
      toNode: nodeB,
      pointer: { x: 320, y: 240 },
    });
  });

  it('reports an invalid click connection like a drag that ends on an invalid handle', () => {
    const result: Result = { handleDomNode: null, isValid: false, connection: null, toHandle };
    const state = XYHandle.getClickConnectEndState(event, { ...params, result });

    expect(state.isValid).toBe(false);
    expect(state.fromNode).toBe(nodeA);
    expect(state.toNode).toBe(nodeB);
    expect(state.to).toEqual({ x: 320, y: 240 });
    expect(state.toPosition).toBe(Position.Left);
  });
});
