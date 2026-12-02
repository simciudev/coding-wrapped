import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { useVideoConfig } from "remotion";

const StageContext = createContext<{ width: number; height: number } | null>(null);

export const StageProvider = ({ width, height, children }: { width: number; height: number; children: ReactNode }) => (
  <StageContext.Provider value={{ width, height }}>{children}</StageContext.Provider>
);

export const useStage = () => {
  const config = useVideoConfig();
  return useContext(StageContext) ?? { width: config.width, height: config.height };
};
