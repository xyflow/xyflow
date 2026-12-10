import type { Component } from 'vue';
import type { Background, Controls, Edge, MiniMap, Node, Panel, VueFlowEmits, VueFlowProps } from '@xyflow/vue';

type BackgroundProps = InstanceType<typeof Background>['$props'];
type ControlsProps = InstanceType<typeof Controls>['$props'];
type MiniMapProps = InstanceType<typeof MiniMap>['$props'];
type PanelProps = InstanceType<typeof Panel>['$props'];
// event listeners passed to <VueFlow> via v-bind, e.g. `onPaneClick`
type FlowListeners = {
  [K in keyof VueFlowEmits as `on${Capitalize<K & string>}`]?: (...args: VueFlowEmits[K]) => void;
};

declare global {
  interface FlowConfig {
    flowProps?: Omit<VueFlowProps, 'nodes' | 'edges'> & FlowListeners & { nodes: Node[]; edges: Edge[] };
    panelProps?: PanelProps;
    /** rendered inside the `<Panel>` (Vue panels take their content from a slot, not a prop) */
    panelComponent?: Component;
    backgroundProps?: BackgroundProps;
    controlsProps?: ControlsProps;
    minimapProps?: MiniMapProps;
    /** global CSS that is added to the page, e.g. to make the page itself scrollable */
    css?: string;
  }
}

export {};
