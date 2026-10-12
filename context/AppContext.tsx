"use client";

import { createContext } from "react";

export type AppContextType = {
  messageApi: any;
};

export const AppContext = createContext<AppContextType | undefined>(undefined);
