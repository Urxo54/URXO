import JSZip from 'jszip';

const DB_NAME = 'urxo-market-data';
const STORE = 'csv-files';
const SYMBOL_PREFIX = {
  'EUR/USD': 'eurusd-m1-bid-',
  'XAU/USD': 'xauusd-m1-bid-',
  'NAS100': 'usatechidxusd-m1-bid-'
};

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'name' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeCsvFiles(files) {
  const db = await openDatabase();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    for (const file of files) store.put(file);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}

async function readCsvFiles(prefix) {
  const db = await openDatabase();
  const result = await new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result.filter(x => x.name.startsWith(prefix)));
    request.onerror = () => reject(request.error);
  });
  db.close();
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

function isAnnualFile(name) {
  const match = name.match(/-(\\d{4})-01-01-(\\d{4})-01-01\\.csv$/);
  return !!match && Number(match[2]) === Number(match[1]) + 1;
}

export async function importMarketArchive(file, onProgress = () => {}) {
  const zip = await JSZip.loadAsync(file);
  const entries = Object.values(zip.files).filter(x =>
    !x.dir && x.name.toLowerCase().endsWith('.csv') && isAnnualFile(x.name.toLowerCase())
  );
  if (!entries.length) throw new Error('В архиве не найдены годовые CSV-файлы M1.');
  const saved = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const csv = await entry.async('string');
    const name = entry.name.split('/').pop().toLowerCase();
    saved.push({ name, csv });
    onProgress({ current: i + 1, total: entries.length, name });
  }
  await storeCsvFiles(saved);
  return { files: saved.length, symbols: Object.keys(SYMBOL_PREFIX).filter(symbol =>
    saved.some(x => x.name.startsWith(SYMBOL_PREFIX[symbol]))
  ) };
}

export async function loadMarketHistory(symbol) {
  const prefix = SYMBOL_PREFIX[symbol];
  if (!prefix) return [];
  const files = await readCsvFiles(prefix);
  if (!files.length) return [];
  const candles = [];
  const seen = new Set();
  for (const file of files) {
    const lines = file.csv.split(/\\r?\\n/);
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const parts = line.split(',');
      if (parts.length < 5) continue;
      const time = Math.floor(Number(parts[0]) / 1000);
      if (!Number.isFinite(time) || seen.has(time)) continue;
      const open = Number(parts[1]), high = Number(parts[2]);
      const low = Number(parts[3]), close = Number(parts[4]);
      if (![open, high, low, close].every(Number.isFinite)) continue;
      seen.add(time);
      candles.push({ time, open, high, low, close });
    }
  }
  candles.sort((a, b) => a.time - b.time);
  return candles;
}

export async function hasMarketData() {
  const db = await openDatabase();
  const count = await new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return count > 0;
}
