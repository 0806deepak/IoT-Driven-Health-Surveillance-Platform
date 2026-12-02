export type QueuedActionType = 'SUBMIT_FEEDBACK' | 'ACK_ALERT' | 'ROBOT_COMMAND';

export interface QueuedOfflineAction {
  id: string;
  type: QueuedActionType;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
}

export function enqueueOfflineAction(
  queue: QueuedOfflineAction[],
  type: QueuedActionType,
  payload: Record<string, unknown>
): QueuedOfflineAction[] {
  const entry: QueuedOfflineAction = {
    id: `q-${Date.now()}-${queue.length + 1}`,
    type,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  return [...queue, entry];
}

export async function flushOfflineQueue(
  queue: QueuedOfflineAction[],
  executor: (action: QueuedOfflineAction) => Promise<boolean>
): Promise<{
  flushedIds: string[];
  remaining: QueuedOfflineAction[];
}> {
  const flushedIds: string[] = [];
  const remaining: QueuedOfflineAction[] = [];

  for (const item of queue) {
    try {
      const ok = await executor(item);
      if (ok) {
        flushedIds.push(item.id);
      } else {
        remaining.push({ ...item, attempts: item.attempts + 1 });
      }
    } catch {
      remaining.push({ ...item, attempts: item.attempts + 1 });
    }
  }

  return { flushedIds, remaining };
}
