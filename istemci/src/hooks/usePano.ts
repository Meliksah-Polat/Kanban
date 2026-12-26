import { useContext } from "react";
import { PanoContext } from "../context/PanoContext";

export function usePano() {
  const value = useContext(PanoContext);
  if (!value) throw new Error("usePano, PanoProvider içinde kullanılmalıdır.");
  return value;
}
