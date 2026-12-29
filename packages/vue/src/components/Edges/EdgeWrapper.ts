import type { Connection, EdgePosition, FinalConnectionState, HandleType, Position } from '@xyflow/system';
import type { Component } from 'vue';
import type { Edge, EdgeProps, InternalNode, MouseTouchEvent } from '../../types';
import { getEdgeFocusCenter, getEdgePosition, getMarkerId, isPointInViewport } from '@xyflow/system';
import { computed, defineComponent, getCurrentInstance, h, inject, provide, shallowRef, toRaw, toRef } from 'vue';
import { useHandle, useVueFlow, useVueFlowStore } from '../../composables';
import { EdgeId, EdgeRef, Slots } from '../../context';
import { ARIA_EDGE_DESC_KEY, captureElement, createChangedPropsRenderer, devWarn, elementSelectionKeys, ErrorCode, getEdgeZIndex, resolveTypeComponent, VueFlowError } from '../../utils';
import { defaultEdgeTypes } from '../../utils/defaultNodesEdges';
import EdgeAnchor from './EdgeAnchor';

interface Props {
  id: string;
}

type AnchorHandler = (event: MouseEvent) => void;

function reconnectAnchor(
  type: HandleType,
  position: Position,
  centerX: number,
  centerY: number,
  radius: number,
  onMousedown: AnchorHandler,
  onMouseenter: AnchorHandler,
  onMouseout: AnchorHandler,
) {
  return h(
    'g',
    { onMousedown, onMouseenter, onMouseout },
    h(EdgeAnchor, { position, centerX, centerY, radius, type, 'data-type': type }),
  );
}

const EdgeWrapper = defineComponent({
  name: 'Edge',
  compatConfig: { MODE: 3 },
  props: ['id'],
  setup(props: Props) {
    const { id: vueFlowId, addSelectedEdges, emits, removeSelectedEdges, getEdge, getInternalNode, setCenter } = useVueFlow();

    const store = useVueFlowStore();

    const isValidConnection = toRef(store, 'isValidConnection');

    const storedEdge = computed(() => getEdge(props.id) as Edge);

    const edge = computed(() => {
      const defaults = store.defaultEdgeOptions;
      return defaults ? ({ ...defaults, ...storedEdge.value }) : storedEdge.value;
    });

    const zIndex = computed(() => getEdgeZIndex(edge.value, getInternalNode, store.elevateEdgesOnSelect, store.zIndexMode));

    const slots = inject(Slots);

    const instance = getCurrentInstance();

    const mouseOver = shallowRef(false);

    const updating = shallowRef(false);

    const nodeId = shallowRef('');

    const handleId = shallowRef<string | null>(null);

    const reconnectHandleType = shallowRef<HandleType>('source');

    const edgeEl = shallowRef<SVGElement | null>(null);

    const isSelectable = computed(() =>
      typeof edge.value.selectable === 'undefined' ? store.elementsSelectable : edge.value.selectable,
    );

    const isReconnectable = computed(() =>
      typeof edge.value.reconnectable === 'undefined' ? store.edgesReconnectable : edge.value.reconnectable,
    );

    const isFocusable = computed(() => (typeof edge.value.focusable === 'undefined' ? store.edgesFocusable : edge.value.focusable));

    // `computed`, not `toRef`: a toRef getter re-runs on every read
    const hasReconnectListener = computed(
      () =>
        store.hooks.reconnect.hasListeners()
        || store.hooks.reconnectStart.hasListeners()
        || store.hooks.reconnectEnd.hasListeners(),
    );

    provide(EdgeId, props.id);
    provide(EdgeRef, edgeEl);

    const hasEdgeClickListener = computed(() => store.hooks.edgeClick.hasListeners());

    const edgeClass = computed(() => edge.value.class);
    const edgeStyle = computed(() => edge.value.style);

    const edgeCmp = computed(() => {
      const name = edge.value.type || 'default';

      // see NodeWrapper
      const registered = store.edgeTypes?.[name] ?? defaultEdgeTypes[name as keyof typeof defaultEdgeTypes] ?? name;

      const cmp = resolveTypeComponent(slots?.[`edge-${name}`], registered, name, instance);

      if (cmp) {
        return cmp;
      }

      emits.error(new VueFlowError(ErrorCode.EDGE_TYPE_MISSING, name));

      return undefined;
    });

    const { handlePointerDown } = useHandle({
      nodeId,
      handleId,
      type: reconnectHandleType,
      isValidConnection,
      reconnectHandleType,
      onReconnectStart: (event) => {
        updating.value = true;
        emits.reconnectStart({ event, edge: storedEdge.value, handleType: reconnectHandleType.value });
      },
      onReconnect,
      onReconnectEnd,
    });

    let latestEdgePosition: EdgePosition | null = null;

    const renderEdge = createChangedPropsRenderer();

    return () => {
      if (!storedEdge.value) {
        return null;
      }

      // read the computed once: every `.value` pays a dirty check
      const currentEdge = edge.value;

      const sourceNode = getInternalNode(currentEdge.source);
      const targetNode = getInternalNode(currentEdge.target);
      const pathOptions = 'pathOptions' in currentEdge ? currentEdge.pathOptions : {};

      if (!sourceNode && !targetNode) {
        emits.error(new VueFlowError(ErrorCode.EDGE_SOURCE_TARGET_MISSING, currentEdge.id, currentEdge.source, currentEdge.target));

        return null;
      }

      if (!sourceNode) {
        emits.error(new VueFlowError(ErrorCode.EDGE_SOURCE_MISSING, currentEdge.id, currentEdge.source));

        return null;
      }

      if (!targetNode) {
        emits.error(new VueFlowError(ErrorCode.EDGE_TARGET_MISSING, currentEdge.id, currentEdge.target));

        return null;
      }

      if (!currentEdge || currentEdge.hidden || sourceNode.hidden || targetNode.hidden) {
        return null;
      }

      const edgePosition = getEdgePosition({
        id: props.id,
        sourceNode,
        targetNode,
        sourceHandle: currentEdge.sourceHandle || null,
        targetHandle: currentEdge.targetHandle || null,
        connectionMode: store.connectionMode,
        onError: devWarn,
      });

      if (!edgePosition) {
        return null;
      }

      latestEdgePosition = edgePosition;
      const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition } = edgePosition;

      const edgeComponentProps = {
        id: props.id,
        source: currentEdge.source,
        target: currentEdge.target,
        type: currentEdge.type,
        reconnectable: isReconnectable.value,
        selectable: isSelectable.value,
        deletable: currentEdge.deletable,
        selected: currentEdge.selected,
        animated: currentEdge.animated,
        label: currentEdge.label,
        labelStyle: currentEdge.labelStyle,
        labelShowBg: currentEdge.labelShowBg,
        labelBgStyle: currentEdge.labelBgStyle,
        labelBgPadding: currentEdge.labelBgPadding,
        labelBgBorderRadius: currentEdge.labelBgBorderRadius,
        data: currentEdge.data,
        style: edgeStyle.value,
        markerStart: currentEdge.markerStart ? `url('#${getMarkerId(currentEdge.markerStart, vueFlowId)}')` : undefined,
        markerEnd: currentEdge.markerEnd ? `url('#${getMarkerId(currentEdge.markerEnd, vueFlowId)}')` : undefined,
        sourcePosition,
        targetPosition,
        sourceX,
        sourceY,
        targetX,
        targetY,
        sourceHandleId: currentEdge.sourceHandle,
        targetHandleId: currentEdge.targetHandle,
        interactionWidth: currentEdge.interactionWidth,
      } satisfies EdgeProps;

      let edgeComponent = null;

      if (updating.value) {
        renderEdge.reset();
      }
      else {
        edgeComponent = renderEdge(edgeCmp.value ?? (defaultEdgeTypes.default as Component), { ...edgeComponentProps, ...pathOptions });
      }

      const reconnectable = hasReconnectListener.value && isReconnectable.value;

      const sourceAnchor = reconnectable === true || reconnectable === 'source'
        ? reconnectAnchor('source', sourcePosition, sourceX, sourceY, store.reconnectRadius, onReconnectSourceMouseDown, onReconnectMouseEnter, onReconnectMouseOut)
        : null;

      const targetAnchor = reconnectable === true || reconnectable === 'target'
        ? reconnectAnchor('target', targetPosition, targetX, targetY, store.reconnectRadius, onReconnectTargetMouseDown, onReconnectMouseEnter, onReconnectMouseOut)
        : null;

      return h(
        'svg',
        { style: { zIndex: zIndex.value } },
        h(
          'g',
          {
            ...captureElement(edgeEl),
            'key': props.id,
            'data-id': props.id,
            'class': [
              'vue-flow__edge',
              `vue-flow__edge-${edgeCmp.value ? currentEdge.type || 'default' : 'default'}`,
              store.noPanClassName,
              edgeClass.value,
              {
                updating: mouseOver.value,
                selected: currentEdge.selected,
                animated: currentEdge.animated,
                inactive: !isSelectable.value && !hasEdgeClickListener.value,
                selectable: isSelectable.value,
              },
            ],
            'tabIndex': isFocusable.value ? 0 : undefined,
            'aria-label':
              currentEdge.ariaLabel === null
                ? undefined
                : currentEdge.ariaLabel ?? `Edge from ${currentEdge.source} to ${currentEdge.target}`,
            'aria-describedby': isFocusable.value ? `${ARIA_EDGE_DESC_KEY}-${vueFlowId}` : undefined,
            'aria-roledescription': 'edge',
            'role': isFocusable.value ? 'group' : 'img',
            ...currentEdge.domAttributes,
            'onClick': onEdgeClick,
            'onContextmenu': onEdgeContextMenu,
            'onDblclick': onDoubleClick,
            'onMouseenter': onEdgeMouseEnter,
            'onMousemove': onEdgeMouseMove,
            'onMouseleave': onEdgeMouseLeave,
            'onKeyDown': isFocusable.value ? onKeyDown : undefined,
            'onFocus': isFocusable.value ? onFocus : undefined,
          },
          [edgeComponent, sourceAnchor, targetAnchor],
        ),
      );
    };

    function onReconnectMouseEnter() {
      mouseOver.value = true;
    }

    function onReconnectMouseOut() {
      mouseOver.value = false;
    }

    function onReconnect(event: MouseTouchEvent, connection: Connection) {
      emits.reconnect({ event, edge: storedEdge.value, connection });
    }

    function onReconnectEnd(event: MouseTouchEvent, connectionState: FinalConnectionState<InternalNode>) {
      emits.reconnectEnd({ event, edge: storedEdge.value, handleType: reconnectHandleType.value, connectionState });
      updating.value = false;
    }

    function handleReconnect(event: MouseEvent, isSourceHandle: boolean) {
      if (event.button !== 0) {
        return;
      }

      nodeId.value = isSourceHandle ? edge.value.target : edge.value.source;
      handleId.value = (isSourceHandle ? edge.value.targetHandle : edge.value.sourceHandle) ?? null;

      reconnectHandleType.value = isSourceHandle ? 'target' : 'source';

      handlePointerDown(event);
    }

    function onEdgeClick(event: MouseEvent) {
      const data = { event, edge: storedEdge.value };

      if (isSelectable.value) {
        store.nodesSelectionActive = false;

        if (edge.value.selected && store.multiSelectionActive) {
          removeSelectedEdges([storedEdge.value]);

          edgeEl.value?.blur();
        }
        else {
          addSelectedEdges([storedEdge.value]);
        }
      }

      emits.edgeClick(data);
    }

    function onEdgeContextMenu(event: MouseEvent) {
      emits.edgeContextMenu({ event, edge: storedEdge.value });
    }

    function onDoubleClick(event: MouseEvent) {
      emits.edgeDoubleClick({ event, edge: storedEdge.value });
    }

    function onEdgeMouseEnter(event: MouseEvent) {
      emits.edgeMouseEnter({ event, edge: storedEdge.value });
    }

    function onEdgeMouseMove(event: MouseEvent) {
      emits.edgeMouseMove({ event, edge: storedEdge.value });
    }

    function onEdgeMouseLeave(event: MouseEvent) {
      emits.edgeMouseLeave({ event, edge: storedEdge.value });
    }

    function onReconnectSourceMouseDown(event: MouseEvent) {
      handleReconnect(event, true);
    }

    function onReconnectTargetMouseDown(event: MouseEvent) {
      handleReconnect(event, false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (!store.disableKeyboardA11y && elementSelectionKeys.includes(event.key) && isSelectable.value) {
        const unselect = event.key === 'Escape';

        if (unselect) {
          edgeEl.value?.blur();

          removeSelectedEdges([storedEdge.value]);
        }
        else {
          addSelectedEdges([storedEdge.value]);
        }
      }
    }

    function onFocus() {
      const currentEdge = edge.value;
      if (
        !currentEdge
        || !latestEdgePosition
        || store.disableKeyboardA11y
        || !store.autoPanOnEdgeFocus
        || !edgeEl.value?.matches(':focus-visible')
      ) {
        return;
      }

      const center = getEdgeFocusCenter({
        edge: currentEdge,
        ...latestEdgePosition,
        autoPanOnEdgeFocus: store.autoPanOnEdgeFocus,
      });

      if (!center) {
        return;
      }

      if (
        !isPointInViewport(center, {
          width: store.dimensions.width,
          height: store.dimensions.height,
          transform: toRaw(store.transform),
        })
      ) {
        setCenter(center.x, center.y, { zoom: store.transform[2] });
      }
    }
  },
});

export default EdgeWrapper;
