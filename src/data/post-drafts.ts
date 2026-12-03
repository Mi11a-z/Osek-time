export type PostDraft = {
  text: string;
  image?: string;
  isAnonymous: boolean;
  pollOpen: boolean;
  pollQuestion: string;
  pollOptions: string[];
  pollDuration: number;
  pollMultiple: boolean;
  pollSettingsOpen: boolean;
  city: string;
};

type RecordValue = { key: string; revision: string; draft: PostDraft };
const DB_NAME = "osek-post-drafts";
const STORE = "drafts";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Хранилище черновиков занято другой вкладкой."));
    request.onsuccess = () => resolve(request.result);
  });
}

function validDraft(value: unknown): value is PostDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<PostDraft>;
  return typeof draft.text === "string" && draft.text.length <= 5000 &&
    (draft.image === undefined || (typeof draft.image === "string" && /^data:image\//.test(draft.image) && draft.image.length <= 12_000_000)) &&
    typeof draft.isAnonymous === "boolean" && typeof draft.pollOpen === "boolean" &&
    typeof draft.pollQuestion === "string" && draft.pollQuestion.length <= 300 &&
    Array.isArray(draft.pollOptions) && draft.pollOptions.length >= 2 && draft.pollOptions.length <= 4 && draft.pollOptions.every((option) => typeof option === "string" && option.length <= 100) &&
    [24, 72, 168].includes(draft.pollDuration!) && typeof draft.pollMultiple === "boolean" &&
    typeof draft.pollSettingsOpen === "boolean" && typeof draft.city === "string" && draft.city.length <= 100;
}

export async function readDraft(key: string): Promise<RecordValue | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readonly");
    const request = transaction.objectStore(STORE).get(key);
    transaction.oncomplete = () => {
      db.close();
      const result = request.result as RecordValue | undefined;
      if (!result) return resolve(null);
      if (typeof result.revision !== "string" || !validDraft(result.draft)) return reject(new Error("Не удалось прочитать черновик. Сохранённые данные не изменены."));
      resolve(result);
    };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  });
}

export async function writeDraft(key: string, revision: string | null, draft: PostDraft | null): Promise<string | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const request = store.get(key);
    let conflict = false;
    let next: string | null = null;
    request.onsuccess = () => {
      const current = request.result as RecordValue | undefined;
      if ((current?.revision ?? null) !== revision) { conflict = true; transaction.abort(); return; }
      if (draft) {
        next = crypto.randomUUID();
        store.put({ key, revision: next, draft });
      } else store.delete(key);
    };
    transaction.oncomplete = () => { db.close(); resolve(next); };
    transaction.onabort = () => { db.close(); reject(conflict ? new Error("Черновик изменён в другой вкладке. Скопируйте текст и откройте форму заново.") : transaction.error ?? new Error("Не удалось сохранить черновик.")); };
  });
}
