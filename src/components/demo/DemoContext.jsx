import { createContext, useContext } from 'react';

const DemoContext = createContext(false);

export function DemoProvider({ children }) {
  return <DemoContext.Provider value={true}>{children}</DemoContext.Provider>;
}

export function useDemoMode() {
  return useContext(DemoContext);
}
