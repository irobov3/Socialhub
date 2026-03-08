const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const Database = require('better-sqlite3');
const fs = require('fs');

const USER_DATA = app.getPath('userData');
const DB_PATH = path.join(USER_DATA, 'socialhub.db');

let db;
let win;

// ── DATABASE SETUP ──────────────────────────────────────────────
function initDB() {
  db = new Database(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      handle TEXT NOT NULL,
      name TEXT,
      access_token TEXT,
      access_secret TEXT,
      client_id TEXT,
      client_secret TEXT,
      extra_data TEXT,
      status TEXT DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content TEXT NOT NULL,
      media_path TEXT,
      status TEXT DEFAULT 'draft',
      scheduled_at DATETIME,
      published_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS post_targets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER,
      account_id INTEGER,
      status TEXT DEFAULT 'pending',
      result TEXT,
      platform_post_id TEXT,
      error TEXT,
      FOREIGN KEY(post_id) REFERENCES posts(id),
      FOREIGN KEY(account_id) REFERENCES accounts(id)
    );

    CREATE TABLE IF NOT EXISTS abuse_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      profile_url TEXT NOT NULL,
      profile_handle TEXT,
      report_type TEXT NOT NULL,
      description TEXT NOT NULL,
      evidence_url TEXT,
      status TEXT DEFAULT 'pending',
      submitted_via TEXT,
      platform_report_id TEXT,
      reported_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);
}

// ── WINDOW ──────────────────────────────────────────────────────
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 600,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
  });
  win.loadFile('index.html');
}

app.whenReady().then(() => {
  initDB();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ── IPC HANDLERS ────────────────────────────────────────────────

// ACCOUNTS
ipcMain.handle('accounts:list', () => db.prepare('SELECT * FROM accounts ORDER BY platform, name').all());
ipcMain.handle('accounts:add', (_, data) => {
  const stmt = db.prepare(`INSERT INTO accounts (platform, handle, name, access_token, access_secret, client_id, client_secret, extra_data, status)
    VALUES (@platform, @handle, @name, @access_token, @access_secret, @client_id, @client_secret, @extra_data, 'active')`);
  const r = stmt.run(data);
  return db.prepare('SELECT * FROM accounts WHERE id = ?').get(r.lastInsertRowid);
});
ipcMain.handle('accounts:delete', (_, id) => db.prepare('DELETE FROM accounts WHERE id = ?').run(id));
ipcMain.handle('accounts:update-status', (_, { id, status }) => db.prepare('UPDATE accounts SET status=? WHERE id=?').run(status, id));

// POSTS
ipcMain.handle('posts:list', () => {
  const posts = db.prepare('SELECT * FROM posts ORDER BY created_at DESC').all();
  return posts.map(p => ({
    ...p,
    targets: db.prepare(`
      SELECT pt.*, a.platform, a.handle, a.name 
      FROM post_targets pt JOIN accounts a ON a.id = pt.account_id 
      WHERE pt.post_id = ?`).all(p.id)
  }));
});
ipcMain.handle('posts:create', (_, { content, media_path, scheduled_at, account_ids }) => {
  const status = scheduled_at ? 'scheduled' : 'draft';
  const r = db.prepare('INSERT INTO posts (content, media_path, status, scheduled_at) VALUES (?,?,?,?)').run(content, media_path || null, status, scheduled_at || null);
  const postId = r.lastInsertRowid;
  for (const aid of account_ids) {
    db.prepare('INSERT INTO post_targets (post_id, account_id) VALUES (?,?)').run(postId, aid);
  }
  return postId;
});

// PUBLISH (real API calls)
ipcMain.handle('posts:publish', async (_, postId) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);
  const targets = db.prepare(`
    SELECT pt.id as target_id, a.* 
    FROM post_targets pt JOIN accounts a ON a.id = pt.account_id 
    WHERE pt.post_id = ? AND pt.status = 'pending'`).all(postId);

  const results = [];
  for (const t of targets) {
    let result = { target_id: t.target_id, platform: t.platform, handle: t.handle, success: false, error: null };
    try {
      if (t.platform === 'twitter') result = await publishTwitter(t, post, result);
      else if (t.platform === 'facebook') result = await publishFacebook(t, post, result);
      else if (t.platform === 'instagram') result = await publishInstagram(t, post, result);
      db.prepare('UPDATE post_targets SET status=?, result=? WHERE id=?').run('published', 'ok', t.target_id);
    } catch (e) {
      result.error = e.message;
      db.prepare('UPDATE post_targets SET status=?, error=? WHERE id=?').run('failed', e.message, t.target_id);
    }
    results.push(result);
  }
  const allOk = results.every(r => r.success);
  db.prepare('UPDATE posts SET status=?, published_at=CURRENT_TIMESTAMP WHERE id=?').run(allOk ? 'published' : 'partial', postId);
  return results;
});

// ── PLATFORM PUBLISH HELPERS ────────────────────────────────────
async function publishTwitter(account, post, result) {
  const { TwitterApi } = require('twitter-api-v2');
  const client = new TwitterApi({
    appKey: account.client_id,
    appSecret: account.client_secret,
    accessToken: account.access_token,
    accessSecret: account.access_secret,
  });
  const tweet = await client.v2.tweet(post.content);
  result.success = true;
  result.platform_post_id = tweet.data.id;
  return result;
}

async function publishFacebook(account, post, result) {
  const axios = require('axios');
  const extra = account.extra_data ? JSON.parse(account.extra_data) : {};
  const pageId = extra.page_id;
  const res = await axios.post(`https://graph.facebook.com/v19.0/${pageId}/feed`, {
    message: post.content,
    access_token: account.access_token,
  });
  result.success = true;
  result.platform_post_id = res.data.id;
  return result;
}

async function publishInstagram(account, post, result) {
  // Instagram requires media. Text-only not supported by Graph API.
  // Requires image URL or upload flow.
  const axios = require('axios');
  const extra = account.extra_data ? JSON.parse(account.extra_data) : {};
  const igUserId = extra.ig_user_id;
  if (!extra.image_url && !post.media_path) throw new Error('Instagram requires an image or video');
  // Step 1: create container
  const container = await axios.post(`https://graph.facebook.com/v19.0/${igUserId}/media`, {
    image_url: extra.image_url,
    caption: post.content,
    access_token: account.access_token,
  });
  // Step 2: publish
  const pub = await axios.post(`https://graph.facebook.com/v19.0/${igUserId}/media_publish`, {
    creation_id: container.data.id,
    access_token: account.access_token,
  });
  result.success = true;
  result.platform_post_id = pub.data.id;
  return result;
}

// ABUSE REPORTS
ipcMain.handle('reports:list', () => db.prepare('SELECT * FROM abuse_reports ORDER BY reported_at DESC').all());
ipcMain.handle('reports:add', (_, data) => {
  const r = db.prepare(`INSERT INTO abuse_reports 
    (platform, profile_url, profile_handle, report_type, description, evidence_url, status, submitted_via)
    VALUES (@platform, @profile_url, @profile_handle, @report_type, @description, @evidence_url, 'pending', 'manual')
  `).run(data);
  return db.prepare('SELECT * FROM abuse_reports WHERE id = ?').get(r.lastInsertRowid);
});
ipcMain.handle('reports:update-status', (_, { id, status }) => {
  db.prepare('UPDATE abuse_reports SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(status, id);
  return db.prepare('SELECT * FROM abuse_reports WHERE id=?').get(id);
});
ipcMain.handle('reports:delete', (_, id) => db.prepare('DELETE FROM abuse_reports WHERE id=?').run(id));

// Open platform report URL in browser
ipcMain.handle('reports:open-platform-url', (_, { platform, profile_url }) => {
  const urls = {
    twitter: `https://help.twitter.com/forms/abusiveuser`,
    instagram: `https://help.instagram.com/contact/383679321740945`,
    facebook: `https://www.facebook.com/help/reportlinks`,
  };
  shell.openExternal(urls[platform] || profile_url);
});

// SETTINGS
ipcMain.handle('settings:get', (_, key) => {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return r ? JSON.parse(r.value) : null;
});
ipcMain.handle('settings:set', (_, { key, value }) => {
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?,?)').run(key, JSON.stringify(value));
});
ipcMain.handle('app:open-external', (_, url) => shell.openExternal(url));
