export interface RecordingMeta {
  sessionId: number;
  userId: number;
  startedAt: string;
  createdAt: number;
  updatedAt: number;
  intervalMs: number;
  nextSeq: number;
  count: number;
  bytes: number;
  landscape: number;
  portrait: number;
  deviceId: string | null;
  facing: "user" | "environment" | null;
  lens: "normal" | "wide" | "fisheye";
  stopped: boolean;
}

export interface StoredFrame {
  width: number;
  height: number;
  data: ArrayBuffer;
}

const DB_NAME = "studily-recordings";
const RECORDINGS = "recordings";
const FRAMES = "frames";

let opening: Promise<IDBDatabase> | null = null;

export function openStore(): Promise<IDBDatabase> {
  if (opening) return opening;
  const attempt = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(RECORDINGS, { keyPath: "sessionId" });
      request.result.createObjectStore(FRAMES);
    };
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => {
        if (opening === attempt) opening = null;
      };
      db.onversionchange = () => {
        db.close();
        forget();
      };
      db.onclose = forget;
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Recording storage is blocked"));
  });
  opening = attempt;
  attempt.catch(() => {
    if (opening === attempt) opening = null;
  });
  return attempt;
}

async function transact(
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => void,
): Promise<void> {
  const db = await openStore();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("Recording storage failed"));
    work(tx);
  });
}

async function query<T>(store: string, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openStore();
  return new Promise<T>((resolve, reject) => {
    const request = ask(db.transaction(store, "readonly").objectStore(store));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function framesOf(sessionId: number): IDBKeyRange {
  return IDBKeyRange.bound([sessionId, 0], [sessionId, Infinity]);
}

export function listRecordings(): Promise<RecordingMeta[]> {
  return query<RecordingMeta[]>(RECORDINGS, (store) => store.getAll());
}

export function saveRecording(meta: RecordingMeta): Promise<void> {
  return transact([RECORDINGS], "readwrite", (tx) => {
    tx.objectStore(RECORDINGS).put(meta);
  });
}

export function addFrame(meta: RecordingMeta, seq: number, frame: StoredFrame): Promise<void> {
  return transact([RECORDINGS, FRAMES], "readwrite", (tx) => {
    tx.objectStore(FRAMES).put(frame, [meta.sessionId, seq]);
    tx.objectStore(RECORDINGS).put(meta);
  });
}

export async function frameKeys(sessionId: number): Promise<number[]> {
  const keys = await query<IDBValidKey[]>(FRAMES, (store) => store.getAllKeys(framesOf(sessionId)));
  return keys.map((key) => (key as [number, number])[1]);
}

export function readFrame(sessionId: number, seq: number): Promise<StoredFrame | undefined> {
  return query<StoredFrame | undefined>(FRAMES, (store) => store.get([sessionId, seq]));
}

export function dropFrames(meta: RecordingMeta, seqs: number[]): Promise<void> {
  return transact([RECORDINGS, FRAMES], "readwrite", (tx) => {
    const frames = tx.objectStore(FRAMES);
    for (const seq of seqs) frames.delete([meta.sessionId, seq]);
    tx.objectStore(RECORDINGS).put(meta);
  });
}

export function removeRecording(sessionId: number): Promise<void> {
  return transact([RECORDINGS, FRAMES], "readwrite", (tx) => {
    tx.objectStore(FRAMES).delete(framesOf(sessionId));
    tx.objectStore(RECORDINGS).delete(sessionId);
  });
}

export function clearRecordings(): Promise<void> {
  return transact([RECORDINGS, FRAMES], "readwrite", (tx) => {
    tx.objectStore(FRAMES).clear();
    tx.objectStore(RECORDINGS).clear();
  });
}
