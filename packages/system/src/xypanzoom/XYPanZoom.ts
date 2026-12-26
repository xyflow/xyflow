import { type ZoomTransform, zoom, zoomTransform } from 'd3-zoom';
import { select } from 'd3-selection';
import { interpolateZoom, interpolate } from 'd3-interpolate';

import {
  type CoordinateExtent,
  type Viewport,
  type PanZoomTransformOptions,
  type SetViewportOptions,
  type PanZoomUpdateOptions,
  type PanZoomParams,
  type PanZoomInstance,
} from '../types';
import { clamp, isNumeric } from '../utils';
import { getD3Transition, viewportToTransform, wheelDelta } from './utils';
import {
  createPanOnScrollHandler,
  createPanZoomEndHandler,
  createPanZoomHandler,
  createPanZoomStartHandler,
  createZoomOnScrollHandler,
} from './eventhandler';
import { createFilter } from './filter';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { transition } from 'd3-transition';

export type ZoomPanValues = {
  isZoomingOrPanning: boolean;
  prevViewport: Viewport;
  mouseButton: number;
  timerId: ReturnType<typeof setTimeout> | undefined;
  panScrollTimeout: ReturnType<typeof setTimeout> | undefined;
  isPanScrolling: boolean;
  // only set for mouse and touch drags; the drag starts once the pointer moved further than paneDragThreshold
  pointerDrag: {
    isTouch: boolean;
    // identifier of the first touch, used to measure the distance of touch drags
    touchId: number | null;
    startX: number;
    startY: number;
    startTransform: ZoomTransform;
    thresholdCrossed: boolean;
    // d3-zoom reuses the last move event as sourceEvent for programmatic changes during the gesture
    lastMove: Event | null;
    // onPanZoomStart was called (can happen before the threshold is crossed, e.g. by a wheel zoom)
    moveStarted: boolean;
    dragging: boolean;
  } | null;
};

export function XYPanZoom({
  domNode,
  minZoom,
  maxZoom,
  translateExtent,
  viewport,
  onPanZoom,
  onPanZoomStart,
  onPanZoomEnd,
  onDraggingChange,
}: PanZoomParams): PanZoomInstance {
  const zoomPanValues: ZoomPanValues = {
    isZoomingOrPanning: false,
    prevViewport: { x: 0, y: 0, zoom: 0 },
    mouseButton: 0,
    timerId: undefined,
    panScrollTimeout: undefined,
    isPanScrolling: false,
    pointerDrag: null,
  };
  const bbox = domNode.getBoundingClientRect();

  /*
   * Cache the pane extent and refresh it from a ResizeObserver. Otherwise d3-zoom falls back to its
   * defaultExtent, which reads clientWidth/clientHeight and forces a synchronous layout while panning
   * and pinching. The observer stays connected while zooming is paused during a user selection, so the
   * cache stays fresh, and is disconnected in destroy().
   */
  let cachedExtent: CoordinateExtent = [
    [0, 0],
    [bbox.width, bbox.height],
  ];
  const extentResizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver((entries) => {
          const entry = entries[0];
          // test mocks may call back without contentRect
          if (entry?.contentRect) {
            cachedExtent = [
              [0, 0],
              [entry.contentRect.width, entry.contentRect.height],
            ];
          }
        })
      : null;
  extentResizeObserver?.observe(domNode);

  const d3ZoomInstance = zoom()
    .extent(() => cachedExtent)
    .scaleExtent([minZoom, maxZoom])
    .translateExtent(translateExtent);
  const d3Selection = select(domNode).call(d3ZoomInstance);

  void setViewportConstrained(
    {
      x: viewport.x,
      y: viewport.y,
      zoom: clamp(viewport.zoom, minZoom, maxZoom),
    },
    [
      [0, 0],
      [bbox.width, bbox.height],
    ],
    translateExtent
  );

  const d3ZoomHandler = d3Selection.on('wheel.zoom')!;
  const d3DblClickZoomHandler = d3Selection.on('dblclick.zoom')!;
  d3ZoomInstance.wheelDelta(wheelDelta);

  async function setTransform(transform: ZoomTransform, options?: PanZoomTransformOptions) {
    if (d3Selection) {
      return new Promise<boolean>((resolve) => {
        d3ZoomInstance
          ?.interpolate(options?.interpolate === 'linear' ? interpolate : interpolateZoom)
          .transform(getD3Transition(d3Selection, options?.duration, options?.ease, resolve), transform);
      });
    }

    return false;
  }

  // public functions
  function update({
    noWheelClassName,
    noPanClassName,
    onPaneContextMenu,
    userSelectionActive,
    panOnScroll,
    panOnDrag,
    panOnScrollMode,
    panOnScrollSpeed,
    preventScrolling,
    zoomOnPinch,
    zoomOnScroll,
    zoomOnDoubleClick,
    panActivationKeyPressed = false,
    zoomActivationKeyPressed,
    lib,
    onTransformChange,
    connectionInProgress,
    paneDragThreshold,
  }: PanZoomUpdateOptions) {
    if (userSelectionActive && !zoomPanValues.isZoomingOrPanning) {
      // pause zooming during a user selection
      d3ZoomInstance.on('zoom', null);
    }

    const isPanOnScroll = panOnScroll && !zoomActivationKeyPressed && !userSelectionActive;

    const dragThreshold = isNumeric(paneDragThreshold) && paneDragThreshold > 0 ? paneDragThreshold : 0;
    d3ZoomInstance.clickDistance(dragThreshold);

    const wheelHandler = isPanOnScroll
      ? createPanOnScrollHandler({
          zoomPanValues,
          noWheelClassName,
          d3Selection,
          d3Zoom: d3ZoomInstance,
          panOnScrollMode,
          panOnScrollSpeed,
          zoomOnPinch,
          onPanZoomStart,
          onPanZoom,
          onPanZoomEnd,
        })
      : createZoomOnScrollHandler({
          noWheelClassName,
          preventScrolling,
          d3ZoomHandler,
        });

    // a non-passive wheel listener on the pane keeps WebKit from scrolling the page,
    // so we only bind it when a wheel gesture is handled.
    const handleWheel = panOnScroll || zoomOnScroll || zoomOnPinch || preventScrolling;

    if (handleWheel) {
      d3Selection.on('wheel.zoom', wheelHandler, { passive: false });
    } else {
      d3Selection.on('wheel.zoom', null);
    }

    // pan zoom start
    const startHandler = createPanZoomStartHandler({
      zoomPanValues,
      paneDragThreshold: dragThreshold,
      onDraggingChange,
      onPanZoomStart,
    });
    d3ZoomInstance.on('start', startHandler);

    // pan zoom
    const panZoomHandler = createPanZoomHandler({
      zoomPanValues,
      d3Selection,
      paneDragThreshold: dragThreshold,
      onPanZoomStart,
      onPanZoom,
      onDraggingChange,
      onTransformChange,
    });
    d3ZoomInstance.on('zoom', panZoomHandler);

    // pan zoom end
    const panZoomEndHandler = createPanZoomEndHandler({
      zoomPanValues,
      panOnDrag,
      panOnScroll,
      onPaneContextMenu,
      onPanZoomEnd,
      onDraggingChange,
    });
    d3ZoomInstance.on('end', panZoomEndHandler);

    const filter = createFilter({
      panActivationKeyPressed,
      zoomActivationKeyPressed,
      panOnDrag,
      zoomOnScroll,
      panOnScroll,
      zoomOnDoubleClick,
      zoomOnPinch,
      userSelectionActive,
      noPanClassName,
      noWheelClassName,
      lib,
      connectionInProgress,
    });
    d3ZoomInstance.filter(filter);

    /*
     * We cannot add zoomOnDoubleClick to the filter above because
     * double tapping on touch screens circumvents the filter and
     * dblclick.zoom is fired on the selection directly
     */
    if (zoomOnDoubleClick) {
      d3Selection.on('dblclick.zoom', d3DblClickZoomHandler);
    } else {
      d3Selection.on('dblclick.zoom', null);
    }
  }

  function destroy() {
    d3ZoomInstance.on('zoom', null);
    extentResizeObserver?.disconnect();
  }

  async function setViewportConstrained(
    viewport: Viewport,
    extent: CoordinateExtent,
    translateExtent: CoordinateExtent
  ): Promise<ZoomTransform | undefined> {
    const nextTransform = viewportToTransform(viewport);
    const contrainedTransform = d3ZoomInstance?.constrain()(nextTransform, extent, translateExtent);

    if (contrainedTransform) {
      await setTransform(contrainedTransform);
    }

    return contrainedTransform;
  }

  async function setViewport(viewport: Viewport, options?: SetViewportOptions) {
    let nextTransform = viewportToTransform(viewport);

    // d3-zoom doesn't apply the translateExtent to transforms that are set directly. Without this,
    // the viewport would jump back into the extent on the next user interaction.
    if (options?.extent) {
      nextTransform = d3ZoomInstance.constrain()(nextTransform, options.extent, d3ZoomInstance.translateExtent());
    }

    return setTransform(nextTransform, options);
  }

  function syncViewport(viewport: Viewport) {
    if (d3Selection) {
      const nextTransform = viewportToTransform(viewport);
      const currentTransform = d3Selection.property('__zoom') as ZoomTransform;

      if (
        currentTransform.k !== viewport.zoom ||
        currentTransform.x !== viewport.x ||
        currentTransform.y !== viewport.y
      ) {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        d3ZoomInstance?.transform(d3Selection, nextTransform, null, { sync: true });
      }
    }
  }

  function getViewport(): Viewport {
    const transform = d3Selection ? zoomTransform(d3Selection.node() as Element) : { x: 0, y: 0, k: 1 };
    return { x: transform.x, y: transform.y, zoom: transform.k };
  }

  async function scaleTo(zoom: number, options?: PanZoomTransformOptions) {
    if (d3Selection) {
      return new Promise<boolean>((resolve) => {
        d3ZoomInstance
          ?.interpolate(options?.interpolate === 'linear' ? interpolate : interpolateZoom)
          .scaleTo(getD3Transition(d3Selection, options?.duration, options?.ease, resolve), zoom);
      });
    }

    return false;
  }

  async function scaleBy(factor: number, options?: PanZoomTransformOptions) {
    if (d3Selection) {
      return new Promise<boolean>((resolve) => {
        d3ZoomInstance
          ?.interpolate(options?.interpolate === 'linear' ? interpolate : interpolateZoom)
          .scaleBy(getD3Transition(d3Selection, options?.duration, options?.ease, resolve), factor);
      });
    }

    return false;
  }

  function setScaleExtent(scaleExtent: [number, number]) {
    d3ZoomInstance?.scaleExtent(scaleExtent);
  }

  function setTranslateExtent(translateExtent: CoordinateExtent) {
    d3ZoomInstance?.translateExtent(translateExtent);
  }

  return {
    update,
    destroy,
    setViewport,
    setViewportConstrained,
    getViewport,
    scaleTo,
    scaleBy,
    setScaleExtent,
    setTranslateExtent,
    syncViewport,
  };
}
