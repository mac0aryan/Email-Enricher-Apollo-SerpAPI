/**
 * Optional: SQLite-backed DataTable — mirrors the n8n DataTable node.
 * Install the extra dependency: npm install better-sqlite3
 *
 * Usage in workflow.js:
 *   const { initDB, insertContact, getAllContacts, clearContacts } = require('./dataTable');
 *   await initDB();
 *   insertContact(contact);
 *   const rows = getAllContacts();
 */

let db;

async function initDB(dbPath = './contacts.db') {
  const Database = require('better-sqlite3');
  db = new Database(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS TopContactInfo (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT,
      name TEXT,
      title TEXT,
      email TEXT,
      email_status TEXT
    )
  `);
  console.log(`[DataTable] SQLite DB ready at ${dbPath}`);
}

function insertContact(contact) {
  if (!db) throw new Error('DB not initialised. Call initDB() first.');
  const stmt = db.prepare(
    'INSERT INTO TopContactInfo (company, name, title, email, email_status) VALUES (?, ?, ?, ?, ?)'
  );
  stmt.run(contact.company, contact.name, contact.title, contact.email, contact.email_status);
}

function getAllContacts() {
  if (!db) throw new Error('DB not initialised. Call initDB() first.');
  return db.prepare('SELECT company, name, title, email, email_status FROM TopContactInfo').all();
}

function clearContacts() {
  if (!db) throw new Error('DB not initialised. Call initDB() first.');
  db.exec('DELETE FROM TopContactInfo');
}

module.exports = { initDB, insertContact, getAllContacts, clearContacts };
