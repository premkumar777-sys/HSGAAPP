import { useEffect, useState } from 'react';

import { campRollQueue, type QueuedRoll } from '@/services/campRollQueue';

/** This user's camp rolls saved on the phone, kept up to date as they are sent. */
export function useCampRolls(userId: string | undefined): QueuedRoll[] {
  const [items, setItems] = useState<QueuedRoll[]>([]);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const refresh = () => {
      void campRollQueue.list(userId).then((list) => {
        if (active) setItems(list);
      });
    };
    refresh();
    const unsubscribe = campRollQueue.subscribe(refresh);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId]);
  return items;
}
