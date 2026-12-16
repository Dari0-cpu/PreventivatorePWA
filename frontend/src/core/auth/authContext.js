import { createContext, useContext } from 'react';

export const AuthContext = createContext({ session: null, signOut: async () => {} });

export function useAuth() {
  return useContext(AuthContext);
}
