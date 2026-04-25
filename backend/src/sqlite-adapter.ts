import { Database } from "@db/sqlite";
import {
  type SqlDriverAdapter,
  type SqlDriverAdapterFactory,
  type SqlQuery,
  type SqlResultSet,
  type Transaction,
  type TransactionOptions,
  ColumnTypeEnum,
} from "@prisma/driver-adapter-utils";

export class PrismaJsrSqliteAdapterFactory implements SqlDriverAdapterFactory {
  readonly provider = "sqlite";
  readonly adapterName = "prisma-jsr-sqlite";

  constructor(private db: Database) {}

  async connect(): Promise<SqlDriverAdapter> {
    return new PrismaJsrSqliteAdapter(this.db);
  }
}

export class PrismaJsrSqliteAdapter implements SqlDriverAdapter {
  readonly provider = "sqlite";
  readonly adapterName = "prisma-jsr-sqlite";

  constructor(private db: Database) {}

  async queryRaw(query: SqlQuery): Promise<SqlResultSet> {
    const stmt = this.db.prepare(query.sql);
    const rows = stmt.all(...(query.args as any[]));
    // Provide a default empty array if the statement does not return columns.
    const columnNames = typeof stmt.columnNames === "function" ? stmt.columnNames() : [];
    const columnTypes = columnNames.map(() => ColumnTypeEnum.Text);
    
    return {
      columnNames,
      columnTypes,
      rows: rows.map(r => Object.values(r as object)),
    };
  }

  async executeRaw(query: SqlQuery): Promise<number> {
    const stmt = this.db.prepare(query.sql);
    return stmt.run(...(query.args as any[]));
  }

  async executeScript(script: string): Promise<void> {
    this.db.exec(script);
  }

  async startTransaction(): Promise<Transaction> {
    this.db.exec("BEGIN IMMEDIATE");
    return new PrismaJsrSqliteTransaction(this.db);
  }

  async dispose(): Promise<void> {
    this.db.close();
  }
}

class PrismaJsrSqliteTransaction implements Transaction {
  readonly provider = "sqlite";
  readonly adapterName = "prisma-jsr-sqlite";
  readonly options: TransactionOptions = { usePhantomQuery: false };

  constructor(private db: Database) {}

  async queryRaw(query: SqlQuery): Promise<SqlResultSet> {
    const stmt = this.db.prepare(query.sql);
    const rows = stmt.all(...(query.args as any[]));
    const columnNames = typeof stmt.columnNames === "function" ? stmt.columnNames() : [];
    const columnTypes = columnNames.map(() => ColumnTypeEnum.Text);
    
    return {
      columnNames,
      columnTypes,
      rows: rows.map(r => Object.values(r as object)),
    };
  }

  async executeRaw(query: SqlQuery): Promise<number> {
    const stmt = this.db.prepare(query.sql);
    return stmt.run(...(query.args as any[]));
  }

  async commit(): Promise<void> {
    // @ts-ignore
    if (this.db.inTransaction) {
      this.db.exec("COMMIT");
    }
  }

  async rollback(): Promise<void> {
    // @ts-ignore
    if (this.db.inTransaction) {
      this.db.exec("ROLLBACK");
    }
  }
}
