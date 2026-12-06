import React, { createContext, useContext } from 'react';

interface ToolWorkspaceContextValue {
  resetTool: () => void;
  openSearch: () => void;
}

const ToolWorkspaceContext = createContext<ToolWorkspaceContextValue>({
  resetTool: () => {},
  openSearch: () => {},
});

export const ToolWorkspaceProvider: React.FC<{
  onReset: () => void;
  onOpenSearch: () => void;
  children: React.ReactNode;
}> = ({ onReset, onOpenSearch, children }) => (
  <ToolWorkspaceContext.Provider value={{ resetTool: onReset, openSearch: onOpenSearch }}>
    {children}
  </ToolWorkspaceContext.Provider>
);

export const useToolWorkspace = () => useContext(ToolWorkspaceContext);
