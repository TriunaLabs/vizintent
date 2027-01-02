/** Node 22.13+ only. The host names a fixed database, table and columns. */
export function sqliteSource({ id, file, table, columns, label = id }) {
    if (!file || !columns.length || columns.length > 24 || new Set(columns).size !== columns.length ||
        [table, ...columns].some(name => !/^[a-zA-Z_][a-zA-Z0-9_]{0,79}$/.test(name)))
        throw Error('Provide a table and a fixed list of simple column names.');
    const sql = 'SELECT ' + columns.map(name => '"' + name + '"').join(', ') + ' FROM "' + table + '" LIMIT 501';
    return { id, label, async read(signal) {
            signal.throwIfAborted();
            const { DatabaseSync } = await import('node:sqlite');
            const db = new DatabaseSync(file, { readOnly: true, allowExtension: false });
            try {
                db.exec('PRAGMA query_only=ON');
                const rows = db.prepare(sql).all();
                if (rows.length > 500)
                    throw Error('Choose a smaller table or view.');
                return rows;
            }
            finally {
                db.close();
            }
        } };
}
