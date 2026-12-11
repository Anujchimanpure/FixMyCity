const { openDatabase, withTransaction } = require('./database');
const { hashPassword, generateId } = require('../utils/crypto');
const { getConfig } = require('../config');

const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();

function seedDatabase(db, { force = false } = {}) {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0 && !force) {
    return { seeded: false, reason: 'Database already populated' };
  }

  return withTransaction(db, () => {
    if (force) {
      db.exec(`
        DELETE FROM activity_logs;
        DELETE FROM notifications;
        DELETE FROM status_history;
        DELETE FROM comments;
        DELETE FROM upvotes;
        DELETE FROM issues;
        DELETE FROM users;
      `);
    }

    const demoPasswordHash = hashPassword('password123');
    const users = [
      { id: 'u_admin', name: 'Municipal Admin', email: 'admin@civic.test', role: 'admin', created_at: hoursAgo(720) },
      { id: 'u_cit', name: 'Demo Citizen', email: 'citizen@civic.test', role: 'citizen', created_at: hoursAgo(600) },
      { id: 'u_ria', name: 'Ria Deshmukh', email: 'ria@civic.test', role: 'citizen', created_at: hoursAgo(500) },
      { id: 'u_x1', name: 'Aarav Kulkarni', email: 'aarav@civic.test', role: 'citizen', created_at: hoursAgo(480) },
      { id: 'u_x2', name: 'Sneha Joshi', email: 'sneha@civic.test', role: 'citizen', created_at: hoursAgo(460) },
      { id: 'u_x3', name: 'Prashant Shinde', email: 'prashant@civic.test', role: 'citizen', created_at: hoursAgo(440) },
      { id: 'u_x4', name: 'Meera Pawar', email: 'meera@civic.test', role: 'citizen', created_at: hoursAgo(420) },
    ];

    const insertUser = db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const u of users) {
      insertUser.run(u.id, u.name, u.email, demoPasswordHash, u.role, u.created_at);
    }

    const sampleIssues = [
      {
        id: 'i_savedi_01',
        seq_num: 1,
        tracking_code: 'FMC-2026-0001',
        title: 'Deep pothole near Savedi Pipeline Road',
        description: 'Two-wheelers swerve to avoid it; water collects during rain.',
        category: 'Pothole',
        severity: 'High',
        status: 'Reported',
        department: '',
        address: 'Pipeline Road, Savedi, Ahilyanagar',
        ward: 'Savedi',
        lat: 19.1170,
        lng: 74.7330,
        is_anonymous: 0,
        reported_by_id: 'u_ria',
        upvotes: ['u_ria', 'u_cit', 'u_x1', 'u_x2', 'u_x3'],
        hours: 30,
        comments: [
          { id: 'c_1', user_id: 'u_cit', text: 'Nearly fell off my bike here yesterday. Please prioritise.', hours: 20 },
        ],
      },
      {
        id: 'i_delhi_02',
        seq_num: 2,
        tracking_code: 'FMC-2026-0002',
        title: 'Garbage not collected outside Delhi Gate',
        description: 'Overflowing municipal bins outside the vegetable market.',
        category: 'Garbage',
        severity: 'Medium',
        status: 'Acknowledged',
        department: 'Sanitation',
        address: 'Delhi Gate, Ahilyanagar',
        ward: 'Delhi Gate',
        lat: 19.1022,
        lng: 74.7410,
        is_anonymous: 1,
        reported_by_id: 'u_cit',
        upvotes: ['u_cit', 'u_x1'],
        hours: 70,
        comments: [],
      },
      {
        id: 'i_gulmohar_03',
        seq_num: 3,
        tracking_code: 'FMC-2026-0003',
        title: 'Streetlight out on Gulmohar Road',
        description: 'Whole stretch is dark after 7pm — unsafe for pedestrians.',
        category: 'Streetlight',
        severity: 'High',
        status: 'In Progress',
        department: 'Electrical',
        address: 'Gulmohar Road, Ahilyanagar',
        ward: 'Gulmohar Road',
        lat: 19.1115,
        lng: 74.7445,
        is_anonymous: 0,
        reported_by_id: 'u_ria',
        upvotes: ['u_ria'],
        hours: 120,
        comments: [
          { id: 'c_2', user_id: 'u_admin', text: 'Crew scheduled for Thursday evening. Replacement lamp ordered.', hours: 30 },
        ],
      },
      {
        id: 'i_station_04',
        seq_num: 4,
        tracking_code: 'FMC-2026-0004',
        title: 'Water pipe leaking onto road near Station',
        description: 'Constant leak for days, wasting municipal drinking water.',
        category: 'Water Leakage',
        severity: 'Critical',
        status: 'Resolved',
        department: 'Water Supply',
        address: 'Station Road, Ahilyanagar',
        ward: 'Station Road',
        lat: 19.0880,
        lng: 74.7405,
        is_anonymous: 0,
        reported_by_id: 'u_cit',
        upvotes: ['u_x1', 'u_x2'],
        hours: 200,
        resolved_hours: 100,
        comments: [],
      },
      {
        id: 'i_maliwada_05',
        seq_num: 5,
        tracking_code: 'FMC-2026-0005',
        title: 'Pothole cluster at Maliwada bus stop',
        description: 'ST buses slow down sharply; risk of accidents during rush hour.',
        category: 'Pothole',
        severity: 'High',
        status: 'Reported',
        department: '',
        address: 'Maliwada, Ahilyanagar',
        ward: 'Maliwada',
        lat: 19.0945,
        lng: 74.7350,
        is_anonymous: 0,
        reported_by_id: 'u_ria',
        upvotes: ['u_x1', 'u_x2', 'u_x3', 'u_x4'],
        hours: 12,
        comments: [],
      },
      {
        id: 'i_tophkhana_06',
        seq_num: 6,
        tracking_code: 'FMC-2026-0006',
        title: 'Drain overflow near Tophkhana Chowk',
        description: 'Sewage water backing up onto the street.',
        category: 'Water Leakage',
        severity: 'Medium',
        status: 'Acknowledged',
        department: 'Water Supply',
        address: 'Tophkhana, Ahilyanagar',
        ward: 'Tophkhana',
        lat: 19.0985,
        lng: 74.7430,
        is_anonymous: 0,
        reported_by_id: 'u_cit',
        upvotes: [],
        hours: 40,
        comments: [],
      },
    ];

    const insertIssue = db.prepare(`
      INSERT INTO issues (
        id, seq_num, tracking_code, title, description, category, severity, status,
        department, address, ward, lat, lng, image_url, resolved_image_url, is_anonymous,
        reported_by_id, created_at, updated_at, resolved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)
    `);
    const insertUpvote = db.prepare('INSERT INTO upvotes (issue_id, user_id, created_at) VALUES (?, ?, ?)');
    const insertComment = db.prepare('INSERT INTO comments (id, issue_id, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)');
    const insertHistory = db.prepare(
      'INSERT INTO status_history (id, issue_id, status, note, department, changed_by_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const insertNotif = db.prepare(
      'INSERT INTO notifications (id, user_id, issue_id, message, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)'
    );

    for (const item of sampleIssues) {
      const createdAt = hoursAgo(item.hours);
      const updatedAt = item.status === 'Reported' ? createdAt : hoursAgo(item.resolved_hours ?? item.hours / 2);
      const resolvedAt = item.status === 'Resolved' ? updatedAt : null;

      insertIssue.run(
        item.id, item.seq_num, item.tracking_code, item.title, item.description,
        item.category, item.severity, item.status, item.department, item.address,
        item.ward, item.lat, item.lng, item.is_anonymous, item.reported_by_id,
        createdAt, updatedAt, resolvedAt
      );

      for (const uid of item.upvotes) {
        insertUpvote.run(item.id, uid, createdAt);
      }

      insertHistory.run(generateId('h'), item.id, 'Reported', null, null, item.reported_by_id, createdAt);
      if (item.status !== 'Reported') {
        insertHistory.run(
          generateId('h'),
          item.id,
          item.status,
          item.status === 'Resolved' ? 'Pipeline repaired and tested.' : null,
          item.department || null,
          'u_admin',
          updatedAt
        );
      }

      for (const c of item.comments) {
        insertComment.run(c.id, item.id, c.user_id, c.text, hoursAgo(c.hours));
      }
    }

    // Seed initial helpful notification for Demo Citizen
    insertNotif.run(
      generateId('n'),
      'u_cit',
      'i_station_04',
      'Issue "Water pipe leaking onto road near Station" (FMC-2026-0004) is now: Resolved',
      hoursAgo(100)
    );

    db.prepare(
      'INSERT INTO activity_logs (id, actor_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(generateId('log'), 'u_admin', 'SEED_DATABASE', 'system', 'ahilyanagar', 'Initial Ahilyanagar sample dataset seeded', new Date().toISOString());

    return { seeded: true, count: sampleIssues.length };
  });
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  const config = getConfig();
  const db = openDatabase(config.dbPath);
  const res = seedDatabase(db, { force });
  console.log('Seed result:', res);
  db.close();
}

module.exports = { seedDatabase };
