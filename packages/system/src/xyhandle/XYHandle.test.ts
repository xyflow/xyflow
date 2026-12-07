import { describe, expect, it, vi } from 'vitest';

import { ConnectionMode, Position, type InternalNodeBase, type NodeLookup } from '../types';
import { XYHandle } from './XYHandle';

function createNodeLookup(): NodeLookup {
  const targetNode = {
    id: '2',
    position: { x: 100, y: 0 },
    data: {},
    internals: {
      positionAbsolute: { x: 100, y: 0 },
      handleBounds: {
        source: [],
        target: [
          {
            id: 'in',
            nodeId: '2',
            x: 0,
            y: 10,
            position: Position.Left,
            type: 'target',
            width: 8,
            height: 8,
          },
        ],
      },
    },
  } as unknown as InternalNodeBase;

  return new Map([['2', targetNode]]);
}

function createDoc(classes: string[]) {
  const handleDomNode = {
    classList: {
      contains: (className: string) => classes.includes(className),
    },
    getAttribute: (name: string) => (name === 'data-nodeid' ? '2' : name === 'data-handleid' ? 'in' : null),
  };

  return {
    querySelector: () => handleDomNode,
    elementFromPoint: () => null,
  } as unknown as Document;
}

class TestMouseEvent {
  clientX = 100;
  clientY = 14;
}

vi.stubGlobal('MouseEvent', TestMouseEvent);

function checkHandle(classes: string[]) {
  return XYHandle.isValid(new TestMouseEvent() as unknown as MouseEvent, {
    handle: { nodeId: '2', id: 'in', type: 'target' },
    connectionMode: ConnectionMode.Strict,
    fromNodeId: '1',
    fromHandleId: 'out',
    fromType: 'source',
    doc: createDoc(classes),
    lib: 'react',
    flowId: '1',
    nodeLookup: createNodeLookup(),
  });
}

describe('XYHandle.isValid', () => {
  it('does not expose a handle with isConnectableEnd set to false as connection target', () => {
    const result = checkHandle(['react-flow__handle', 'target', 'connectable']);

    expect(result.isValid).toBe(false);
    expect(result.connection).toBeNull();
    expect(result.toHandle).toBeNull();
  });

  it('exposes a connectable end handle as connection target', () => {
    const result = checkHandle(['react-flow__handle', 'target', 'connectable', 'connectableend']);

    expect(result.isValid).toBe(true);
    expect(result.connection).toEqual({
      source: '1',
      sourceHandle: 'out',
      target: '2',
      targetHandle: 'in',
    });
    expect(result.toHandle?.nodeId).toBe('2');
    expect(result.toHandle?.id).toBe('in');
  });
});
