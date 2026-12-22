// Cloudflare's D1 database, behind the shared connector.
import type { Database, Statement, Value } from "./ports.ts";

interface D1Statement { bind(...values: Value[]): D1Statement; all<Row>(): Promise<{ results: Row[] }> }
export interface D1 { prepare(sql: string): D1Statement; batch(list: D1Statement[]): Promise<{ meta: { changes?: number } }[]> }

export function d1Database(d1: D1): Database {
  const ready = ({ sql, values = [] }: Statement) => (values.length ? d1.prepare(sql).bind(...values) : d1.prepare(sql));
  return {
    async all<Row>(sql: string, values: Value[] = []) { return (await ready({ sql, values }).all<Row>()).results; },
    async batch(statements) { return statements.length ? (await d1.batch(statements.map(ready))).map(r => r.meta.changes ?? 0) : []; },
  };
}
