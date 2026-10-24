import fs from 'fs';
import path from 'path';
import initSqlJs, { Database } from 'sql.js';
import bcrypt from 'bcryptjs';

const DB_PATH = path.resolve(process.cwd(), 'data', 'campuspilot.db');

let dbInstance: Database | null = null;

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    try {
      const buffer = fs.readFileSync(DB_PATH);
      dbInstance = new SQL.Database(buffer);
      // Run quick verification query
      dbInstance.exec('PRAGMA foreign_keys = ON;');
      syncFbtTimetable(dbInstance);
      return dbInstance;
    } catch (e) {
      console.error('Failed to load existing SQLite database, creating new one', e);
    }
  }

  // Create new database
  dbInstance = new SQL.Database();
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  await initSchemaAndSeed(dbInstance);
  saveDb();
  return dbInstance;
}

export function saveDb(): void {
  if (!dbInstance) return;
  try {
    const data = dbInstance.export();
    const buffer = Buffer.from(data);
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, buffer);
  } catch (err) {
    console.error('Error saving SQLite database to disk:', err);
  }
}

// Helper to query all rows as objects
export function queryAll<T = any>(sql: string, params: any[] = []): T[] {
  if (!dbInstance) throw new Error('Database not initialized');
  const stmt = dbInstance.prepare(sql);
  if (params && params.length > 0) {
    stmt.bind(params);
  }
  const results: T[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return results;
}

// Helper to query a single row
export function queryOne<T = any>(sql: string, params: any[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

// Helper to run insert/update/delete and auto-save
export function runSql(sql: string, params: any[] = []): { lastInsertRowid: number; changes: number } {
  if (!dbInstance) throw new Error('Database not initialized');
  dbInstance.run(sql, params);
  const info = queryOne<{ id: number; changes: number }>('SELECT last_insert_rowid() AS id, changes() AS changes;');
  saveDb();
  return {
    lastInsertRowid: info ? info.id : 0,
    changes: info ? info.changes : 0,
  };
}

async function initSchemaAndSeed(db: Database) {
  // Schema creation
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Admin', 'Faculty', 'CR', 'Student')),
      full_name TEXT NOT NULL,
      faculty_id INTEGER,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT NOT NULL,
      duration_years INTEGER NOT NULL,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS timetable_identities (
      key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      class_code TEXT NOT NULL,
      room_no TEXT NOT NULL,
      department TEXT NOT NULL,
      has_source_data INTEGER DEFAULT 1,
      status_message TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS subjects (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      is_lab INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS subject_compatibility (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_a TEXT NOT NULL,
      subject_b TEXT NOT NULL,
      compatibility_type TEXT NOT NULL, -- 'Direct', 'Related', 'General_CS'
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS faculty (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      max_weekly_periods INTEGER DEFAULT 20,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS faculty_subject_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_id INTEGER NOT NULL,
      subject_code TEXT NOT NULL,
      is_primary INTEGER DEFAULT 1,
      FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS master_timetables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_year_key TEXT NOT NULL,
      day_order INTEGER NOT NULL CHECK(day_order BETWEEN 1 AND 6),
      period_num INTEGER NOT NULL CHECK(period_num BETWEEN 1 AND 6),
      subject_code TEXT NOT NULL,
      faculty_id INTEGER,
      faculty_display TEXT,
      room_no TEXT NOT NULL,
      is_lab INTEGER DEFAULT 0,
      raw_entry TEXT NOT NULL,
      is_uncertain INTEGER DEFAULT 0,
      review_notes TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_id INTEGER NOT NULL,
      leave_date TEXT NOT NULL,
      leave_type TEXT NOT NULL CHECK(leave_type IN ('Full-Day', 'Period-Specific')),
      day_order INTEGER NOT NULL CHECK(day_order BETWEEN 1 AND 6),
      period_num INTEGER CHECK(period_num BETWEEN 1 AND 6),
      subject_code TEXT,
      reason TEXT NOT NULL,
      additional_notes TEXT,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
      reviewed_by INTEGER,
      review_comment TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      reviewed_at TEXT,
      FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS operational_substitutions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      program_year_key TEXT NOT NULL,
      day_order INTEGER NOT NULL CHECK(day_order BETWEEN 1 AND 6),
      period_num INTEGER NOT NULL CHECK(period_num BETWEEN 1 AND 6),
      subject_code TEXT NOT NULL,
      original_faculty_id INTEGER,
      substitute_faculty_id INTEGER,
      is_free_hour INTEGER DEFAULT 0,
      is_library_hour INTEGER DEFAULT 0,
      room_no TEXT NOT NULL,
      reason TEXT NOT NULL,
      leave_request_id INTEGER,
      status TEXT NOT NULL DEFAULT 'Approved' CHECK(status IN ('Pending_Approval', 'Approved', 'Reverted', 'Completed')),
      created_by INTEGER,
      approved_by INTEGER,
      approved_at TEXT DEFAULT CURRENT_TIMESTAMP,
      restored_at TEXT,
      restored_by INTEGER,
      notes TEXT,
      FOREIGN KEY (original_faculty_id) REFERENCES faculty(id) ON DELETE SET NULL,
      FOREIGN KEY (substitute_faculty_id) REFERENCES faculty(id) ON DELETE SET NULL,
      FOREIGN KEY (leave_request_id) REFERENCES leave_requests(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS substitution_evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operational_sub_id INTEGER,
      leave_request_id INTEGER,
      faculty_id INTEGER NOT NULL,
      priority INTEGER NOT NULL,
      match_type TEXT NOT NULL,
      current_workload INTEGER NOT NULL,
      impact_score REAL NOT NULL,
      is_eligible INTEGER DEFAULT 1,
      rejection_reason TEXT,
      evaluation_notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS combined_classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subject_code TEXT NOT NULL,
      faculty_id INTEGER NOT NULL,
      room_no TEXT NOT NULL,
      day_order INTEGER NOT NULL CHECK(day_order BETWEEN 1 AND 6),
      period_num INTEGER NOT NULL CHECK(period_num BETWEEN 1 AND 6),
      participating_programs TEXT NOT NULL, -- JSON array of keys e.g. ["dsa_1", "dsa_2"]
      is_active INTEGER DEFAULT 1,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS academic_calendar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      calendar_date TEXT UNIQUE NOT NULL,
      day_name TEXT NOT NULL,
      day_order INTEGER, -- NULL if holiday
      event_name TEXT,
      day_count INTEGER,
      is_working_day INTEGER DEFAULT 1,
      is_holiday INTEGER DEFAULT 0,
      is_working_saturday INTEGER DEFAULT 0,
      category TEXT DEFAULT 'Academic'
    );

    CREATE TABLE IF NOT EXISTS exam_timetables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_year_key TEXT NOT NULL,
      exam_name TEXT NOT NULL,
      subject_code TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      room_no TEXT NOT NULL,
      instructions TEXT
    );

    CREATE TABLE IF NOT EXISTS emergency_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      program_year_key TEXT NOT NULL,
      room_no TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low', 'Medium', 'High', 'Critical')),
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'In Progress', 'Resolved')),
      created_by INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS alert_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (alert_id) REFERENCES emergency_alerts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      recipient_role TEXT CHECK(recipient_role IN ('Admin', 'Faculty', 'CR', 'Student', 'All')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL,
      related_entity_type TEXT,
      related_entity_id INTEGER,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS timetable_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_year_key TEXT NOT NULL,
      version_num INTEGER NOT NULL,
      change_summary TEXT NOT NULL,
      changed_by TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_master_tt ON master_timetables(program_year_key, day_order, period_num);
    CREATE INDEX IF NOT EXISTS idx_op_sub_date ON operational_substitutions(date, program_year_key);
    CREATE INDEX IF NOT EXISTS idx_calendar_date ON academic_calendar(calendar_date);
    CREATE INDEX IF NOT EXISTS idx_alerts_status ON emergency_alerts(status);
  `);

  // Seed Timetable Identities (The five required identities)
  db.exec(`
    INSERT INTO timetable_identities (key, name, class_code, room_no, department, has_source_data, status_message) VALUES
      ('dsa_1', 'DSA First Year', 'I B.Sc CS DSA', 'NLH 11', 'Department of Computer Science', 1, 'Source timetable verified. Room NLH 11 preserved.'),
      ('dsa_2', 'DSA Second Year', 'II-B.Sc CS [DSA]', 'NLH12', 'Department of Computer Science', 1, 'Source timetable verified. Case and VAC 2 preserved.'),
      ('dsa_3', 'DSA Third Year', 'III-B.Sc CS [DSA]', 'NLH09A', 'Department of Computer Science', 1, 'Source timetable verified. Naan Mudhalvaan preserved.'),
      ('msc_1', 'M.Sc. CS First Year', 'I M.Sc. COMPUTER SCIENCE (First Year)', 'NLH12', 'Department of Computer Science', 1, 'Source timetable verified with faculty allocations.'),
      ('fbt_1', 'FBT First Year', 'I B.Sc [Fin Tech]', 'NLH10', 'Department of Computer Science (DSA, FinTech & M.Sc)', 1, 'Source timetable verified. Room NLH10 preserved.');
  `);

  // Seed Programs
  db.exec(`
    INSERT INTO programs (id, name, code, duration_years) VALUES
      ('bsc_dsa', 'B.Sc. Computer Science (Data Science & Analytics)', 'B.Sc CS DSA', 3),
      ('msc_cs', 'M.Sc. Computer Science', 'M.Sc CS', 2),
      ('bsc_fbt', 'B.Sc. FinTech and Business Technologies', 'B.Sc FBT', 3);
  `);

  // Seed Faculty (from original source documents and departments)
  db.exec(`
    INSERT INTO faculty (code, name, department, email, phone, max_weekly_periods) VALUES
      ('Dr.G.P', 'Dr. G. Pandiaraj', 'Department of Computer Science', 'gp@mrcas.edu.in', '9842100101', 20),
      ('Mrs.N.M', 'Mrs. N. Muthulakshmi', 'Department of Computer Science', 'nm@mrcas.edu.in', '9842100102', 20),
      ('Dr.DSP', 'Dr. D. Santhana Prabha', 'Department of Computer Science', 'dsp@mrcas.edu.in', '9842100103', 20),
      ('Ms.M.K', 'Ms. M. Kousalya', 'Department of Computer Science', 'mk@mrcas.edu.in', '9842100104', 20),
      ('Dr.KVR', 'Dr. K. V. Ramanathan', 'Department of Computer Science', 'kvr@mrcas.edu.in', '9842100105', 20),
      ('Prof.SB', 'Prof. S. Balasubramanian', 'Department of Computer Science', 'sb@mrcas.edu.in', '9842100106', 20),
      ('Prof.RM', 'Prof. R. Mathivanan', 'Department of Mathematics', 'rm@mrcas.edu.in', '9842100107', 20),
      ('Prof.TA', 'Prof. T. Arumugam', 'Department of Languages', 'ta@mrcas.edu.in', '9842100108', 20);
  `);

  // Seed Subjects
  db.exec(`
    INSERT INTO subjects (code, name, department, is_lab) VALUES
      -- DSA First Year
      ('C LAB', 'C Programming Laboratory', 'Department of Computer Science', 1),
      ('C', 'Programming in C', 'Department of Computer Science', 0),
      ('DMS', 'Discrete Mathematical Structures', 'Department of Mathematics', 0),
      ('PST', 'Problem Solving Techniques', 'Department of Computer Science', 0),
      ('TAM', 'Tamil I', 'Department of Languages', 0),
      ('ENG', 'English I', 'Department of Languages', 0),
      ('OA', 'Office Automation', 'Department of Computer Science', 0),
      ('T&P', 'Training and Placement', 'Placement Cell', 0),
      ('VAC 1', 'Value Added Course 1', 'Department of Computer Science', 0),
      ('VAC 2', 'Value Added Course 2', 'Department of Computer Science', 0),
      ('PeD', 'Physical Education', 'Physical Education', 0),
      ('MEN', 'Mentoring Hour', 'Department of Computer Science', 0),
      
      -- DSA Second Year
      ('Python', 'Python Programming', 'Department of Computer Science', 0),
      ('python', 'Python Programming (Practical/Theory)', 'Department of Computer Science', 0),
      ('Python Lab', 'Python Programming Laboratory', 'Department of Computer Science', 1),
      ('PHP Lab', 'PHP and Web Development Laboratory', 'Department of Computer Science', 1),
      ('PS', 'Probability and Statistics', 'Department of Mathematics', 0),
      ('EVS', 'Environmental Studies', 'General Studies', 0),
      ('Adv.Excel Lab', 'Advanced Excel Laboratory', 'Department of Computer Science', 1),
      ('P&T', 'Placement & Training', 'Placement Cell', 0),
      ('Tam', 'Tamil III', 'Department of Languages', 0),
      ('Eng', 'English III', 'Department of Languages', 0),
      
      -- DSA Third Year
      ('DPV', 'Data Processing and Visualization', 'Department of Computer Science', 0),
      ('DPV Lab', 'Data Processing and Visualization Laboratory', 'Department of Computer Science', 1),
      ('SE', 'Software Engineering', 'Department of Computer Science', 0),
      ('BA', 'Business Analytics', 'Department of Computer Science', 0),
      ('BA Lab', 'Business Analytics Laboratory', 'Department of Computer Science', 1),
      ('VE', 'Value Education', 'General Studies', 0),
      ('Project', 'Major Project Work', 'Department of Computer Science', 0),
      ('Naan Mudhalvaan', 'Naan Mudhalvaan Skill Development Program', 'Tamil Nadu Skill Development', 0),

      -- M.Sc CS First Year
      ('A.Design & ALGO', 'Algorithm Design and Analysis', 'Department of Computer Science', 0),
      ('A&D ALGO LAB', 'Algorithm Design and Analysis Laboratory', 'Department of Computer Science', 1),
      ('A Design Algo Lab', 'Algorithm Design and Analysis Laboratory', 'Department of Computer Science', 1),
      ('ADV OOPS', 'Advanced Object Oriented Programming', 'Department of Computer Science', 0),
      ('ADV OOPS Lab', 'Advanced Object Oriented Programming Laboratory', 'Department of Computer Science', 1),
      ('ADV Oops', 'Advanced Object Oriented Programming', 'Department of Computer Science', 0),
      ('ADV SE', 'Advanced Software Engineering', 'Department of Computer Science', 0),
      ('ASE', 'Advanced Software Engineering', 'Department of Computer Science', 0),
      ('DSA', 'Data Structures and Algorithms', 'Department of Computer Science', 0),
      ('Library', 'Library Reference Hour', 'Library', 0),
      ('Mentor', 'Student Mentoring', 'Department of Computer Science', 0),
      ('T & P', 'Training and Placement Session', 'Placement Cell', 0);
  `);

  // Seed Subject Compatibility for Intelligent Substitution
  db.exec(`
    INSERT INTO subject_compatibility (subject_a, subject_b, compatibility_type, notes) VALUES
      ('Python', 'Python Lab', 'Direct', 'Direct theory and lab correlation'),
      ('Python', 'python', 'Direct', 'Same subject across cases'),
      ('Python', 'ADV OOPS', 'Related', 'Both are OOP oriented programming languages'),
      ('DPV', 'DPV Lab', 'Direct', 'Direct theory and lab correlation'),
      ('DPV', 'BA', 'Related', 'Both cover data analytics and visualization'),
      ('BA', 'BA Lab', 'Direct', 'Direct theory and lab correlation'),
      ('C', 'C LAB', 'Direct', 'Direct theory and lab correlation'),
      ('C', 'PST', 'Related', 'Problem solving techniques directly applies to C'),
      ('A.Design & ALGO', 'A&D ALGO LAB', 'Direct', 'Direct lab correlation'),
      ('A.Design & ALGO', 'DSA', 'Related', 'Data structures and algorithm design are complementary'),
      ('ADV SE', 'SE', 'Direct', 'Both cover core software engineering curricula'),
      ('ADV SE', 'ASE', 'Direct', 'Identical subject abbreviation variant'),
      ('ADV OOPS', 'ADV OOPS Lab', 'Direct', 'Direct lab correlation'),
      ('ADV OOPS', 'ADV Oops', 'Direct', 'Exact subject match across case variations');
  `);

  // Seed Faculty Subject Mappings
  db.exec(`
    -- Dr. G.P (ADV OOPS, Python Lab, DPV)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (1, 'ADV OOPS', 1), (1, 'ADV OOPS Lab', 1), (1, 'ADV Oops', 1), (1, 'Python Lab', 1), (1, 'python', 1), (1, 'Python', 1), (1, 'DPV', 0);
      
    -- Mrs. N.M (A.Design & ALGO, DSA, C, C LAB)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (2, 'A.Design & ALGO', 1), (2, 'A&D ALGO LAB', 1), (2, 'A Design Algo Lab', 1), (2, 'DSA', 1), (2, 'C', 1), (2, 'C LAB', 1), (2, 'PST', 1);

    -- Dr. DSP (ADV SE, ASE, SE, Project)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (3, 'ADV SE', 1), (3, 'ASE', 1), (3, 'SE', 1), (3, 'Project', 1);

    -- Ms. M.K (Python Lab, C LAB, Python)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (4, 'Python Lab', 1), (4, 'C LAB', 1), (4, 'Python', 1), (4, 'PHP Lab', 1);

    -- Dr. KVR (DPV, DPV Lab, PHP Lab, Project)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (5, 'DPV', 1), (5, 'DPV Lab', 1), (5, 'PHP Lab', 1), (5, 'Project', 1);

    -- Prof. SB (BA, BA Lab, Adv.Excel Lab, DMS, OA)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (6, 'BA', 1), (6, 'BA Lab', 1), (6, 'Adv.Excel Lab', 1), (6, 'OA', 1), (6, 'DMS', 0);

    -- Prof. RM (PS, DMS, PST)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (7, 'PS', 1), (7, 'DMS', 1), (7, 'PST', 0);

    -- Prof. TA (TAM, Tam, ENG, Eng)
    INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES
      (8, 'TAM', 1), (8, 'Tam', 1), (8, 'ENG', 1), (8, 'Eng', 1);
  `);

  // Seed Master Timetables exactly from source documents!
  
  // 1. DSA First Year (Class: I B.Sc CS DSA, Room: "NLH 11")
  const dsa1Entries = [
    // DO 1
    { do: 1, p: 1, sub: 'C LAB', f: 4, lab: 1 },
    { do: 1, p: 2, sub: 'C LAB', f: 4, lab: 1 },
    { do: 1, p: 3, sub: 'DMS', f: 7, lab: 0 },
    { do: 1, p: 4, sub: 'PST', f: 2, lab: 0 },
    { do: 1, p: 5, sub: 'TAM', f: 8, lab: 0 },
    { do: 1, p: 6, sub: 'ENG', f: 8, lab: 0 },
    // DO 2
    { do: 2, p: 1, sub: 'ENG', f: 8, lab: 0 },
    { do: 2, p: 2, sub: 'TAM', f: 8, lab: 0 },
    { do: 2, p: 3, sub: 'T&P', f: null, lab: 0 },
    { do: 2, p: 4, sub: 'VAC 1', f: 2, lab: 0 },
    { do: 2, p: 5, sub: 'PeD', f: null, lab: 0 },
    { do: 2, p: 6, sub: 'C', f: 2, lab: 0 },
    // DO 3
    { do: 3, p: 1, sub: 'ENG', f: 8, lab: 0 },
    { do: 3, p: 2, sub: 'TAM', f: 8, lab: 0 },
    { do: 3, p: 3, sub: 'OA', f: 6, lab: 0 },
    { do: 3, p: 4, sub: 'C LAB', f: 2, lab: 1 },
    { do: 3, p: 5, sub: 'C LAB', f: 2, lab: 1 },
    { do: 3, p: 6, sub: 'C LAB', f: 2, lab: 1 },
    // DO 4
    { do: 4, p: 1, sub: 'PST', f: 2, lab: 0 },
    { do: 4, p: 2, sub: 'TAM', f: 8, lab: 0 },
    { do: 4, p: 3, sub: 'ENG', f: 8, lab: 0 },
    { do: 4, p: 4, sub: 'DMS', f: 7, lab: 0 },
    { do: 4, p: 5, sub: 'C', f: 2, lab: 0 },
    { do: 4, p: 6, sub: 'MEN', f: 2, lab: 0 },
    // DO 5
    { do: 5, p: 1, sub: 'TAM', f: 8, lab: 0 },
    { do: 5, p: 2, sub: 'ENG', f: 8, lab: 0 },
    { do: 5, p: 3, sub: 'C', f: 2, lab: 0 },
    { do: 5, p: 4, sub: 'DMS', f: 7, lab: 0 },
    { do: 5, p: 5, sub: 'OA', f: 6, lab: 0 },
    { do: 5, p: 6, sub: 'C', f: 2, lab: 0 },
    // DO 6
    { do: 6, p: 1, sub: 'DMS', f: 7, lab: 0 },
    { do: 6, p: 2, sub: 'TAM', f: 8, lab: 0 },
    { do: 6, p: 3, sub: 'C', f: 2, lab: 0 },
    { do: 6, p: 4, sub: 'C', f: 2, lab: 0 },
    { do: 6, p: 5, sub: 'ENG', f: 8, lab: 0 },
    { do: 6, p: 6, sub: 'VAC 2', f: 6, lab: 0 },
  ];

  for (const e of dsa1Entries) {
    db.run(
      `INSERT INTO master_timetables (program_year_key, day_order, period_num, subject_code, faculty_id, room_no, is_lab, raw_entry) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['dsa_1', e.do, e.p, e.sub, e.f, 'NLH 11', e.lab, e.sub]
    );
  }

  // 2. DSA Second Year (Class: II-B.Sc CS [DSA], Room: NLH12)
  const dsa2Entries = [
    // DO 1
    { do: 1, p: 1, sub: 'Python', f: 1, lab: 0 },
    { do: 1, p: 2, sub: 'VAC1', f: 3, lab: 0 },
    { do: 1, p: 3, sub: 'Tam', f: 8, lab: 0 },
    { do: 1, p: 4, sub: 'Eng', f: 8, lab: 0 },
    { do: 1, p: 5, sub: 'Python Lab', f: 4, lab: 1 },
    { do: 1, p: 6, sub: 'Python Lab', f: 4, lab: 1 },
    // DO 2
    { do: 2, p: 1, sub: 'Python', f: 1, lab: 0 },
    { do: 2, p: 2, sub: 'T&P', f: null, lab: 0 },
    { do: 2, p: 3, sub: 'PHP Lab', f: 5, lab: 1 },
    { do: 2, p: 4, sub: 'PS', f: 7, lab: 0 },
    { do: 2, p: 5, sub: 'Tam', f: 8, lab: 0 },
    { do: 2, p: 6, sub: 'Eng', f: 8, lab: 0 },
    // DO 3 (preserve lowercase python)
    { do: 3, p: 1, sub: 'PHP Lab', f: 5, lab: 1 },
    { do: 3, p: 2, sub: 'python', f: 1, lab: 0 },
    { do: 3, p: 3, sub: 'PS', f: 7, lab: 0 },
    { do: 3, p: 4, sub: 'Tam', f: 8, lab: 0 },
    { do: 3, p: 5, sub: 'Eng', f: 8, lab: 0 },
    { do: 3, p: 6, sub: 'PeD', f: null, lab: 0 },
    // DO 4
    { do: 4, p: 1, sub: 'Tam', f: 8, lab: 0 },
    { do: 4, p: 2, sub: 'Eng', f: 8, lab: 0 },
    { do: 4, p: 3, sub: 'Python', f: 1, lab: 0 },
    { do: 4, p: 4, sub: 'EVS', f: null, lab: 0 },
    { do: 4, p: 5, sub: 'PS', f: 7, lab: 0 },
    { do: 4, p: 6, sub: 'MEN', f: 1, lab: 0 },
    // DO 5 (preserve VAC 2)
    { do: 5, p: 1, sub: 'Adv.Excel Lab', f: 6, lab: 1 },
    { do: 5, p: 2, sub: 'Adv.Excel Lab', f: 6, lab: 1 },
    { do: 5, p: 3, sub: 'PS', f: 7, lab: 0 },
    { do: 5, p: 4, sub: 'VAC 2', f: 6, lab: 0 },
    { do: 5, p: 5, sub: 'Tam', f: 8, lab: 0 },
    { do: 5, p: 6, sub: 'Eng', f: 8, lab: 0 },
    // DO 6
    { do: 6, p: 1, sub: 'Tam', f: 8, lab: 0 },
    { do: 6, p: 2, sub: 'Eng', f: 8, lab: 0 },
    { do: 6, p: 3, sub: 'Python', f: 1, lab: 0 },
    { do: 6, p: 4, sub: 'P&T', f: null, lab: 0 },
    { do: 6, p: 5, sub: 'Python Lab', f: 1, lab: 1 },
    { do: 6, p: 6, sub: 'Python Lab', f: 1, lab: 1 },
  ];

  for (const e of dsa2Entries) {
    db.run(
      `INSERT INTO master_timetables (program_year_key, day_order, period_num, subject_code, faculty_id, room_no, is_lab, raw_entry) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['dsa_2', e.do, e.p, e.sub, e.f, 'NLH12', e.lab, e.sub]
    );
  }

  // 3. DSA Third Year (Class: III-B.Sc CS [DSA], Room: NLH09A)
  const dsa3Entries = [
    // DO 1
    { do: 1, p: 1, sub: 'DPV', f: 5, lab: 0 },
    { do: 1, p: 2, sub: 'SE', f: 3, lab: 0 },
    { do: 1, p: 3, sub: 'BA', f: 6, lab: 0 },
    { do: 1, p: 4, sub: 'VE', f: null, lab: 0 },
    { do: 1, p: 5, sub: 'Project', f: 3, lab: 0 },
    { do: 1, p: 6, sub: 'T&P', f: null, lab: 0 },
    // DO 2
    { do: 2, p: 1, sub: 'DPV Lab', f: 5, lab: 1 },
    { do: 2, p: 2, sub: 'DPV Lab', f: 5, lab: 1 },
    { do: 2, p: 3, sub: 'BA', f: 6, lab: 0 },
    { do: 2, p: 4, sub: 'SE', f: 3, lab: 0 },
    { do: 2, p: 5, sub: 'DPV', f: 5, lab: 0 },
    { do: 2, p: 6, sub: 'Project', f: 5, lab: 0 },
    // DO 3
    { do: 3, p: 1, sub: 'SE', f: 3, lab: 0 },
    { do: 3, p: 2, sub: 'DPV', f: 5, lab: 0 },
    { do: 3, p: 3, sub: 'VE', f: null, lab: 0 },
    { do: 3, p: 4, sub: 'VAC 1', f: 1, lab: 0 },
    { do: 3, p: 5, sub: 'BA', f: 6, lab: 0 },
    { do: 3, p: 6, sub: 'Project', f: 3, lab: 0 },
    // DO 4
    { do: 4, p: 1, sub: 'DPV Lab', f: 5, lab: 1 },
    { do: 4, p: 2, sub: 'DPV Lab', f: 5, lab: 1 },
    { do: 4, p: 3, sub: 'DPV Lab', f: 5, lab: 1 },
    { do: 4, p: 4, sub: 'SE', f: 3, lab: 0 },
    { do: 4, p: 5, sub: 'BA', f: 6, lab: 0 },
    { do: 4, p: 6, sub: 'MEN', f: 5, lab: 0 },
    // DO 5 (preserve Naan Mudhalvaan)
    { do: 5, p: 1, sub: 'Project', f: 3, lab: 0 },
    { do: 5, p: 2, sub: 'Naan Mudhalvaan', f: null, lab: 0 },
    { do: 5, p: 3, sub: 'BA Lab', f: 6, lab: 1 },
    { do: 5, p: 4, sub: 'BA Lab', f: 6, lab: 1 },
    { do: 5, p: 5, sub: 'DPV', f: 5, lab: 0 },
    { do: 5, p: 6, sub: 'VAC 2', f: 6, lab: 0 },
    // DO 6
    { do: 6, p: 1, sub: 'BA Lab', f: 6, lab: 1 },
    { do: 6, p: 2, sub: 'BA Lab', f: 6, lab: 1 },
    { do: 6, p: 3, sub: 'DPV', f: 5, lab: 0 },
    { do: 6, p: 4, sub: 'SE', f: 3, lab: 0 },
    { do: 6, p: 5, sub: 'PeD', f: null, lab: 0 },
    { do: 6, p: 6, sub: 'Project', f: 3, lab: 0 },
  ];

  for (const e of dsa3Entries) {
    db.run(
      `INSERT INTO master_timetables (program_year_key, day_order, period_num, subject_code, faculty_id, room_no, is_lab, raw_entry) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['dsa_3', e.do, e.p, e.sub, e.f, 'NLH09A', e.lab, e.sub]
    );
  }

  // 4. M.Sc. CS First Year (Class: I M.Sc. COMPUTER SCIENCE (First Year), Room: NLH12)
  const mscEntries = [
    // DO 1 (05.10.2026)
    { do: 1, p: 1, sub: 'Python Lab', f: 4, fdisp: 'Ms. M.K', lab: 1, raw: 'Python Lab (Ms. M.K)', room: 'NLH12' },
    { do: 1, p: 2, sub: 'T & P', f: null, fdisp: null, lab: 0, raw: 'T & P', room: 'NLH12' },
    { do: 1, p: 3, sub: 'T & P', f: null, fdisp: null, lab: 0, raw: 'T & P', room: 'NLH12' },
    { do: 1, p: 4, sub: 'T & P', f: null, fdisp: null, lab: 0, raw: 'T & P', room: 'NLH12' },
    { do: 1, p: 5, sub: 'T & P', f: null, fdisp: null, lab: 0, raw: 'T & P', room: 'NLH12' },
    { do: 1, p: 6, sub: 'T & P', f: null, fdisp: null, lab: 0, raw: 'T & P', room: 'NLH12' },
    // DO 2 (26.09.2026)
    { do: 2, p: 1, sub: 'A.Design & ALGO', f: 2, fdisp: 'Mrs.N.M', lab: 0, raw: 'A.Design & ALGO (Mrs.N.M)', room: 'NLH12' },
    { do: 2, p: 2, sub: 'A.Design & ALGO', f: 2, fdisp: 'Mrs.N.M', lab: 0, raw: 'A.Design & ALGO (Mrs.N.M)', room: 'NLH12' },
    { do: 2, p: 3, sub: 'python Lab', f: 1, fdisp: 'Dr.G.P', lab: 1, raw: 'python Lab (Dr.G.P)', room: 'NLH12' },
    { do: 2, p: 4, sub: 'python Lab', f: 1, fdisp: 'Dr.G.P', lab: 1, raw: 'python Lab (Dr.G.P)', room: 'NLH12' },
    { do: 2, p: 5, sub: 'ADV SE', f: 3, fdisp: 'DSP', lab: 0, raw: 'ADV SE (DSP)', room: 'NLH12' },
    { do: 2, p: 6, sub: 'Library', f: null, fdisp: null, lab: 0, raw: 'Library', room: 'NLH12' },
    // DO 3 (28.09.2026)
    { do: 3, p: 1, sub: 'A&D ALGO LAB', f: 2, fdisp: 'Mrs.N.M', lab: 1, raw: 'A&D ALGO LAB (Mrs.N.M)', room: 'NLH12' },
    { do: 3, p: 2, sub: 'A&D ALGO LAB', f: 2, fdisp: 'Mrs.N.M', lab: 1, raw: 'A&D ALGO LAB (Mrs.N.M)', room: 'NLH12' },
    { do: 3, p: 3, sub: 'A&D ALGO LAB', f: 2, fdisp: 'Mrs.N.M', lab: 1, raw: 'A&D ALGO LAB (Mrs.N.M)', room: 'NLH12' },
    { do: 3, p: 4, sub: 'ADV OOPS', f: 1, fdisp: 'Dr.G.P', lab: 0, raw: 'ADV OOPS (Dr.G.P)', room: 'NLH12' },
    { do: 3, p: 5, sub: 'VAC / Library', f: null, fdisp: null, lab: 0, raw: 'VAC / Library', room: 'NLH12' },
    { do: 3, p: 6, sub: 'ADV SE', f: 3, fdisp: 'Dr.DSP', lab: 0, raw: 'ADV SE (Dr.DSP)', room: 'NLH12' },
    // DO 4 (29.09.2026)
    { do: 4, p: 1, sub: 'ADV Oops', f: 1, fdisp: 'Dr.G.P', lab: 0, raw: 'ADV Oops (Dr.G.P)', room: 'NLH12' },
    { do: 4, p: 2, sub: 'ADV Oops', f: 1, fdisp: 'Dr.G.P', lab: 0, raw: 'ADV Oops (Dr.G.P)', room: 'NLH12' },
    { do: 4, p: 3, sub: 'DSA / LIBRARY', f: 2, fdisp: 'Mrs.N.M', lab: 0, raw: 'DSA (Mrs.N.M) / LIBRARY', room: 'NLH12' },
    { do: 4, p: 4, sub: 'ASE', f: 3, fdisp: 'Dr.DSP', lab: 0, raw: 'ASE (Dr.DSP)', room: 'NLH12' },
    { do: 4, p: 5, sub: 'P&T', f: null, fdisp: null, lab: 0, raw: 'P&T', room: 'NLH12' },
    { do: 4, p: 6, sub: 'Mentor', f: 1, fdisp: 'Mentor', lab: 0, raw: 'Mentor', room: 'NLH12' },
    // DO 5 (30.09.2026)
    { do: 5, p: 1, sub: 'ADV OOPS', f: 1, fdisp: 'Dr.G.P', lab: 0, raw: 'ADV OOPS (Dr.G.P)', room: 'NLH12' },
    { do: 5, p: 2, sub: 'ADV OOPS', f: 1, fdisp: 'Dr.G.P', lab: 0, raw: 'ADV OOPS (Dr.G.P)', room: 'NLH12' },
    { do: 5, p: 3, sub: 'Python Lab', f: 1, fdisp: 'Dr.G.P', lab: 1, raw: 'Python Lab (Dr.G.P)', room: 'NLH12' },
    { do: 5, p: 4, sub: 'Python Lab', f: 1, fdisp: 'Dr.G.P', lab: 1, raw: 'Python Lab (Dr.G.P)', room: 'NLH12' },
    { do: 5, p: 5, sub: 'A Design Algo Lab', f: 2, fdisp: 'Mrs.N.M', lab: 1, raw: 'A Design Algo Lab (Mrs.N.M)', room: 'NLH12' },
    { do: 5, p: 6, sub: 'A Design Algo Lab', f: 2, fdisp: 'Mrs.N.M', lab: 1, raw: 'A Design Algo Lab (Mrs.N.M)', room: 'NLH12' },
    // DO 6 (01.10.2026)
    { do: 6, p: 1, sub: 'ADV OOPS Lab', f: 1, fdisp: 'Dr.G.P', lab: 1, raw: 'ADV OOPS Lab (Dr.G.P)', room: 'NLH12' },
    { do: 6, p: 2, sub: 'ADV OOPS Lab', f: 1, fdisp: 'Dr.G.P', lab: 1, raw: 'ADV OOPS Lab (Dr.G.P)', room: 'NLH12' },
    { do: 6, p: 3, sub: 'A&D ALGO Lab', f: 2, fdisp: 'Mrs.N.ML', lab: 1, raw: 'A&D ALGO Lab (Mrs.N.ML)', room: 'NLH12' },
    { do: 6, p: 4, sub: 'A&D ALGO Lab', f: 2, fdisp: 'Mrs.N.ML', lab: 1, raw: 'A&D ALGO Lab (Mrs.N.ML)', room: 'NLH12' },
    { do: 6, p: 5, sub: 'ADV OOPS', f: 1, fdisp: 'Dr.G.P', lab: 0, raw: 'ADV OOPS (Dr.G.P)', room: 'NLH12' },
    { do: 6, p: 6, sub: 'ADV SE', f: 3, fdisp: 'Dr.DSP', lab: 0, raw: 'ADV SE (Dr.DSP)', room: 'NLH12' },
  ];

  for (const e of mscEntries) {
    db.run(
      `INSERT INTO master_timetables (program_year_key, day_order, period_num, subject_code, faculty_id, faculty_display, room_no, is_lab, raw_entry) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['msc_1', e.do, e.p, e.sub, e.f, e.fdisp, e.room, e.lab, e.raw]
    );
  }

  // 5. FBT First Year: Seed verified master entries from official college timetable
  syncFbtTimetable(db);

  // Seed Users with Bcrypt Hashes (Password hashing)
  const salt = bcrypt.genSaltSync(10);
  const adminHash = bcrypt.hashSync('Admin@123', salt);
  const facultyHash = bcrypt.hashSync('Faculty@123', salt);
  const crHash = bcrypt.hashSync('CR@123', salt);
  const studentHash = bcrypt.hashSync('Student@123', salt);

  db.exec(`
    INSERT INTO users (username, email, password_hash, role, full_name, faculty_id) VALUES
      ('admin', 'admin@mrcas.edu.in', '${adminHash}', 'Admin', 'Academic Administrator', NULL),
      ('dr.gp', 'gp@mrcas.edu.in', '${facultyHash}', 'Faculty', 'Dr. G. Pandiaraj', 1),
      ('mrs.nm', 'nm@mrcas.edu.in', '${facultyHash}', 'Faculty', 'Mrs. N. Muthulakshmi', 2),
      ('dr.dsp', 'dsp@mrcas.edu.in', '${facultyHash}', 'Faculty', 'Dr. D. Santhana Prabha', 3),
      ('ms.mk', 'mk@mrcas.edu.in', '${facultyHash}', 'Faculty', 'Ms. M. Kousalya', 4),
      ('dr.kvr', 'kvr@mrcas.edu.in', '${facultyHash}', 'Faculty', 'Dr. K. V. Ramanathan', 5),
      ('cr.dsa3', 'crdsa3@mrcas.edu.in', '${crHash}', 'CR', 'Karthik S (CR III DSA)', NULL),
      ('cr.dsa1', 'crdsa1@mrcas.edu.in', '${crHash}', 'CR', 'Ananya R (CR I DSA)', NULL),
      ('student', 'student@mrcas.edu.in', '${studentHash}', 'Student', 'Vignesh M (Student)', NULL);
  `);

  // Seed Academic Calendar 2026 directly from "Academic Calendar- 2026.pdf" OCR!
  seedAcademicCalendar(db);

  // Seed initial Examination Timetable (Odd Semester 2026 Model Exams)
  db.exec(`
    INSERT INTO exam_timetables (program_year_key, exam_name, subject_code, exam_date, start_time, end_time, room_no, instructions) VALUES
      ('dsa_3', 'I Model Examination', 'DPV', '2026-09-22', '10:00 AM', '01:00 PM', 'NLH09A', 'Bring student ID card and scientific calculator if permitted.'),
      ('dsa_3', 'I Model Examination', 'SE', '2026-09-24', '10:00 AM', '01:00 PM', 'NLH09A', 'Standard university answer booklet provided.'),
      ('dsa_3', 'I Model Examination', 'BA', '2026-09-28', '10:00 AM', '01:00 PM', 'NLH09A', 'Hall opens 15 minutes before exam commencement.'),
      ('dsa_2', 'I Model Examination', 'Python', '2026-09-22', '10:00 AM', '01:00 PM', 'NLH12', 'Practical coding concepts and theoretical questions.'),
      ('dsa_2', 'I Model Examination', 'PS', '2026-09-24', '10:00 AM', '01:00 PM', 'NLH12', 'Statistical tables will be provided.'),
      ('dsa_1', 'I Model Examination', 'C', '2026-09-22', '10:00 AM', '01:00 PM', 'NLH 11', 'Strictly no electronic gadgets.'),
      ('msc_1', 'I Model Examination', 'ADV OOPS', '2026-09-22', '10:00 AM', '01:00 PM', 'NLH12', 'M.Sc CS Hall 12.');
  `);

  // Seed initial demo emergency alerts
  db.exec(`
    INSERT INTO emergency_alerts (title, message, program_year_key, room_no, priority, status, created_by, created_at) VALUES
      ('Projector HDMI port damaged in NLH09A', 'The HDMI connection cable in III DSA classroom is broken. Faculty presentation slides cannot be projected for SE class.', 'dsa_3', 'NLH09A', 'Medium', 'In Progress', 7, '2026-10-22 09:30:00'),
      ('Air Conditioning leak in CS Lab 2', 'Water dripping near workstation cluster B. Potential hazard for system power lines.', 'dsa_2', 'CS Lab 2', 'High', 'Open', 8, '2026-10-22 10:15:00');

    INSERT INTO alert_replies (alert_id, user_id, message, created_at) VALUES
      (1, 1, 'Maintenance team has been dispatched with a replacement HDMI converter.', '2026-10-22 09:45:00'),
      (1, 4, 'Thank you Admin, using whiteboard temporarily until fixed.', '2026-10-22 10:00:00');
  `);

  // Seed initial notifications
  db.exec(`
    INSERT INTO notifications (user_id, recipient_role, title, message, type, related_entity_type, related_entity_id, is_read, created_at) VALUES
      (NULL, 'All', 'Odd Semester 2026 Timetable Active', 'Official timetable for DSA (Years 1, 2, 3) and M.Sc. CS has been uploaded and validated.', 'Announcement', 'timetable', 1, 0, '2026-10-20 08:00:00'),
      (NULL, 'Faculty', 'Upcoming I Model Exam Paper Submission', 'Faculty members are requested to submit question papers for I Model Exam as per academic calendar.', 'Exam', 'calendar', 1, 0, '2026-10-21 09:00:00'),
      (7, 'CR', 'Projector Alert Update', 'Maintenance team dispatched for NLH09A projector repair.', 'Alert', 'alert', 1, 0, '2026-10-22 09:46:00');
  `);

  // Seed initial timetable versions
  db.exec(`
    INSERT INTO timetable_versions (program_year_key, version_num, change_summary, changed_by) VALUES
      ('dsa_1', 1, 'Initial verified import from MRCAS Odd Semester 2026 source. Confirmed Room NLH 11.', 'admin'),
      ('dsa_2', 2, 'Initial verified import from MRCAS Odd Semester 2026 source. Preserved lowercase python & VAC 2.', 'admin'),
      ('dsa_3', 3, 'Initial verified import from MRCAS Odd Semester 2026 source. Confirmed DO5 P2 Naan Mudhalvaan.', 'admin'),
      ('msc_1', 4, 'Initial verified import from MRCAS M.Sc. CS source with faculty names.', 'admin'),
      ('fbt_1', 1, 'Registered timetable identity. Awaiting source document upload.', 'admin');
  `);

  // Seed Combined Classes demo (e.g. VAC 1 or Placement shared class)
  db.exec(`
    INSERT INTO combined_classes (title, subject_code, faculty_id, room_no, day_order, period_num, participating_programs, is_active, notes) VALUES
      ('Common Placement Training Session', 'T&P', 1, 'Seminar Hall 1', 2, 3, '["dsa_1", "dsa_2"]', 1, 'Combined aptitude training session for 1st and 2nd year students');
  `);
}

function seedAcademicCalendar(db: Database) {
  // Calendar entries directly parsed from Academic Calendar- 2026.pdf
  const rawCalendar = [
    // JUNE 2026
    { date: '2026-06-18', day: 'Thursday', do: 1, event: null, count: 1, work: 1, hol: 0, sat: 0 },
    { date: '2026-06-19', day: 'Friday', do: 2, event: null, count: 2, work: 1, hol: 0, sat: 0 },
    { date: '2026-06-20', day: 'Saturday', do: null, event: 'Working Day', count: 3, work: 1, hol: 0, sat: 1 },
    { date: '2026-06-21', day: 'Sunday', do: null, event: 'International Yoga Day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-06-22', day: 'Monday', do: 3, event: null, count: 4, work: 1, hol: 0, sat: 0 },
    { date: '2026-06-23', day: 'Tuesday', do: 4, event: null, count: 5, work: 1, hol: 0, sat: 0 },
    { date: '2026-06-24', day: 'Wednesday', do: 5, event: null, count: 6, work: 1, hol: 0, sat: 0 },
    { date: '2026-06-25', day: 'Thursday', do: 6, event: null, count: 7, work: 1, hol: 0, sat: 0 },
    { date: '2026-06-26', day: 'Friday', do: null, event: 'Muharram / International Day Against Drug Abuse', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-06-27', day: 'Saturday', do: null, event: 'PTSD Awareness day / MSME Day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-06-28', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-06-29', day: 'Monday', do: 1, event: null, count: 8, work: 1, hol: 0, sat: 0 },
    { date: '2026-06-30', day: 'Tuesday', do: 2, event: 'World Social Media Day', count: 9, work: 1, hol: 0, sat: 0 },

    // JULY 2026
    { date: '2026-07-01', day: 'Wednesday', do: 3, event: 'GST Day', count: 10, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-02', day: 'Thursday', do: 4, event: null, count: 11, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-03', day: 'Friday', do: 5, event: null, count: 12, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-04', day: 'Saturday', do: null, event: 'Working Day', count: 13, work: 1, hol: 0, sat: 1 },
    { date: '2026-07-05', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-07-06', day: 'Monday', do: 6, event: null, count: 14, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-07', day: 'Tuesday', do: 1, event: null, count: 15, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-08', day: 'Wednesday', do: 2, event: null, count: 16, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-09', day: 'Thursday', do: 3, event: 'Fashion Day', count: 17, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-10', day: 'Friday', do: 4, event: null, count: 18, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-11', day: 'Saturday', do: null, event: 'World Population Day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-07-12', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-07-13', day: 'Monday', do: 5, event: null, count: 19, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-14', day: 'Tuesday', do: 6, event: null, count: 20, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-15', day: 'Wednesday', do: 1, event: null, count: 21, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-16', day: 'Thursday', do: 2, event: null, count: 22, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-17', day: 'Friday', do: 3, event: null, count: 23, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-18', day: 'Saturday', do: null, event: 'Working Day', count: 24, work: 1, hol: 0, sat: 1 },
    { date: '2026-07-19', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-07-20', day: 'Monday', do: 4, event: 'I Internal Assessment Question Paper submission', count: 25, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-21', day: 'Tuesday', do: 5, event: null, count: 26, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-22', day: 'Wednesday', do: 6, event: 'I Internal Assessment Begins / National Flag Day', count: 27, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-23', day: 'Thursday', do: 1, event: 'National Broadcasting Day', count: 28, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-24', day: 'Friday', do: 2, event: null, count: 29, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-25', day: 'Saturday', do: null, event: 'National Schizophrenia day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-07-26', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-07-27', day: 'Monday', do: 3, event: null, count: 30, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-28', day: 'Tuesday', do: 4, event: null, count: 31, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-29', day: 'Wednesday', do: 5, event: '6th Anniversary of National Education Policy (NEP)2020', count: 32, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-30', day: 'Thursday', do: 6, event: 'I Internal Assessment Ends', count: 33, work: 1, hol: 0, sat: 0 },
    { date: '2026-07-31', day: 'Friday', do: 1, event: null, count: 34, work: 1, hol: 0, sat: 0 },

    // AUGUST 2026
    { date: '2026-08-01', day: 'Saturday', do: null, event: 'Working Day', count: 35, work: 1, hol: 0, sat: 1 },
    { date: '2026-08-02', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-03', day: 'Monday', do: 2, event: 'I Internal Assessment Marks Submission / International Commerce Day', count: 36, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-04', day: 'Tuesday', do: 3, event: null, count: 37, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-05', day: 'Wednesday', do: 4, event: null, count: 38, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-06', day: 'Thursday', do: 5, event: null, count: 39, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-07', day: 'Friday', do: 6, event: 'National Handloom Day', count: 40, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-08', day: 'Saturday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-09', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-10', day: 'Monday', do: 1, event: null, count: 41, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-11', day: 'Tuesday', do: 2, event: null, count: 42, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-12', day: 'Wednesday', do: 3, event: 'International Youth Day', count: 43, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-13', day: 'Thursday', do: 4, event: null, count: 44, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-14', day: 'Friday', do: 5, event: null, count: 45, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-15', day: 'Saturday', do: null, event: 'Independence Day - Celebrating Aazadi Ka Amritkal', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-16', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-17', day: 'Monday', do: 6, event: 'II Internal Assessment Question Paper Submission', count: 46, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-18', day: 'Tuesday', do: 1, event: null, count: 47, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-19', day: 'Wednesday', do: 2, event: 'II Internal Assessment Begins / World Photography Day', count: 48, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-20', day: 'Thursday', do: 3, event: null, count: 49, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-21', day: 'Friday', do: 4, event: 'World Entrepreneurs Day', count: 50, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-22', day: 'Saturday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-23', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-24', day: 'Monday', do: 5, event: null, count: 51, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-25', day: 'Tuesday', do: 6, event: null, count: 52, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-26', day: 'Wednesday', do: null, event: 'Miladi Nabi', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-27', day: 'Thursday', do: 1, event: null, count: 53, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-28', day: 'Friday', do: 2, event: 'II Internal Assessment Ends', count: 54, work: 1, hol: 0, sat: 0 },
    { date: '2026-08-29', day: 'Saturday', do: null, event: 'Working Day - National Sports Day', count: 55, work: 1, hol: 0, sat: 1 },
    { date: '2026-08-30', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-08-31', day: 'Monday', do: 3, event: null, count: 56, work: 1, hol: 0, sat: 0 },

    // SEPTEMBER 2026
    { date: '2026-09-01', day: 'Tuesday', do: 4, event: 'II Internal Marks Submission', count: 57, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-02', day: 'Wednesday', do: 5, event: null, count: 58, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-03', day: 'Thursday', do: 6, event: null, count: 59, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-04', day: 'Friday', do: null, event: 'Krishna Jeyanthi', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-05', day: 'Saturday', do: null, event: 'Working Day - Teachers Day', count: 60, work: 1, hol: 0, sat: 1 },
    { date: '2026-09-06', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-07', day: 'Monday', do: 1, event: null, count: 61, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-08', day: 'Tuesday', do: 2, event: 'International Literacy Day', count: 62, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-09', day: 'Wednesday', do: 3, event: null, count: 63, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-10', day: 'Thursday', do: 4, event: 'World Suicide Prevention day', count: 64, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-11', day: 'Friday', do: 5, event: null, count: 65, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-12', day: 'Saturday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-13', day: 'Sunday', do: null, event: 'Programmers Day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-14', day: 'Monday', do: null, event: 'Vinayagar Chaturthi', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-15', day: 'Tuesday', do: 6, event: null, count: 66, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-16', day: 'Wednesday', do: 1, event: null, count: 67, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-17', day: 'Thursday', do: 2, event: null, count: 68, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-18', day: 'Friday', do: 3, event: null, count: 69, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-19', day: 'Saturday', do: null, event: 'Working Day - I Model exam Question Paper Submission', count: 70, work: 1, hol: 0, sat: 1 },
    { date: '2026-09-20', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-21', day: 'Monday', do: 4, event: 'International Day of Peace', count: 71, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-22', day: 'Tuesday', do: 5, event: 'I Model Exam Begins', count: 72, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-23', day: 'Wednesday', do: 6, event: null, count: 73, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-24', day: 'Thursday', do: 1, event: null, count: 74, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-25', day: 'Friday', do: 2, event: null, count: 75, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-26', day: 'Saturday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-27', day: 'Sunday', do: null, event: 'World Tourism Day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-09-28', day: 'Monday', do: 3, event: null, count: 76, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-29', day: 'Tuesday', do: 4, event: null, count: 77, work: 1, hol: 0, sat: 0 },
    { date: '2026-09-30', day: 'Wednesday', do: 5, event: 'I Model Exam Ends', count: 78, work: 1, hol: 0, sat: 0 },

    // OCTOBER 2026
    { date: '2026-10-01', day: 'Thursday', do: 6, event: 'National Voluntary Blood Donation Day / Cyber Security Awareness Month', count: 79, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-02', day: 'Friday', do: null, event: 'Gandhi Jayanti / International Non-Violence Day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-03', day: 'Saturday', do: null, event: 'Working Day', count: 80, work: 1, hol: 0, sat: 1 },
    { date: '2026-10-04', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-05', day: 'Monday', do: 1, event: 'I Model Exam Marks Submission / World Teachers day', count: 81, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-06', day: 'Tuesday', do: 2, event: null, count: 82, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-07', day: 'Wednesday', do: 3, event: 'Wild Life Week (1-7 Oct)', count: 83, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-08', day: 'Thursday', do: 4, event: 'National Depression Screening Day', count: 84, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-09', day: 'Friday', do: 5, event: null, count: 85, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-10', day: 'Saturday', do: null, event: 'World Mental Health Day', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-11', day: 'Sunday', do: null, event: 'International Day of the Girl Child', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-12', day: 'Monday', do: 6, event: null, count: 86, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-13', day: 'Tuesday', do: 1, event: 'International Day for Natural Disaster Reduction', count: 87, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-14', day: 'Wednesday', do: 2, event: null, count: 88, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-15', day: 'Thursday', do: 3, event: null, count: 89, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-16', day: 'Friday', do: 4, event: null, count: 90, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-17', day: 'Saturday', do: null, event: 'Working Day - II Model Exam Question Paper Submission', count: 91, work: 1, hol: 0, sat: 1 },
    { date: '2026-10-18', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-19', day: 'Monday', do: null, event: 'Ayudha Pooja', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-20', day: 'Tuesday', do: null, event: 'Vijayadashami', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-21', day: 'Wednesday', do: 5, event: null, count: 92, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-22', day: 'Thursday', do: 6, event: 'II Model Exam Begins', count: 93, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-23', day: 'Friday', do: 1, event: null, count: 94, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-24', day: 'Saturday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-25', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-10-26', day: 'Monday', do: 2, event: null, count: 95, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-27', day: 'Tuesday', do: 3, event: 'World Day For Audio Visual Heritage', count: 96, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-28', day: 'Wednesday', do: 4, event: null, count: 97, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-29', day: 'Thursday', do: 5, event: null, count: 98, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-30', day: 'Friday', do: 6, event: 'II Model Exam Ends', count: 99, work: 1, hol: 0, sat: 0 },
    { date: '2026-10-31', day: 'Saturday', do: null, event: 'Working Day', count: 100, work: 1, hol: 0, sat: 1 },

    // NOVEMBER 2026
    { date: '2026-11-01', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-11-02', day: 'Monday', do: 1, event: null, count: 101, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-03', day: 'Tuesday', do: 2, event: 'II Model Exam Marks Submission', count: 102, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-04', day: 'Wednesday', do: 3, event: null, count: 103, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-05', day: 'Thursday', do: 4, event: null, count: 104, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-06', day: 'Friday', do: 5, event: null, count: 105, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-07', day: 'Saturday', do: null, event: 'Working Day', count: 106, work: 1, hol: 0, sat: 1 },
    { date: '2026-11-08', day: 'Sunday', do: null, event: 'Diwali', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-11-09', day: 'Monday', do: 6, event: null, count: 107, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-10', day: 'Tuesday', do: 1, event: 'World Science Day for Peace and Development', count: 108, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-11', day: 'Wednesday', do: 2, event: null, count: 109, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-12', day: 'Thursday', do: 3, event: null, count: 110, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-13', day: 'Friday', do: 4, event: null, count: 111, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-14', day: 'Saturday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-11-15', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-11-16', day: 'Monday', do: 5, event: null, count: 112, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-17', day: 'Tuesday', do: 6, event: null, count: 113, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-18', day: 'Wednesday', do: 1, event: null, count: 114, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-19', day: 'Thursday', do: 2, event: null, count: 115, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-20', day: 'Friday', do: 3, event: null, count: 116, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-21', day: 'Saturday', do: null, event: 'Working Day', count: 117, work: 1, hol: 0, sat: 1 },
    { date: '2026-11-22', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-11-23', day: 'Monday', do: 4, event: null, count: 118, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-24', day: 'Tuesday', do: 5, event: null, count: 119, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-25', day: 'Wednesday', do: 6, event: null, count: 120, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-26', day: 'Thursday', do: 1, event: null, count: 121, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-27', day: 'Friday', do: 2, event: null, count: 122, work: 1, hol: 0, sat: 0 },
    { date: '2026-11-28', day: 'Saturday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-11-29', day: 'Sunday', do: null, event: 'Holiday', count: null, work: 0, hol: 1, sat: 0 },
    { date: '2026-11-30', day: 'Monday', do: 3, event: null, count: 123, work: 1, hol: 0, sat: 0 },
  ];

  for (const c of rawCalendar) {
    db.run(
      `INSERT OR REPLACE INTO academic_calendar (calendar_date, day_name, day_order, event_name, day_count, is_working_day, is_holiday, is_working_saturday) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [c.date, c.day, c.do, c.event, c.count, c.work, c.hol, c.sat]
    );
  }
}

export function syncFbtTimetable(db: Database): void {
  // 1. Update timetable identity for FBT First Year
  db.run(
    `UPDATE timetable_identities 
     SET class_code = 'I B.Sc [Fin Tech]', 
         room_no = 'NLH10', 
         has_source_data = 1, 
         status_message = 'Source timetable verified. Room NLH10 preserved.', 
         department = 'Department of Computer Science (DSA, FinTech & M.Sc)'
     WHERE key = 'fbt_1'`
  );

  // 2. Ensure subjects exist
  const newSubjects = [
    { code: 'FIT', name: 'Fundamentals of Information Technology', dept: 'Department of Computer Science', lab: 0 },
    { code: 'DM', name: 'Discrete Mathematics', dept: 'Department of Mathematics', lab: 0 },
    { code: 'CLab', name: 'C Programming Laboratory', dept: 'Department of Computer Science', lab: 1 },
    { code: 'Men', name: 'Mentoring Hour', dept: 'Department of Computer Science', lab: 0 },
  ];
  for (const s of newSubjects) {
    db.run(
      `INSERT OR IGNORE INTO subjects (code, name, department, is_lab) VALUES (?, ?, ?, ?)`,
      [s.code, s.name, s.dept, s.lab]
    );
  }

  // 3. Ensure subject compatibility
  db.run(`INSERT OR IGNORE INTO subject_compatibility (subject_a, subject_b, compatibility_type, notes) VALUES
    ('C', 'CLab', 'Direct', 'Direct lab correlation'),
    ('DM', 'DMS', 'Direct', 'Discrete Mathematics variants'),
    ('FIT', 'OA', 'Related', 'Fundamentals of IT and Office Automation')
  `);

  // 4. Check if master_timetables has 36 entries for fbt_1
  const countRow = db.exec(`SELECT count(*) as count FROM master_timetables WHERE program_year_key = 'fbt_1'`);
  const count = countRow.length > 0 && countRow[0].values.length > 0 ? (countRow[0].values[0][0] as number) : 0;

  if (count < 36) {
    db.run(`DELETE FROM master_timetables WHERE program_year_key = 'fbt_1'`);

    // 36 verified periods from IMG-20261020-WA0005_1__b0c2e16a.jpg:
    // Class: I B.Sc [Fin Tech], Room: NLH10
    const fbtEntries = [
      // D.O. 1: C, FIT, PST, DM, TAM, ENG
      { do: 1, p: 1, sub: 'C', f: 2, lab: 0 },
      { do: 1, p: 2, sub: 'FIT', f: 3, lab: 0 },
      { do: 1, p: 3, sub: 'PST', f: 3, lab: 0 },
      { do: 1, p: 4, sub: 'DM', f: 7, lab: 0 },
      { do: 1, p: 5, sub: 'TAM', f: 8, lab: 0 },
      { do: 1, p: 6, sub: 'ENG', f: 8, lab: 0 },

      // D.O. 2: ENG, TAM, T&P, VAC 1, DM, C
      { do: 2, p: 1, sub: 'ENG', f: 8, lab: 0 },
      { do: 2, p: 2, sub: 'TAM', f: 8, lab: 0 },
      { do: 2, p: 3, sub: 'T&P', f: null, lab: 0 },
      { do: 2, p: 4, sub: 'VAC 1', f: null, lab: 0 },
      { do: 2, p: 5, sub: 'DM', f: 7, lab: 0 },
      { do: 2, p: 6, sub: 'C', f: 2, lab: 0 },

      // D.O. 3: ENG, TAM, C Lab, C Lab, DM, FIT
      { do: 3, p: 1, sub: 'ENG', f: 8, lab: 0 },
      { do: 3, p: 2, sub: 'TAM', f: 8, lab: 0 },
      { do: 3, p: 3, sub: 'C Lab', f: 2, lab: 1 },
      { do: 3, p: 4, sub: 'C Lab', f: 2, lab: 1 },
      { do: 3, p: 5, sub: 'DM', f: 7, lab: 0 },
      { do: 3, p: 6, sub: 'FIT', f: 3, lab: 0 },

      // D.O. 4: DM, TAM, ENG, PST, C, Men
      { do: 4, p: 1, sub: 'DM', f: 7, lab: 0 },
      { do: 4, p: 2, sub: 'TAM', f: 8, lab: 0 },
      { do: 4, p: 3, sub: 'ENG', f: 8, lab: 0 },
      { do: 4, p: 4, sub: 'PST', f: 3, lab: 0 },
      { do: 4, p: 5, sub: 'C', f: 2, lab: 0 },
      { do: 4, p: 6, sub: 'Men', f: 3, lab: 0 },

      // D.O. 5: TAM, ENG, C, PeD, C Lab, C Lab
      { do: 5, p: 1, sub: 'TAM', f: 8, lab: 0 },
      { do: 5, p: 2, sub: 'ENG', f: 8, lab: 0 },
      { do: 5, p: 3, sub: 'C', f: 2, lab: 0 },
      { do: 5, p: 4, sub: 'PeD', f: null, lab: 0 },
      { do: 5, p: 5, sub: 'C Lab', f: 2, lab: 1 },
      { do: 5, p: 6, sub: 'C Lab', f: 2, lab: 1 },

      // D.O. 6: C, TAM, CLab, C, ENG, VAC 2
      { do: 6, p: 1, sub: 'C', f: 2, lab: 0 },
      { do: 6, p: 2, sub: 'TAM', f: 8, lab: 0 },
      { do: 6, p: 3, sub: 'CLab', f: 2, lab: 1 },
      { do: 6, p: 4, sub: 'C', f: 2, lab: 0 },
      { do: 6, p: 5, sub: 'ENG', f: 8, lab: 0 },
      { do: 6, p: 6, sub: 'VAC 2', f: null, lab: 0 },
    ];

    for (const e of fbtEntries) {
      db.run(
        `INSERT INTO master_timetables (program_year_key, day_order, period_num, subject_code, faculty_id, room_no, is_lab, raw_entry) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['fbt_1', e.do, e.p, e.sub, e.f, 'NLH10', e.lab, e.sub]
      );
    }

    db.run(
      `INSERT INTO timetable_versions (program_year_key, version_num, change_summary, changed_by) VALUES (?, ?, ?, ?)`,
      ['fbt_1', 2, 'Imported verified source timetable for I B.Sc [Fin Tech], Room NLH10 from official college document.', 'admin']
    );

    saveDb();
  }
}
