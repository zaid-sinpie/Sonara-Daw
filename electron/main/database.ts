import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database } from 'sql.js';

export class SonoraDatabase {
  private db: Database | null = null;
  private dbPath: string;

  constructor(userDataDir: string) {
    this.dbPath = path.join(userDataDir, 'sonora.db');
  }

  async init(): Promise<void> {
    const localWasm = path.join(__dirname, 'sql-wasm.wasm');
    const wasmPath = fs.existsSync(localWasm)
      ? localWasm
      : path.join(path.dirname(require.resolve('sql.js')), 'sql-wasm.wasm');
    const SQL = await initSqlJs({
      locateFile: () => wasmPath,
    });

    if (fs.existsSync(this.dbPath)) {
      const fileBuffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(fileBuffer);
    } else {
      this.db = new SQL.Database();
    }

    this.db.run(`
      CREATE TABLE IF NOT EXISTS recent_projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        path TEXT NOT NULL UNIQUE,
        bpm REAL DEFAULT 128,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS samples (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        path TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL,
        duration_sec REAL DEFAULT 0,
        sample_rate INTEGER DEFAULT 44100,
        channels INTEGER DEFAULT 1,
        favorite INTEGER DEFAULT 0,
        added_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS presets (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        target_type TEXT NOT NULL,
        name TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS recovery (
        id TEXT PRIMARY KEY,
        project_json TEXT NOT NULL,
        saved_at TEXT NOT NULL
      );
    `);

    this.persist();
  }

  private persist(): void {
    if (!this.db) return;
    const data = this.db.export();
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    fs.writeFileSync(this.dbPath, Buffer.from(data));
  }

  upsertRecentProject(entry: { id: string; name: string; path: string; bpm: number }): void {
    if (!this.db) return;
    this.db.run(
      `INSERT INTO recent_projects (id, name, path, bpm, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(path) DO UPDATE SET name=excluded.name, bpm=excluded.bpm, updated_at=excluded.updated_at`,
      [entry.id, entry.name, entry.path, entry.bpm, new Date().toISOString()]
    );
    this.persist();
  }

  getRecentProjects(limit = 15): Array<{ id: string; name: string; path: string; bpm: number; updated_at: string }> {
    if (!this.db) return [];
    const stmt = this.db.prepare(`SELECT id, name, path, bpm, updated_at FROM recent_projects ORDER BY updated_at DESC LIMIT ?`);
    stmt.bind([limit]);
    const rows: Array<{ id: string; name: string; path: string; bpm: number; updated_at: string }> = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as any);
    }
    stmt.free();
    return rows;
  }

  upsertSample(entry: {
    id: string;
    name: string;
    path: string;
    category: string;
    durationSec: number;
    sampleRate: number;
    channels: number;
    favorite?: boolean;
  }): void {
    if (!this.db) return;
    this.db.run(
      `INSERT INTO samples (id, name, path, category, duration_sec, sample_rate, channels, favorite, added_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(path) DO UPDATE SET name=excluded.name, category=excluded.category, duration_sec=excluded.duration_sec`,
      [
        entry.id,
        entry.name,
        entry.path,
        entry.category,
        entry.durationSec,
        entry.sampleRate,
        entry.channels,
        entry.favorite ? 1 : 0,
        new Date().toISOString(),
      ]
    );
    this.persist();
  }

  toggleSampleFavorite(samplePath: string): boolean {
    if (!this.db) return false;
    const stmt = this.db.prepare(`SELECT favorite FROM samples WHERE path = ?`);
    stmt.bind([samplePath]);
    let fav = 0;
    if (stmt.step()) {
      fav = (stmt.getAsObject() as any).favorite ? 0 : 1;
    }
    stmt.free();
    this.db.run(`UPDATE samples SET favorite = ? WHERE path = ?`, [fav, samplePath]);
    this.persist();
    return fav === 1;
  }

  removeSample(samplePath: string): void {
    if (!this.db) return;
    this.db.run(`DELETE FROM samples WHERE path = ?`, [samplePath]);
    this.persist();
  }

  getSamples(): Array<{
    id: string;
    name: string;
    path: string;
    category: string;
    durationSec: number;
    sampleRate: number;
    channels: number;
    favorite: boolean;
  }> {
    if (!this.db) return [];
    const stmt = this.db.prepare(`SELECT * FROM samples ORDER BY category ASC, name ASC`);
    const rows: any[] = [];
    while (stmt.step()) {
      const r = stmt.getAsObject() as any;
      rows.push({
        id: r.id,
        name: r.name,
        path: r.path,
        category: r.category,
        durationSec: r.duration_sec,
        sampleRate: r.sample_rate,
        channels: r.channels,
        favorite: Boolean(r.favorite),
      });
    }
    stmt.free();
    return rows;
  }

  savePreset(kind: string, targetType: string, name: string, data: unknown): string {
    if (!this.db) return '';
    const id = `preset-${kind}-${targetType}-${Date.now()}`;
    this.db.run(
      `INSERT OR REPLACE INTO presets (id, kind, target_type, name, data_json, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, kind, targetType, name, JSON.stringify(data), new Date().toISOString()]
    );
    this.persist();
    return id;
  }

  getPresets(kind?: string, targetType?: string): Array<{ id: string; kind: string; targetType: string; name: string; data: any }> {
    if (!this.db) return [];
    let query = `SELECT id, kind, target_type, name, data_json FROM presets`;
    const params: any[] = [];
    if (kind && targetType) {
      query += ` WHERE kind = ? AND target_type = ?`;
      params.push(kind, targetType);
    } else if (kind) {
      query += ` WHERE kind = ?`;
      params.push(kind);
    }
    query += ` ORDER BY created_at DESC`;
    const stmt = this.db.prepare(query);
    if (params.length) stmt.bind(params);
    const out: any[] = [];
    while (stmt.step()) {
      const r = stmt.getAsObject() as any;
      out.push({
        id: r.id,
        kind: r.kind,
        targetType: r.target_type,
        name: r.name,
        data: JSON.parse(r.data_json),
      });
    }
    stmt.free();
    return out;
  }

  setSetting(key: string, value: unknown): void {
    if (!this.db) return;
    this.db.run(`INSERT OR REPLACE INTO settings (key, value_json) VALUES (?, ?)`, [key, JSON.stringify(value)]);
    this.persist();
  }

  getSetting<T>(key: string, fallback: T): T {
    if (!this.db) return fallback;
    const stmt = this.db.prepare(`SELECT value_json FROM settings WHERE key = ?`);
    stmt.bind([key]);
    let val = fallback;
    if (stmt.step()) {
      const r = stmt.getAsObject() as any;
      val = JSON.parse(r.value_json);
    }
    stmt.free();
    return val;
  }

  saveRecovery(projectJson: string): void {
    if (!this.db) return;
    this.db.run(`INSERT OR REPLACE INTO recovery (id, project_json, saved_at) VALUES ('autosave', ?, ?)`, [
      projectJson,
      new Date().toISOString(),
    ]);
    this.persist();
  }

  getRecovery(): { projectJson: string; savedAt: string } | null {
    if (!this.db) return null;
    const stmt = this.db.prepare(`SELECT project_json, saved_at FROM recovery WHERE id = 'autosave'`);
    let result: { projectJson: string; savedAt: string } | null = null;
    if (stmt.step()) {
      const r = stmt.getAsObject() as any;
      result = { projectJson: r.project_json, savedAt: r.saved_at };
    }
    stmt.free();
    return result;
  }

  clearRecovery(): void {
    if (!this.db) return;
    this.db.run(`DELETE FROM recovery WHERE id = 'autosave'`);
    this.persist();
  }
}
