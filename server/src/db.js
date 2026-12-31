import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const VALID_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'active',
  'in_progress',
  'completed',
  'cancelled',
  'reported',
];

const VALID_ROLES = ['parent', 'caregiver', 'admin'];

const dbPathFromEnv = process.env.DATABASE_PATH || './data/leafcare.db';
const resolvedDbPath = path.resolve(process.cwd(), dbPathFromEnv);

fs.mkdirSync(path.dirname(resolvedDbPath), { recursive: true });

export const db = new DatabaseSync(resolvedDbPath);

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, salt, expectedHash) {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function ensureUsersSupportsAdminRole() {
  const table = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get();

  if (!table) {
    db.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        phone TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        neighbourhood TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('parent', 'caregiver', 'admin')),
        photo_data TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    return;
  }

  if (!table.sql.includes("'admin'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      ALTER TABLE users RENAME TO users_old;
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        phone TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        neighbourhood TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('parent', 'caregiver', 'admin')),
        photo_data TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO users (id, full_name, email, phone, password_hash, password_salt, neighbourhood, role, photo_data, created_at)
      SELECT id, full_name, email, phone, password_hash, password_salt, neighbourhood, role, photo_data, created_at
      FROM users_old;
      DROP TABLE users_old;
      PRAGMA foreign_keys = ON;
    `);
  }

  // Safely add extended profile columns if missing on existing databases
  const columns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  const extraColumns = [
    ['bio', "TEXT NOT NULL DEFAULT ''"],
    ['experience', "TEXT NOT NULL DEFAULT ''"],
    ['skills', "TEXT NOT NULL DEFAULT ''"],
    ['availability', "TEXT NOT NULL DEFAULT ''"],
    ['account_status', "TEXT NOT NULL DEFAULT 'active'"],
    ['verification_status', "TEXT NOT NULL DEFAULT 'self-reported'"],
    ['show_in_directory', 'INTEGER NOT NULL DEFAULT 1'],
    ['share_contact_consent', 'INTEGER NOT NULL DEFAULT 0'],
    ['allow_messages_from', "TEXT NOT NULL DEFAULT 'connected'"],
  ];
  for (const [colName, colDef] of extraColumns) {
    if (!columns.includes(colName)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${colName} ${colDef};`);
    }
  }
}

export function initDatabase() {
  db.exec(`PRAGMA journal_mode = WAL;`);
  ensureUsersSupportsAdminRole();

  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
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

    CREATE TABLE IF NOT EXISTS caregiver_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      caregiver_name TEXT NOT NULL,
      neighbourhood TEXT NOT NULL,
      message TEXT NOT NULL,
      availability TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'accepted', 'declined')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS caregiver_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day_label TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      neighbourhood TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (requester_id != recipient_id)
    );

    CREATE TABLE IF NOT EXISTS caregiver_help_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      available_dates TEXT NOT NULL,
      time_slots TEXT NOT NULL,
      neighbourhood TEXT NOT NULL,
      experience TEXT NOT NULL,
      skills TEXT NOT NULL,
      preferred_ages TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'paused')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (sender_id != recipient_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reviewee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (request_id, reviewer_id),
      CHECK (reviewer_id != reviewee_id)
    );

    CREATE TABLE IF NOT EXISTS admin_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      admin_name TEXT NOT NULL,
      action_type TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER,
      target_label TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reporter_name TEXT NOT NULL,
      target_type TEXT NOT NULL CHECK (target_type IN ('profile', 'request')),
      target_id INTEGER NOT NULL,
      target_label TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blocked_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (blocker_id, blocked_id),
      CHECK (blocker_id != blocked_id)
    );
  `);

  // Seed demo accounts for each role if missing
  const demoAccounts = [
    ['Maya Nair', 'parent@leafcare.dev', '+91 98765 11111', 'Parent!123', 'Greenwood Lane', 'parent'],
    ['Rohan Verma', 'caregiver@leafcare.dev', '+91 98765 22222', 'Caregiver!123', 'Maple Street', 'caregiver'],
    ['LeafCare Admin', 'admin@leafcare.dev', '+91 98765 33333', 'Admin!123', 'Community Hub', 'admin'],
  ];

  const findUser = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)');
  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, password_salt, neighbourhood, role)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const [name, email, phone, pass, hood, role] of demoAccounts) {
    if (!findUser.get(email)) {
      const { salt, hash } = hashPassword(pass);
      insertUser.run(name, email, phone, hash, salt, hood, role);
    }
  }

  // Enrich seeded demo parent & caregiver profiles if still blank
  db.prepare(
    `UPDATE users
     SET bio = COALESCE(NULLIF(bio, ''), 'Warm family of four looking for calm after-school support and occasional weekend errands.'),
         experience = COALESCE(NULLIF(experience, ''), 'Parent of two (ages 7 and 9)'),
         skills = COALESCE(NULLIF(skills, ''), 'School carpool, Meal swaps'),
         availability = COALESCE(NULLIF(availability, ''), 'Weekdays 3:30 PM – 6:30 PM')
     WHERE LOWER(email) = 'parent@leafcare.dev'`
  ).run();

  db.prepare(
    `UPDATE users
     SET bio = COALESCE(NULLIF(bio, ''), 'Patient, reliable caregiver who loves helping kids with homework and keeping elders company.'),
         experience = COALESCE(NULLIF(experience, ''), '4 years neighborhood childcare & elder support'),
         skills = COALESCE(NULLIF(skills, ''), 'Homework help, First aid, Light meal prep'),
         availability = COALESCE(NULLIF(availability, ''), 'Tue–Sat, afternoons & mornings')
     WHERE LOWER(email) = 'caregiver@leafcare.dev'`
  ).run();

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

  const reqColumns = db.prepare('PRAGMA table_info(requests)').all().map((c) => c.name);
  const extraReqColumns = [
    ['owner_id', 'INTEGER'],
    ['request_date', "TEXT NOT NULL DEFAULT ''"],
    ['start_time', "TEXT NOT NULL DEFAULT ''"],
    ['end_time', "TEXT NOT NULL DEFAULT ''"],
    ['num_children', 'INTEGER NOT NULL DEFAULT 1'],
    ['age_range', "TEXT NOT NULL DEFAULT ''"],
    ['special_notes', "TEXT NOT NULL DEFAULT ''"],
    ['accepted_at', 'TEXT'],
    ['rejected_at', 'TEXT'],
    ['started_at', 'TEXT'],
    ['completed_at', 'TEXT'],
    ['cancelled_at', 'TEXT'],
    ['updated_at', 'TEXT'],
  ];
  for (const [colName, colDef] of extraReqColumns) {
    if (!reqColumns.includes(colName)) {
      db.exec(`ALTER TABLE requests ADD COLUMN ${colName} ${colDef};`);
    }
  }

  // Upgrade requests CHECK constraint if it doesn't yet include rejected & in_progress
  const reqTableSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'requests'")
    .get()?.sql || '';
  if (reqTableSql && !reqTableSql.includes("'in_progress'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      ALTER TABLE requests RENAME TO requests_old;
      CREATE TABLE requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_id INTEGER,
        title TEXT NOT NULL,
        family_name TEXT NOT NULL,
        category TEXT NOT NULL,
        schedule TEXT NOT NULL,
        request_date TEXT NOT NULL DEFAULT '',
        start_time TEXT NOT NULL DEFAULT '',
        end_time TEXT NOT NULL DEFAULT '',
        num_children INTEGER NOT NULL DEFAULT 1,
        age_range TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL,
        summary TEXT NOT NULL,
        special_notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'accepted', 'rejected', 'active', 'in_progress', 'completed', 'cancelled', 'reported')),
        accepted_at TEXT,
        rejected_at TEXT,
        started_at TEXT,
        completed_at TEXT,
        cancelled_at TEXT,
        updated_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO requests (
        id, owner_id, title, family_name, category, schedule,
        request_date, start_time, end_time, num_children, age_range,
        location, summary, special_notes, status,
        accepted_at, rejected_at, started_at, completed_at, cancelled_at, updated_at, created_at
      )
      SELECT
        id, owner_id, title, family_name, category, schedule,
        request_date, start_time, end_time, num_children, age_range,
        location, summary, special_notes, status,
        accepted_at, rejected_at, started_at, completed_at, cancelled_at, updated_at, created_at
      FROM requests_old;
      DROP TABLE requests_old;
      PRAGMA foreign_keys = ON;
    `);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS exchange_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      from_status TEXT,
      to_status TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Link seeded requests to demo parent if owner_id is unset
  const demoParent = db
    .prepare("SELECT id FROM users WHERE LOWER(email) = 'parent@leafcare.dev'")
    .get();
  if (demoParent) {
    db.prepare('UPDATE requests SET owner_id = ? WHERE owner_id IS NULL').run(demoParent.id);
  }

  const notifColumns = db.prepare('PRAGMA table_info(notifications)').all().map((c) => c.name);
  if (!notifColumns.includes('category')) {
    db.exec("ALTER TABLE notifications ADD COLUMN category TEXT NOT NULL DEFAULT 'general';");
  }

  // Classify existing notifications by title if still general
  db.exec(`
    UPDATE notifications SET category = 'connection'
      WHERE category = 'general' AND LOWER(title) LIKE '%connection%';
    UPDATE notifications SET category = 'offer'
      WHERE category = 'general' AND (LOWER(title) LIKE '%offer%' OR LOWER(title) LIKE '%reply%');
    UPDATE notifications SET category = 'message'
      WHERE category = 'general' AND LOWER(title) LIKE '%message%';
    UPDATE notifications SET category = 'completed'
      WHERE category = 'general' AND LOWER(title) LIKE '%completed%';
    UPDATE notifications SET category = 'status'
      WHERE category = 'general' AND (LOWER(title) LIKE '%moved to%' OR LOWER(title) LIKE '%accepted%' OR LOWER(title) LIKE '%declined%');
    UPDATE notifications SET category = 'request'
      WHERE category = 'general' AND LOWER(title) LIKE '%request%';
  `);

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

  const offerCount = db.prepare('SELECT COUNT(*) AS count FROM caregiver_offers').get();
  if (offerCount.count === 0) {
    const firstReq = db.prepare('SELECT id FROM requests ORDER BY id ASC LIMIT 1').get();
    if (firstReq) {
      const insertOffer = db.prepare(`
        INSERT INTO caregiver_offers (request_id, caregiver_name, neighbourhood, message, availability, status)
        VALUES (?, ?, ?, ?, ?, 'new')
      `);
      insertOffer.run(
        firstReq.id,
        'Rohan Verma',
        'Maple Street',
        'Happy to help with after-school pickup and math homework. I can share two neighborhood family references.',
        'Today, 3:15 PM – 6:15 PM'
      );
      insertOffer.run(
        firstReq.id,
        'Kavya Iyer',
        'Greenwood Lane',
        'Experienced with ages 6–10 and available for a short video call before we meet.',
        'Weekdays, 3:30 PM – 6:00 PM'
      );
    }
  }

  const availCols = db.prepare('PRAGMA table_info(caregiver_availability)').all().map((c) => c.name);
  const extraAvailCols = [
    ['slot_date', "TEXT NOT NULL DEFAULT ''"],
    ['start_time', "TEXT NOT NULL DEFAULT ''"],
    ['end_time', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [colName, colDef] of extraAvailCols) {
    if (!availCols.includes(colName)) {
      db.exec(`ALTER TABLE caregiver_availability ADD COLUMN ${colName} ${colDef};`);
    }
  }

  // Backfill seeded slots with ISO date & 24h times so they appear in calendar views
  db.exec(`
    UPDATE caregiver_availability
    SET slot_date = '2027-01-02', start_time = '15:30', end_time = '18:30'
    WHERE slot_date = '' AND day_label LIKE '%Jan 2%';
    UPDATE caregiver_availability
    SET slot_date = '2027-01-04', start_time = '09:00', end_time = '12:30'
    WHERE slot_date = '' AND day_label LIKE '%Jan 4%';
    UPDATE caregiver_availability
    SET slot_date = '2027-01-06', start_time = '17:00', end_time = '19:30'
    WHERE slot_date = '' AND day_label LIKE '%Jan 6%';
  `);

  const availCount = db.prepare('SELECT COUNT(*) AS count FROM caregiver_availability').get();
  if (availCount.count === 0) {
    const cg = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = 'caregiver@leafcare.dev'")
      .get();
    if (cg) {
      const insertAvail = db.prepare(`
        INSERT INTO caregiver_availability (user_id, day_label, time_slot, neighbourhood, note)
        VALUES (?, ?, ?, ?, ?)
      `);
      insertAvail.run(cg.id, 'Thu, Jan 2', '3:30 PM – 6:30 PM', 'Greenwood Lane', 'Available for after-school pickup');
      insertAvail.run(cg.id, 'Sat, Jan 4', '9:00 AM – 12:30 PM', 'Maple Street', 'Grocery run & light meal prep');
      insertAvail.run(cg.id, 'Mon, Jan 6', '5:00 PM – 7:30 PM', 'Cedar Park', 'Evening elder companionship');
    }
  }

  const helpOfferCount = db
    .prepare('SELECT COUNT(*) AS count FROM caregiver_help_offers')
    .get();
  if (helpOfferCount.count === 0) {
    const cg = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = 'caregiver@leafcare.dev'")
      .get();
    if (cg) {
      const insertHelpOffer = db.prepare(`
        INSERT INTO caregiver_help_offers (
          user_id, title, available_dates, time_slots, neighbourhood,
          experience, skills, preferred_ages, notes, status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
      `);
      insertHelpOffer.run(
        cg.id,
        'After-school pickup, reading & homework help',
        'Tue, Thu & Fri (Jan 2027)',
        '3:30 PM – 6:30 PM',
        'Maple Street',
        '4 years neighborhood childcare & elementary tutoring',
        'Homework help, First aid, Light snacks, Story time',
        'Ages 5–10',
        'Happy to arrange a short intro video call and share two local family references.'
      );
      insertHelpOffer.run(
        cg.id,
        'Calm weekend morning childcare & errands',
        'Saturdays & Sundays',
        '9:00 AM – 1:00 PM',
        'Greenwood Lane',
        'Experienced with toddlers, school-age kids, and senior companionship',
        'Arts & crafts, Meal prep, Outdoor play, Pet friendly',
        'Ages 3–9',
        'Please let me know about any allergies or nap routines ahead of time.'
      );
    }
  }

  // Additional realistic sample profiles (idempotent)
  const extraSamples = [
    [
      'Kavya Iyer',
      'kavya@leafcare.dev',
      '+91 98765 44444',
      'Sample!123',
      'Greenwood Lane',
      'caregiver',
      'Gentle, patient caregiver with a love for arts, crafts, and early reading.',
      '5 years preschool & after-school care',
      'Arts & crafts, First aid, Early reading',
      'Mon, Wed & Fri afternoons',
      'verified',
    ],
    [
      'Priya Menon',
      'priya@leafcare.dev',
      '+91 98765 55555',
      'Sample!123',
      'Maple Street',
      'parent',
      'Busy parent who enjoys trading weekend errands and school pickup support.',
      'Parent of one (age 6)',
      'Grocery runs, Meal prep swaps',
      'Saturday mornings',
      'self-reported',
    ],
  ];

  const insertExtraUser = db.prepare(`
    INSERT INTO users (
      full_name, email, phone, password_hash, password_salt, neighbourhood, role,
      bio, experience, skills, availability, verification_status
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const [name, email, phone, pass, hood, role, bio, exp, skills, avail, vStatus] of extraSamples) {
    if (!findUser.get(email)) {
      const { salt, hash } = hashPassword(pass);
      insertExtraUser.run(name, email, phone, hash, salt, hood, role, bio, exp, skills, avail, vStatus);
    }
  }

  // Mark demo caregiver verified so verification badge is visible immediately
  db.prepare(
    "UPDATE users SET verification_status = 'verified' WHERE LOWER(email) = 'caregiver@leafcare.dev' AND verification_status = 'self-reported'"
  ).run();

  // Seed one accepted connection + starter messages so chat & calendar work right away
  const demoParentRow = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'parent@leafcare.dev'").get();
  const demoCgRow = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'caregiver@leafcare.dev'").get();
  if (demoParentRow && demoCgRow) {
    const connCount = db.prepare('SELECT COUNT(*) AS count FROM connections').get().count;
    if (connCount === 0) {
      db.prepare(
        "INSERT INTO connections (requester_id, recipient_id, status) VALUES (?, ?, 'accepted')"
      ).run(demoParentRow.id, demoCgRow.id);
    }

    const msgCount = db.prepare('SELECT COUNT(*) AS count FROM messages').get().count;
    if (msgCount === 0) {
      db.prepare(
        'INSERT INTO messages (sender_id, recipient_id, body, is_read) VALUES (?, ?, ?, 1)'
      ).run(demoParentRow.id, demoCgRow.id, 'Hi Rohan! Thank you for connecting with our family.');
      db.prepare(
        'INSERT INTO messages (sender_id, recipient_id, body, is_read) VALUES (?, ?, ?, 0)'
      ).run(demoCgRow.id, demoParentRow.id, 'Happy to help, Maya! Let me know if Thursday afternoon still works.');
    }

    const revCount = db.prepare('SELECT COUNT(*) AS count FROM reviews').get().count;
    const completedReq = db.prepare("SELECT id FROM requests WHERE status = 'completed' ORDER BY id ASC LIMIT 1").get();
    if (revCount === 0 && completedReq) {
      db.prepare(
        'INSERT INTO reviews (request_id, reviewer_id, reviewee_id, rating, comment) VALUES (?, ?, ?, 5, ?)'
      ).run(
        completedReq.id,
        demoParentRow.id,
        demoCgRow.id,
        'Warm, punctual, and wonderful with our family. Highly recommend!'
      );
    }
  }
}

export { resolvedDbPath, VALID_STATUSES, VALID_ROLES };
