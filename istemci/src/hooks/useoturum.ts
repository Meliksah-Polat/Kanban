import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext.tsx';

export function useOturum() {
  const baglam = useContext(AuthContext);
  if (!baglam) {
    throw new Error('useOturum() yalnızca AuthProvider içinde kullanılabilir.');
  }
  return baglam;
}