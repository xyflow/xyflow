import type { ComponentType } from 'react';
import { useLocation } from 'react-router-dom';

// React-only test pages for behavior that the shared FlowConfig of the generic tests can't express
// (custom ReactFlow wiring, remounts, multiple providers). Reachable under /tests/react/{file-name}
const pages = import.meta.glob<ComponentType>('./pages/*.tsx', { eager: true, import: 'default' });

export default () => {
  const location = useLocation();
  const Page = pages[`./pages${location.pathname.replace('/tests/react', '')}.tsx`];

  if (!Page) {
    return `404: This route doesn't exists.`;
  }

  return (
    <div style={{ height: '100%' }}>
      <Page />
    </div>
  );
};
