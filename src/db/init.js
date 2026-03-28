const fs = require('fs/promises');
const path = require('path');
const pool = require('./pool');

async function initDb() {
  const sqlPath = path.resolve(__dirname, '..', '..', 'sql', 'init.sql');
  const sql = await fs.readFile(sqlPath, 'utf8');
  await pool.query(sql);
}

module.exports = {
  initDb,
};
