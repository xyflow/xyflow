import type { OnMove, Viewport } from '@xyflow/svelte';

// Svelte Flow has no useOnViewportChange hook, so the flow props onmovestart, onmove and onmoveend
// write into this state and the HooksNode renders it
export const viewportEvents = $state({ events: [] as string[], changes: 0 });

const round = (value: number) => Math.round(value * 100) / 100;
export const formatViewport = ({ x, y, zoom }: Viewport) => [x, y, zoom].map(round).join(',');

export const onmovestart: OnMove = (_, viewport) => {
	viewportEvents.events = [...viewportEvents.events, `start:${formatViewport(viewport)}`];
};
export const onmove: OnMove = () => {
	viewportEvents.changes++;
};
export const onmoveend: OnMove = (_, viewport) => {
	viewportEvents.events = [...viewportEvents.events, `end:${formatViewport(viewport)}`];
};
