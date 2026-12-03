/* A stand-in for Cloudflare D1 built on Node's built-in SQLite, so the Worker can be tested with plain `node --test`.
   It implements the parts of the D1 API the Worker uses: prepare/bind/first/all/run and batch (as one transaction). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

type Val = string | number | null;

class Stmt {
  constructor(private db: DatabaseSync, readonly sql: string, readonly args: Val[] = []) {}
  bind(...args: Val[]) {
    return new Stmt(this.db, this.sql, args);
  }
  private s() {
    return this.db.prepare(this.sql);
  }
  async first<T>(): Promise<T | null> {
    return ((this.s().get(...this.args) as T) ?? null);
  }
  async all<T>() {
    return this.exec<T>();
  }
  async run() {
    return this.exec();
  }
  exec<T>() {
    const s = this.s();
    if (/^\s*(SELECT|WITH)/i.test(this.sql)) return { success: true, results: s.all(...this.args) as T[], meta: { changes: 0 } };
    const r = s.run(...this.args);
    return { success: true, results: [] as T[], meta: { changes: Number(r.changes) } };
  }
}

export class D1Shim {
  db = new DatabaseSync(":memory:");
  constructor(migrationsDir: string) {
    this.db.exec("PRAGMA foreign_keys = ON");
    for (const f of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) this.db.exec(readFileSync(join(migrationsDir, f), "utf8"));
  }
  prepare(sql: string) {
    return new Stmt(this.db, sql);
  }
  async batch(stmts: Stmt[]) {
    this.db.exec("BEGIN");
    try {
      const out = stmts.map((s) => s.exec());
      this.db.exec("COMMIT");
      return out;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
}
