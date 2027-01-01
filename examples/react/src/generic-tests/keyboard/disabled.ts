import general from './general';

export default {
  flowProps: {
    ...general.flowProps,
    disableKeyboardA11y: true,
  },
} satisfies FlowConfig;
