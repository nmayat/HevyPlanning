import { readFile, writeFile, mkdir } from 'fs/promises';
import { dirname, resolve } from 'path';
import { KnowledgeBase, Goal, Equipment, AuditEntry } from './types';

const STORE_PATH = resolve(process.cwd(), 'data', 'local_store.json');

async function ensureStoreFile() {
  const dir = dirname(STORE_PATH);
  await mkdir(dir, { recursive: true });
}

export async function loadStore(): Promise<KnowledgeBase | null> {
  await ensureStoreFile();
  try {
    const raw = await readFile(STORE_PATH, 'utf-8');
    return raw ? (JSON.parse(raw) as KnowledgeBase) : null;
  } catch (error) {
    return null;
  }
}

export async function saveStore(store: KnowledgeBase): Promise<void> {
  await ensureStoreFile();
  const serialized = JSON.stringify(store, null, 2);
  await writeFile(STORE_PATH, serialized, 'utf-8');
}

export async function upsertGoal(goal: Goal): Promise<KnowledgeBase> {
  const current = (await loadStore()) ?? {
    profile: {
      id: 'user',
      name: 'User',
      experience: 'beginner',
    },
    goal,
    equipment: { items: [] },
    auditLog: [],
  };
  const updated: KnowledgeBase = {
    ...current,
    goal,
    auditLog: appendAuditEntry(current.auditLog, {
      actor: 'user',
      message: `Updated goal: ${goal.statement}`,
    }),
  };
  await saveStore(updated);
  return updated;
}

export async function upsertEquipment(equipment: Equipment): Promise<KnowledgeBase> {
  const current = (await loadStore()) ?? {
    profile: {
      id: 'user',
      name: 'User',
      experience: 'beginner',
    },
    goal: {
      id: 'goal',
      statement: 'unspecified',
      updatedAt: new Date().toISOString(),
    },
    equipment,
    auditLog: [],
  };
  const updated: KnowledgeBase = {
    ...current,
    equipment,
    auditLog: appendAuditEntry(current.auditLog, {
      actor: 'user',
      message: `Updated equipment: ${equipment.items.join(', ')}`,
    }),
  };
  await saveStore(updated);
  return updated;
}

export function appendAuditEntry(entries: AuditEntry[], entry: Omit<AuditEntry, 'timestamp'>): AuditEntry[] {
  const auditEntry: AuditEntry = {
    ...entry,
    timestamp: new Date().toISOString(),
  };
  return [...entries, auditEntry];
}
