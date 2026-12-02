import { useEffect, useState } from 'react';
import type { Server, ServerId } from '../../shared/model';

const ORDER_CHANGED = 'oreol:server-order-changed';

export function savedServerOrder(key: string): ServerId[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is ServerId => typeof id === 'string') : [];
  } catch { return []; }
}

export function saveServerOrder(key: string, order: ServerId[]) {
  try { localStorage.setItem(key, JSON.stringify(order)); } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(ORDER_CHANGED, { detail: { key, order } }));
}

export function sortServers(servers: Server[], order: ServerId[]) {
  const ranks = new Map(order.map((id, rank) => [id, rank]));
  return [...servers].sort((a, b) => (ranks.get(a.id) ?? order.length) - (ranks.get(b.id) ?? order.length));
}

export function useServerOrder(key: string) {
  const [order, setOrder] = useState(() => savedServerOrder(key));
  useEffect(() => {
    setOrder(savedServerOrder(key));
    const update = (event: Event) => {
      const { detail } = event as CustomEvent<{ key: string; order: ServerId[] }>;
      if (detail.key === key) setOrder(detail.order);
    };
    window.addEventListener(ORDER_CHANGED, update);
    return () => window.removeEventListener(ORDER_CHANGED, update);
  }, [key]);
  return order;
}
