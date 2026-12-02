import { createContext, useContext } from "react";

// Lets a draggable sticker ask its depth wrapper to move in front of the others.
export const LiftContext = createContext<() => void>(() => {});

export const useBringToFront = () => useContext(LiftContext);