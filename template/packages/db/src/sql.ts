export function sqlText(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

/** Prisma's SQLite driver adapters store `…+00:00` text, and SQLite compares dates as text. */
export function sqlDate(date: Date): string {
  return sqlText(date.toISOString().replace("Z", "+00:00"))
}

export type TSqlValue = string | number | boolean | Date | null | undefined

export function sqlValue(value: TSqlValue): string {
  if (value === null || value === undefined) {
    return "NULL"
  }

  if (value instanceof Date) {
    return sqlDate(value)
  }

  if (typeof value === "boolean") {
    return value ? "1" : "0"
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL"
  }

  return sqlText(value)
}

/** One idempotent row: an existing one, possibly edited since, is left as it is. */
export function insertSql(
  table: string,
  row: Record<string, TSqlValue>
): string {
  const columns = Object.keys(row)
  const names = columns.map((column) => `"${column}"`).join(", ")
  const values = columns.map((column) => sqlValue(row[column])).join(", ")

  return `INSERT INTO "${table}" (${names}) VALUES (${values}) ON CONFLICT DO NOTHING;`
}
