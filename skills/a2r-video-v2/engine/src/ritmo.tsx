// Ritmo del vídeo según su tipo: dinámico en comercial (más movimiento) y calmado en tutorial.
import React, { createContext, useContext } from "react";

export type Ritmo = { dinamico: boolean };

const Contexto = createContext<Ritmo>({ dinamico: false });

export const RitmoProvider: React.FC<{ dinamico: boolean; children: React.ReactNode }> = ({ dinamico, children }) => (
  <Contexto.Provider value={{ dinamico }}>{children}</Contexto.Provider>
);

export const useRitmo = () => useContext(Contexto);
