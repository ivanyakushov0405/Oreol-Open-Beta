import { createContext, useContext, type ReactNode } from 'react';
import { useUser } from '../../shared/api';
import { nameColor } from '../../shared/model';

export const ServerNicknamesContext = createContext<ReadonlyMap<string, string>>(new Map());

export function useDisplayName(name: string) {
  const profile = useUser(name);
  const nicknames = useContext(ServerNicknamesContext);
  return nicknames.get(name) || profile?.displayName || name;
}

export function Nick({ name, children }: { name: string; children?: ReactNode }) {
  const display = useDisplayName(name);
  return (
    <b style={{ color: nameColor(name) }}>
      {display}
      {children}
    </b>
  );
}

export function DisplayName({ name }: { name: string }) {
  return <>{useDisplayName(name)}</>;
}
