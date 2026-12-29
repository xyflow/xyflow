import {
  useEffect,
  useRef,
  type MouseEventHandler,
  type MutableRefObject,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
  type ReactNode,
} from 'react';
import cc from 'classcat';
import {
  getNodesInside,
  getEventPosition,
  SelectionMode,
  areSetsEqual,
  calcAutoPan,
  pointToRendererPoint,
  rendererPointToPoint,
  XYPosition,
  getSelectionChanges,
  type Optional,
  type FinalConnectionState,
  type ConnectionState,
} from '@xyflow/system';

import { UserSelection } from '../../components/UserSelection';
import { containerStyle } from '../../styles/utils';
import { useOptionsStore, useReactFlowStoreApi, useViewportStore } from '../../hooks/useReactFlowStore';
import type { ReactFlowProps } from '../../types';

type PaneProps = {
  isSelecting: boolean;
  selectionKeyPressed: boolean;
  children: ReactNode;
  paneDragThreshold: number;
} & Partial<
  Pick<
    ReactFlowProps,
    | 'selectionMode'
    | 'panOnDrag'
    | 'autoPanOnSelection'
    | 'onSelectionStart'
    | 'onSelectionEnd'
    | 'onPaneClick'
    | 'onPaneContextMenu'
    | 'onPaneScroll'
    | 'onPaneMouseEnter'
    | 'onPaneMouseMove'
    | 'onPaneMouseLeave'
    | 'selectionOnDrag'
  >
>;

// Invoke at event time so React Compiler can keep ref access outside render.
const invokeHandler = (
  event: ReactMouseEvent,
  handler: MouseEventHandler | undefined,
  containerRef: MutableRefObject<HTMLDivElement | null>
): void => {
  if (event.target !== containerRef.current) {
    return;
  }
  handler?.(event);
};

export function Pane({
  isSelecting,
  selectionKeyPressed,
  selectionMode = SelectionMode.Full,
  panOnDrag,
  autoPanOnSelection,
  paneDragThreshold,
  selectionOnDrag,
  onSelectionStart,
  onSelectionEnd,
  onPaneClick,
  onPaneContextMenu,
  onPaneScroll,
  onPaneMouseEnter,
  onPaneMouseMove,
  onPaneMouseLeave,
  children,
}: PaneProps) {
  const autoPanId = useRef<number>(0);
  const { optionsStore, viewportStore, connectionStore, nodesStore, edgesStore, selectionStore } =
    useReactFlowStoreApi();
  const userSelectionActive = useOptionsStore((s) => s.userSelectionActive);
  const elementsSelectable = useOptionsStore((s) => s.elementsSelectable);
  const panBy = useOptionsStore((s) => s.panBy);
  const autoPanSpeed = useOptionsStore((s) => s.autoPanSpeed);
  const dragging = useViewportStore((s) => s.paneDragging);

  const isSelectionEnabled = elementsSelectable && (isSelecting || userSelectionActive);

  const container = useRef<HTMLDivElement | null>(null);
  const containerBounds = useRef<DOMRect>();
  const selectedNodeIds = useRef<Set<string>>(new Set());
  const selectedEdgeIds = useRef<Set<string>>(new Set());
  const connectionEndedOnPane = useRef<boolean>(false);

  // Used to prevent click events when the user lets go of the selectionKey during a selection
  const selectionInProgress = useRef<boolean>(false);
  const resetSelectionTimeout = useRef<ReturnType<typeof setTimeout>>();

  // Used for auto pan when approaching the edges of the container during selection
  const position = useRef<XYPosition>({ x: 0, y: 0 });
  const autoPanStarted = useRef<boolean>(false);

  const onClick = (event: ReactMouseEvent) => {
    // We prevent click events when the user let go of the selectionKey during a selection
    // We also prevent click events when a connection is in progress
    if (
      selectionInProgress.current ||
      connectionEndedOnPane.current ||
      connectionStore.getState().connection.inProgress
    ) {
      selectionInProgress.current = false;
      connectionEndedOnPane.current = false;
      return;
    }

    const { nodesSelectionActive, onClickConnectEnd, resetSelectedElements } = optionsStore.getState();
    const { connectionClickStartHandle, connection } = connectionStore.getState();

    if (connectionClickStartHandle) {
      const connectionClone = structuredClone(connection) as Optional<ConnectionState, 'inProgress'>;
      delete connectionClone.inProgress;
      connectionClone.toPosition = connectionClone.toHandle ? connectionClone.toHandle.position : null;
      onClickConnectEnd?.(event.nativeEvent, connectionClone as FinalConnectionState);

      optionsStore.getState().updateConnectionClickStart(null);
    }

    onPaneClick?.(event);
    resetSelectedElements();
    if (nodesSelectionActive) {
      optionsStore.setState({ nodesSelectionActive: false });
    }
  };

  const onContextMenu = (event: ReactMouseEvent) => {
    if (Array.isArray(panOnDrag) && panOnDrag?.includes(2)) {
      event.preventDefault();
      return;
    }

    onPaneContextMenu?.(event);
  };

  const onWheel = onPaneScroll ? (event: ReactWheelEvent) => onPaneScroll(event) : undefined;

  const onClickCapture = (event: ReactMouseEvent) => {
    if (selectionInProgress.current) {
      event.stopPropagation();
      selectionInProgress.current = false;
    }
  };

  // We are using capture here in order to prevent other pointer events
  // to be able to create a selection above a node or an edge
  const onPointerDownCapture = (event: ReactPointerEvent): void => {
    // Mouse button arrays only restrict mouse input. Let touch panning handle this gesture
    // unless the user explicitly activated selection with the selection key.
    if (event.pointerType === 'touch' && panOnDrag !== false && !selectionKeyPressed) {
      return;
    }

    const { domNode } = optionsStore.getState();
    const { transform } = viewportStore.getState();
    containerBounds.current = domNode?.getBoundingClientRect();
    if (!containerBounds.current) return;

    const eventTargetIsContainer = event.target === container.current;
    // if a child element has the 'nokey' class, we don't want to swallow the event and don't start a selection
    const isNoKeyEvent = !eventTargetIsContainer && !!(event.target as HTMLElement).closest('.nokey');
    const isSelectionActive = (selectionOnDrag && eventTargetIsContainer) || selectionKeyPressed;

    if (isNoKeyEvent || !isSelecting || !isSelectionActive || event.button !== 0 || !event.isPrimary) {
      return;
    }

    (event.target as Partial<Element>)?.setPointerCapture?.(event.pointerId);

    clearTimeout(resetSelectionTimeout.current);
    selectionInProgress.current = false;

    const { x, y } = getEventPosition(event.nativeEvent, containerBounds.current);
    const userSelectionStartPosition = pointToRendererPoint({ x, y }, transform);

    selectionStore.setState({
      userSelectionRect: {
        width: 0,
        height: 0,
        startX: userSelectionStartPosition.x,
        startY: userSelectionStartPosition.y,
        x,
        y,
      },
    });

    if (!eventTargetIsContainer) {
      event.stopPropagation();
      event.preventDefault();
    }
  };

  // We commit the user selection rectangle to the store on auto-panning or pointer move during selection.
  function commitUserSelectionRect(mouseX: number, mouseY: number): void {
    const { userSelectionRect } = selectionStore.getState();
    if (!userSelectionRect) {
      return;
    }

    const { transform } = viewportStore.getState();
    const { nodeLookup } = nodesStore.getState();
    const { edgeLookup, connectionLookup } = edgesStore.getState();
    const { emitNodeChanges, emitEdgeChanges, defaultEdgeOptions } = optionsStore.getState();

    const userStartPosition = { x: userSelectionRect.startX, y: userSelectionRect.startY };
    const { x: screenStartX, y: screenStartY } = rendererPointToPoint(userStartPosition, transform);
    // This has to be in screen coordinates, not in flow coordinates.
    // We store the selection rectangle in userSelectionStartPosition coordinates to be able to
    // fix the start position of the selection rectangle when we are auto-panning.
    const nextUserSelectRect = {
      startX: userStartPosition.x,
      startY: userStartPosition.y,
      x: mouseX < screenStartX ? mouseX : screenStartX,
      y: mouseY < screenStartY ? mouseY : screenStartY,
      width: Math.abs(mouseX - screenStartX),
      height: Math.abs(mouseY - screenStartY),
    };

    const prevSelectedNodeIds = selectedNodeIds.current;
    const prevSelectedEdgeIds = selectedEdgeIds.current;

    selectedNodeIds.current = new Set(
      getNodesInside(nodeLookup, nextUserSelectRect, transform, selectionMode === SelectionMode.Partial, true).map(
        (node) => node.id
      )
    );

    selectedEdgeIds.current = new Set();
    const edgesSelectable = defaultEdgeOptions?.selectable ?? true;

    // We look for all edges connected to the selected nodes
    for (const nodeId of selectedNodeIds.current) {
      const connections = connectionLookup.get(nodeId);
      if (!connections) continue;
      for (const { edgeId } of connections.values()) {
        const edge = edgeLookup.get(edgeId);
        if (edge && (edge.selectable ?? edgesSelectable)) {
          selectedEdgeIds.current.add(edgeId);
        }
      }
    }

    if (!areSetsEqual(prevSelectedNodeIds, selectedNodeIds.current)) {
      const changes = getSelectionChanges(nodeLookup, selectedNodeIds.current);
      emitNodeChanges(changes);
    }

    if (!areSetsEqual(prevSelectedEdgeIds, selectedEdgeIds.current)) {
      const changes = getSelectionChanges(edgeLookup, selectedEdgeIds.current);
      emitEdgeChanges(changes);
    }

    selectionStore.setState({ userSelectionRect: nextUserSelectRect });
    optionsStore.setState((state) =>
      state.userSelectionActive && !state.nodesSelectionActive
        ? state
        : { userSelectionActive: true, nodesSelectionActive: false }
    );
  }

  const autoPan = (): void => {
    if (!autoPanOnSelection || !containerBounds.current) {
      return;
    }
    const [x, y] = calcAutoPan(position.current, containerBounds.current, autoPanSpeed);

    void panBy({ x, y }).then((panned) => {
      if (!selectionInProgress.current || !panned) {
        autoPanId.current = requestAnimationFrame(autoPan);
        return;
      }
      const { x: mx, y: my } = position.current;
      commitUserSelectionRect(mx, my);
      autoPanId.current = requestAnimationFrame(autoPan);
    });
  };

  const cleanupAutoPan = (): void => {
    cancelAnimationFrame(autoPanId.current);
    autoPanId.current = 0;
    autoPanStarted.current = false;
  };

  useEffect(() => {
    return () => cleanupAutoPan();
  }, []);

  const onPointerMove = (event: ReactPointerEvent): void => {
    const { userSelectionRect } = selectionStore.getState();
    const { transform } = viewportStore.getState();
    const { resetSelectedElements } = optionsStore.getState();

    if (!containerBounds.current || !userSelectionRect) {
      return;
    }

    const { x: mouseX, y: mouseY } = getEventPosition(event.nativeEvent, containerBounds.current);
    position.current = { x: mouseX, y: mouseY };

    const screenStart = rendererPointToPoint({ x: userSelectionRect.startX, y: userSelectionRect.startY }, transform);

    if (!selectionInProgress.current) {
      const requiredDistance = selectionKeyPressed ? 0 : paneDragThreshold;
      const distance = Math.hypot(mouseX - screenStart.x, mouseY - screenStart.y);
      if (distance <= requiredDistance) {
        return;
      }
      resetSelectedElements();
      onSelectionStart?.(event);
    }

    selectionInProgress.current = true;

    if (!autoPanStarted.current) {
      autoPan();
      autoPanStarted.current = true;
    }

    commitUserSelectionRect(mouseX, mouseY);
  };

  const onPointerUp = (event: ReactPointerEvent) => {
    if (!isSelectionEnabled) {
      if (event.target === container.current && connectionStore.getState().connection.inProgress) {
        connectionEndedOnPane.current = true;
      }
      return;
    }

    if (event.button !== 0) {
      return;
    }

    (event.target as Partial<Element>)?.releasePointerCapture?.(event.pointerId);

    /*
     * We only want to trigger click functions when in selection mode if
     * the user did not move the mouse.
     */
    if (!userSelectionActive && event.target === container.current && selectionStore.getState().userSelectionRect) {
      onClick?.(event);
    }

    optionsStore.setState({ userSelectionActive: false });
    selectionStore.setState({ userSelectionRect: null });

    if (selectionInProgress.current) {
      onSelectionEnd?.(event);

      const nodesSelectionActive = selectedNodeIds.current.size > 0;
      if (optionsStore.getState().nodesSelectionActive !== nodesSelectionActive) {
        optionsStore.setState({ nodesSelectionActive });
      }

      // A touch selection is not followed by a click, so we make sure that the next click is not prevented
      resetSelectionTimeout.current = setTimeout(() => {
        selectionInProgress.current = false;
      }, 0);
    }

    cleanupAutoPan();
  };

  const onPointerCancel = (event: ReactPointerEvent) => {
    (event.target as Partial<Element>)?.releasePointerCapture?.(event.pointerId);
    cleanupAutoPan();
  };

  const draggable = panOnDrag === true || (Array.isArray(panOnDrag) && panOnDrag.includes(0));

  return (
    <div
      className={cc(['react-flow__pane', { draggable, dragging, selection: isSelecting }])}
      onClick={isSelectionEnabled ? undefined : (event) => invokeHandler(event, onClick, container)}
      onContextMenu={(event) => invokeHandler(event, onContextMenu, container)}
      onWheel={(event) => invokeHandler(event, onWheel, container)}
      onPointerEnter={isSelectionEnabled ? undefined : onPaneMouseEnter}
      onPointerMove={isSelectionEnabled ? onPointerMove : onPaneMouseMove}
      onPointerUp={onPointerUp}
      onPointerCancel={isSelectionEnabled ? onPointerCancel : undefined}
      onPointerDownCapture={isSelectionEnabled ? onPointerDownCapture : undefined}
      onClickCapture={onClickCapture}
      onPointerLeave={onPaneMouseLeave}
      ref={container}
      style={containerStyle}
    >
      {children}
      <UserSelection />
    </div>
  );
}
