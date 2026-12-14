// seed.js — Seeds the database with the exact records from PDF §12
let bcrypt;
try { bcrypt = require('bcrypt'); } catch { bcrypt = require('bcryptjs'); }
const db = require('./db');

const hash = (pw) => bcrypt.hashSync(pw, 10);

const seedAll = db.transaction(() => {
  db.exec(`
    DELETE FROM comments;
    DELETE FROM votes;
    DELETE FROM ideas;
    DELETE FROM users;
    DELETE FROM sqlite_sequence WHERE name IN ('users', 'ideas', 'votes', 'comments');
  `);

  const insertUser = db.prepare(`
    INSERT INTO users (id, username, email, password_hash, full_name, bio, avatar_url, role)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // PDF §4 & §12: One owner account + member accounts
  insertUser.run(1, 'admin', 'admin@ideahub.local', hash('admin123'), 'Application Owner', 'Reviews and curates community ideas.', null, 'admin');
  insertUser.run(2, 'ahmed', 'ahmed@example.com', hash('ahmed123'), 'Ahmed', 'Club member interested in hackathons and audio.', null, 'member');
  insertUser.run(3, 'sara', 'sara@example.com', hash('sara123'), 'Sara', 'Open-source and Linux enthusiast.', null, 'member');

  const insertIdea = db.prepare(`
    INSERT INTO ideas (
      id, user_id, title, description, category, status,
      is_featured, rejection_reason, created_at, published_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, datetime('now'))
  `);

  // PDF §12: Monthly Hackathon (Approved), Linux Workshop (Pending), Tech Podcast (Rejected)
  insertIdea.run(
    1, 2, 'Monthly Hackathon',
    'A monthly weekend hackathon where club members team up to design and ship creative projects.',
    'event', 'approved', 0, null, datetimeNowMinusDays(2)
  );

  insertIdea.run(
    2, 3, 'Linux Workshop',
    'A beginner-friendly hands-on session covering the Linux terminal, permissions, and shell scripting.',
    'project', 'pending', 0, null, null
  );

  insertIdea.run(
    3, 2, 'Tech Podcast',
    'A weekly club podcast interviewing students and alumni about software projects.',
    'improvement', 'rejected', 0,
    'Please include episode format, recording equipment plan, and publishing schedule before resubmitting.',
    null
  );

  const insertVote = db.prepare(`INSERT INTO votes (id, user_id, idea_id) VALUES (?, ?, ?)`);
  insertVote.run(1, 2, 1); // ahmed -> Monthly Hackathon
  insertVote.run(2, 3, 1); // sara  -> Monthly Hackathon

  const insertComment = db.prepare(`INSERT INTO comments (id, user_id, idea_id, content) VALUES (?, ?, ?, ?)`);
  insertComment.run(1, 3, 1, 'Great idea!'); // sara
  insertComment.run(2, 2, 1, 'Thank you!');  // ahmed
});

function datetimeNowMinusDays(days) {
  const d = new Date(Date.now() - days * 86400 * 1000);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

seedAll();

console.log('Database seeded successfully:');
console.log('  Admin : admin@ideahub.local / admin123');
console.log('  Member: ahmed@example.com   / ahmed123');
console.log('  Member: sara@example.com    / sara123');