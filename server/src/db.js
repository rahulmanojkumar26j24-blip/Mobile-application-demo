import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const VALID_STATUSES = [
  'pending',
  'accepted',
  'active',
  'completed',
  'cancelled',
  'reported',
];

const VALID_ROLES = ['parent', 'caregiver'];

const dbPathFromEnv = process.env.DATABASE_PATH || './data/leafcare.db';
const resolvedDbPath = path.resolve(process.cwd(), dbPathFromEnv);

fs.mkdirSync(path.dirname(resolvedDbPath), { recursive: true });

export const db = new DatabaseSync(resolvedDbPath);

export function initDatabase() {
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      neighbourhood TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('parent', 'caregiver')),
      photo_data TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      family_name TEXT NOT NULL,
      category TEXT NOT NULL,
      schedule TEXT NOT NULL,
      location TEXT NOT NULL,
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'active', 'completed', 'cancelled', 'reported')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM requests').get();
  if (countRow.count === 0) {
    const insertRequest = db.prepare(`
      INSERT INTO requests (title, family_name, category, schedule, location, summary, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const seedRequests = [
      [
        'After-school pickup & homework help',
        'Maya & Arun Nair',
        'Childcare',
        'Today, 3:30 PM – 6:00 PM',
        'Greenwood Lane',
        'Looking for a calm, patient helper for two kids (ages 7 and 9) while we wrap up work.',
        'pending',
      ],
      [
        'Evening companion for grandmother',
        'The Patel Family',
        'Elder Support',
        'Active · Tue & Thu, 5:00 PM',
        'Cedar Park',
        'Light tea prep, reading together, and a gentle walk around the courtyard.',
        'active',
      ],
      [
        'Weekend grocery run & meal prep',
        'Priya Menon',
        'Home Help',
        'Sat, 9:30 AM – 11:30 AM',
        'Maple Street',
        'Confirmed match with Rohan. Helping pick up fresh produce and pack Sunday lunches.',
        'accepted',
      ],
      [
        'Saturday morning garden tidy-up',
        'Daniel & Grace Thomas',
        'Errands',
        'Completed · Last Saturday',
        'Oakridge',
        'Cleared fallen leaves, watered porch planters, and sorted recycling bins.',
        'completed',
      ],
      [
        'Last-minute dog walk (rainy evening)',
        'Neha Kulkarni',
        'Pet Care',
        'Cancelled · 2 days ago',
        'Brookside',
        'Family returned home early and cancelled the walk with advance notice.',
        'cancelled',
      ],
      [
        'Unverified late-night tutoring post',
        'Community Review',
        'Safety Review',
        'Reported · 4 days ago',
        'West End',
        'Flagged by a member for unclear details. Always verify identity and references independently.',
        'reported',
      ],
    ];

    for (const row of seedRequests) {
      insertRequest.run(...row);
    }
  }

  const notifCount = db.prepare('SELECT COUNT(*) AS count FROM notifications').get();
  if (notifCount.count === 0) {
    const insertNotif = db.prepare(`
      INSERT INTO notifications (title, message, status, is_read)
      VALUES (?, ?, ?, 0)
    `);
    insertNotif.run(
      'Pending request awaiting reply',
      'After-school pickup & homework help · Maya & Arun Nair',
      'pending'
    );
    insertNotif.run(
      'Request accepted',
      'Weekend grocery run & meal prep is confirmed for Saturday.',
      'accepted'
    );
  }
}

export { resolvedDbPath, VALID_STATUSES, VALID_ROLES };
