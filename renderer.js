// ── STATE ──────────────────────────────────────────────────────
let state = { page: 'dashboard', accounts: [], posts: [], reports: [] };
const $ = id => document.getElementById(id);
const content = () => $('content');

// ── INIT ───────────────────────────────────────────────────────
async function init() {
  await loadAll();
  navigate('dashboard');
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.page));
  });
}

async function loadAll() {
  state.accounts = await window.api.accounts.list();
  state.posts = await window.api.posts.list();
  state.reports = await window.api.reports.list();
  updateSidebarFooter();
  updateReportBadge();
}

function updateSidebarFooter() {
  const total = state.accounts.length;
  const active = state.accounts.filter(a => a.status === 'active').length;
  $('sidebar-footer').textContent = `${active} / ${total} accounts active`;
}

function updateReportBadge() {
  const pending = state.reports.filter(r => r.status === 'pending').length;
  const badge = $('report-badge');
  if (pending > 0) { badge.textContent = pending; badge.style.display = ''; }
  else badge.style.display = 'none';
}

function navigate(page) {
  state.page = page;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  const titles = {
    dashboard: ['Dashboard', 'Overview of all accounts and activity'],
    publish: ['Publish Post', 'Broadcast to multiple accounts in one click'],
    accounts: ['Accounts', 'Manage all connected social media accounts'],
    posts: ['Post History', 'All published, scheduled, and draft posts'],
    reports: ['Report Abuse', 'Track and file reports for abusive profiles & fake news'],
    'api-setup': ['API Setup Guide', 'Connect your platform credentials'],
  };
  const [title, sub] = titles[page] || ['', ''];
  $('page-title').textContent = title;
  $('page-sub').textContent = sub;
  $('topbar-actions').innerHTML = '';

  if (page === 'dashboard') renderDashboard();
  else if (page === 'publish') renderPublish();
  else if (page === 'accounts') renderAccounts();
  else if (page === 'posts') renderPosts();
  else if (page === 'reports') renderReports();
  else if (page === 'api-setup') renderApiSetup();
}

// ── HELPERS ────────────────────────────────────────────────────
function platformPill(p) {
  const map = { instagram: ['pill-ig', '📸 Instagram'], facebook: ['pill-fb', '👥 Facebook'], twitter: ['pill-tw', '🐦 Twitter'] };
  const [cls, label] = map[p] || ['', p];
  return `<span class="pill ${cls}">${label}</span>`;
}
function statusPill(s) {
  const cls = { pending: 'pill-pending', submitted: 'pill-submitted', resolved: 'pill-resolved', escalated: 'pill-escalated', dismissed: 'pill-dismissed' }[s] || '';
  return `<span class="pill ${cls}">${s}</span>`;
}
function fmtDate(d) { if (!d) return '—'; return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
function showAlert(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `alert alert-${type}`;
  el.innerHTML = (type === 'success' ? '✅ ' : type === 'error' ? '❌ ' : 'ℹ️ ') + msg;
  content().prepend(el);
  setTimeout(() => el.remove(), 4000);
}

// ── DASHBOARD ──────────────────────────────────────────────────
function renderDashboard() {
  const a = state.accounts, p = state.posts, r = state.reports;
  const byPlatform = ['instagram', 'facebook', 'twitter'].map(pl => ({
    pl, count: a.filter(x => x.platform === pl).length,
    label: { instagram: '📸 Instagram', facebook: '👥 Facebook', twitter: '🐦 Twitter' }[pl]
  }));
  const pendingReports = r.filter(x => x.status === 'pending').length;

  content().innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-val" style="color:#6366f1">${a.length}</div><div class="stat-label">Total Accounts</div></div>
      <div class="stat-card"><div class="stat-val" style="color:#0ea5e9">${p.length}</div><div class="stat-label">Total Posts</div></div>
      <div class="stat-card"><div class="stat-val" style="color:#f59e0b">${r.length}</div><div class="stat-label">Abuse Reports</div></div>
      <div class="stat-card"><div class="stat-val" style="color:#ef4444">${pendingReports}</div><div class="stat-label">Reports Pending</div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <div class="card">
        <div class="card-title">Accounts by Platform</div>
        ${byPlatform.map(({ pl, count, label }) => `
          <div style="margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="font-size:13px">${label}</span><span style="font-size:12px;color:#64748b">${count} accounts</span></div>
            <div style="background:#0f172a;border-radius:99px;height:6px"><div style="width:${a.length ? Math.round(count/a.length*100) : 0}%;background:${pl==='instagram'?'#E1306C':pl==='facebook'?'#1877F2':'#1DA1F2'};border-radius:99px;height:6px;transition:width 0.5s"></div></div>
          </div>`).join('')}
        ${a.length === 0 ? '<p style="color:#475569;font-size:13px">No accounts added yet. <a href="#" style="color:#6366f1" onclick="navigate(\'accounts\');return false">Add your first account →</a></p>' : ''}
      </div>
      <div class="card">
        <div class="card-title">Recent Abuse Reports</div>
        ${r.slice(0, 5).map(rep => `
          <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #1e293b">
            <div style="font-size:18px">${rep.report_type==='abusive'?'🚨':rep.report_type==='fake_news'?'📰':rep.report_type==='impersonation'?'🎭':'⚠️'}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${rep.profile_handle || rep.profile_url}</div>
              <div style="font-size:11px;color:#64748b">${platformPill(rep.platform)} ${statusPill(rep.status)}</div>
            </div>
            <div style="font-size:11px;color:#475569">${fmtDate(rep.reported_at)}</div>
          </div>`).join('') || '<div class="empty"><div class="e-icon">⚑</div><p>No reports yet</p></div>'}
      </div>
    </div>`;
}

// ── PUBLISH ────────────────────────────────────────────────────
function renderPublish() {
  const platforms = ['instagram', 'facebook', 'twitter'];
  let selectedAccountIds = new Set();
  let selectedPlatforms = new Set();

  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-primary';
  addBtn.textContent = '⚡ Publish Now';
  $('topbar-actions').appendChild(addBtn);

  content().innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 320px;gap:20px">
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="card">
          <div class="card-title">Compose Post</div>
          <textarea id="post-content" placeholder="Write your post here... Use #hashtags and @mentions" style="width:100%;min-height:140px;resize:vertical"></textarea>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
            <span id="char-count" style="font-size:12px;color:#475569">0 / 280</span>
            <div style="display:flex;gap:8px">
              <select id="schedule-type" style="padding:6px 10px;font-size:12px">
                <option value="now">📤 Post Now</option>
                <option value="schedule">🕐 Schedule</option>
                <option value="draft">📝 Save Draft</option>
              </select>
              <input type="datetime-local" id="schedule-time" style="display:none;padding:6px 10px;font-size:12px" />
            </div>
          </div>
        </div>
        <div class="card" id="publish-result-card" style="display:none">
          <div class="card-title">Publish Results</div>
          <div id="publish-results"></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card">
          <div class="card-title">Platforms</div>
          <div style="display:flex;flex-direction:column;gap:8px" id="platform-toggles">
            ${platforms.map(p => `
              <div class="type-opt" data-platform="${p}" id="ptog-${p}" style="display:flex;align-items:center;gap:10px;text-align:left">
                <span style="font-size:18px">${p==='instagram'?'📸':p==='facebook'?'👥':'🐦'}</span>
                <span style="font-size:13px;font-weight:600;color:#cbd5e1">${p==='instagram'?'Instagram':p==='facebook'?'Facebook':'Twitter / X'}</span>
                <span style="margin-left:auto;font-size:11px;color:#64748b">${state.accounts.filter(a=>a.platform===p).length} accs</span>
              </div>`).join('')}
          </div>
        </div>
        <div class="card" style="max-height:300px;overflow-y:auto">
          <div class="card-title" style="display:flex;justify-content:space-between;align-items:center">
            Accounts
            <button class="btn btn-ghost btn-sm" id="select-all-btn">Select All</button>
          </div>
          <div id="account-list">
            <div style="color:#475569;font-size:13px;text-align:center;padding:20px 0">Select a platform first</div>
          </div>
        </div>
        <div class="card" style="text-align:center">
          <div id="selected-summary" style="font-size:13px;color:#64748b;margin-bottom:12px">No accounts selected</div>
          <button id="do-publish-btn" class="btn btn-primary" style="width:100%;padding:12px;font-size:14px;opacity:0.5" disabled>⚡ Publish Now</button>
        </div>
      </div>
    </div>`;

  const textarea = $('post-content');
  const scheduleType = $('schedule-type');
  const scheduleTime = $('schedule-time');
  const doPublishBtn = $('do-publish-btn');

  textarea.addEventListener('input', () => {
    const len = textarea.value.length;
    $('char-count').textContent = `${len} / 280`;
    $('char-count').style.color = len > 250 ? '#ef4444' : '#475569';
    checkReady();
  });

  scheduleType.addEventListener('change', () => {
    scheduleTime.style.display = scheduleType.value === 'schedule' ? '' : 'none';
    doPublishBtn.textContent = scheduleType.value === 'now' ? '⚡ Publish Now' : scheduleType.value === 'schedule' ? '🕐 Schedule Post' : '📝 Save Draft';
  });

  document.querySelectorAll('[data-platform]').forEach(el => {
    el.addEventListener('click', () => {
      const p = el.dataset.platform;
      if (selectedPlatforms.has(p)) { selectedPlatforms.delete(p); el.classList.remove('selected'); }
      else { selectedPlatforms.add(p); el.classList.add('selected'); }
      renderAccountList();
    });
  });

  $('select-all-btn').addEventListener('click', () => {
    const visible = state.accounts.filter(a => selectedPlatforms.has(a.platform) && a.status === 'active');
    if (visible.every(a => selectedAccountIds.has(a.id))) visible.forEach(a => selectedAccountIds.delete(a.id));
    else visible.forEach(a => selectedAccountIds.add(a.id));
    renderAccountList();
  });

  function renderAccountList() {
    const visible = state.accounts.filter(a => selectedPlatforms.has(a.platform));
    if (visible.length === 0) {
      $('account-list').innerHTML = '<div style="color:#475569;font-size:13px;text-align:center;padding:20px 0">Select a platform first</div>';
      return;
    }
    $('account-list').innerHTML = visible.map(a => `
      <div class="type-opt ${selectedAccountIds.has(a.id) ? 'selected' : ''}" data-aid="${a.id}"
        style="display:flex;align-items:center;gap:10px;text-align:left;margin-bottom:6px;${a.status!=='active'?'opacity:0.4':''}" ${a.status!=='active'?'data-disabled="true"':''}>
        <div style="width:32px;height:32px;border-radius:50%;background:${a.platform==='instagram'?'#E1306C':a.platform==='facebook'?'#1877F2':'#1DA1F2'};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0">${a.name?a.name[0].toUpperCase():'?'}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.handle}</div>
          <div style="font-size:10px;color:#475569">${a.name || ''} ${a.status !== 'active' ? '• Paused' : ''}</div>
        </div>
        <div style="width:14px;height:14px;border-radius:3px;border:2px solid ${selectedAccountIds.has(a.id)?'#6366f1':'#334155'};background:${selectedAccountIds.has(a.id)?'#6366f1':'transparent'};display:flex;align-items:center;justify-content:center;font-size:10px;flex-shrink:0">${selectedAccountIds.has(a.id)?'✓':''}</div>
      </div>`).join('');

    document.querySelectorAll('[data-aid]').forEach(el => {
      if (el.dataset.disabled) return;
      el.addEventListener('click', () => {
        const id = parseInt(el.dataset.aid);
        if (selectedAccountIds.has(id)) selectedAccountIds.delete(id);
        else selectedAccountIds.add(id);
        renderAccountList();
        checkReady();
      });
    });
    checkReady();
  }

  function checkReady() {
    const ready = textarea.value.trim().length > 0 && selectedAccountIds.size > 0;
    doPublishBtn.disabled = !ready;
    doPublishBtn.style.opacity = ready ? '1' : '0.5';
    $('selected-summary').textContent = selectedAccountIds.size > 0
      ? `${selectedAccountIds.size} account${selectedAccountIds.size > 1 ? 's' : ''} selected`
      : 'No accounts selected';
  }

  doPublishBtn.addEventListener('click', async () => {
    const content_text = textarea.value.trim();
    if (!content_text || selectedAccountIds.size === 0) return;
    doPublishBtn.disabled = true;
    doPublishBtn.textContent = 'Publishing...';
    try {
      const scheduled_at = scheduleType.value === 'schedule' ? scheduleTime.value : null;
      const postId = await window.api.posts.create({
        content: content_text,
        scheduled_at,
        account_ids: Array.from(selectedAccountIds),
      });
      if (scheduleType.value === 'now') {
        const results = await window.api.posts.publish(postId);
        const ok = results.filter(r => r.success).length;
        const fail = results.filter(r => !r.success).length;
        $('publish-result-card').style.display = '';
        $('publish-results').innerHTML = results.map(r => `
          <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #0f172a">
            <span>${r.success ? '✅' : '❌'}</span>
            ${platformPill(r.platform)}
            <span style="font-size:13px">${r.handle}</span>
            ${r.error ? `<span style="font-size:11px;color:#ef4444;margin-left:auto">${r.error}</span>` : '<span style="font-size:11px;color:#22c55e;margin-left:auto">Published</span>'}
          </div>`).join('');
        showAlert(`Posted to ${ok} accounts. ${fail > 0 ? fail + ' failed.' : ''}`, ok > 0 ? 'success' : 'error');
      } else {
        showAlert(scheduleType.value === 'schedule' ? 'Post scheduled!' : 'Draft saved!');
      }
      await loadAll();
      textarea.value = '';
      selectedAccountIds.clear();
      selectedPlatforms.clear();
      document.querySelectorAll('[data-platform]').forEach(e => e.classList.remove('selected'));
      renderAccountList();
      checkReady();
    } catch (e) {
      showAlert('Error: ' + e.message, 'error');
    }
    doPublishBtn.disabled = false;
    doPublishBtn.textContent = '⚡ Publish Now';
  });
}

// ── ACCOUNTS ──────────────────────────────────────────────────
function renderAccounts() {
  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-primary';
  addBtn.textContent = '+ Add Account';
  addBtn.onclick = () => showAddAccountModal();
  $('topbar-actions').appendChild(addBtn);

  function render() {
    content().innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px">
        ${state.accounts.map(a => `
          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;align-items:center;gap:12px">
              <div style="width:44px;height:44px;border-radius:50%;background:${a.platform==='instagram'?'#E1306C':a.platform==='facebook'?'#1877F2':'#1DA1F2'};display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;flex-shrink:0">${a.name?a.name[0].toUpperCase():'?'}</div>
              <div style="flex:1;min-width:0">
                <div style="font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.name || a.handle}</div>
                <div style="font-size:12px;color:#64748b">${a.handle}</div>
              </div>
              ${statusPill(a.status)}
            </div>
            ${platformPill(a.platform)}
            <div style="display:flex;gap:8px;margin-top:4px">
              <button class="btn btn-ghost btn-sm" style="flex:1" onclick="toggleAccountStatus(${a.id},'${a.status === 'active' ? 'paused' : 'active'}')">
                ${a.status === 'active' ? '⏸ Pause' : '▶ Activate'}
              </button>
              <button class="btn btn-sm" style="background:#7f1d1d;color:#fca5a5" onclick="deleteAccount(${a.id})">🗑</button>
            </div>
          </div>`).join('')}
        <div class="card" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;cursor:pointer;min-height:130px;border:1.5px dashed #334155;background:transparent" onclick="showAddAccountModal()">
          <div style="font-size:28px;color:#334155">+</div>
          <div style="font-size:13px;color:#475569">Add Account</div>
        </div>
      </div>`;
  }
  render();

  window.toggleAccountStatus = async (id, status) => {
    await window.api.accounts.updateStatus(id, status);
    await loadAll();
    render();
  };
  window.deleteAccount = async (id) => {
    if (!confirm('Delete this account?')) return;
    await window.api.accounts.delete(id);
    await loadAll();
    render();
    showAlert('Account removed.');
  };
}

function showAddAccountModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-title">➕ Add Social Account</div>
      <div class="form-row">
        <div><label>Platform</label>
          <select id="m-platform" style="width:100%">
            <option value="twitter">🐦 Twitter / X</option>
            <option value="facebook">👥 Facebook</option>
            <option value="instagram">📸 Instagram</option>
          </select>
        </div>
      </div>
      <div class="form-row col2">
        <div><label>Display Name</label><input id="m-name" placeholder="Brand Official" style="width:100%"/></div>
        <div><label>Handle / Username</label><input id="m-handle" placeholder="@yourbrand" style="width:100%"/></div>
      </div>
      <div class="form-row col2">
        <div><label>API Key / Client ID</label><input id="m-client-id" placeholder="API Key or App ID" style="width:100%"/></div>
        <div><label>API Secret / Client Secret</label><input id="m-client-secret" placeholder="API Secret" type="password" style="width:100%"/></div>
      </div>
      <div class="form-row col2">
        <div><label>Access Token</label><input id="m-access-token" placeholder="Access Token" style="width:100%"/></div>
        <div><label>Access Token Secret</label><input id="m-access-secret" placeholder="Access Secret (Twitter)" type="password" style="width:100%"/></div>
      </div>
      <div style="margin-bottom:14px">
        <label>Extra Info (JSON) — e.g. {"page_id":"123"} for Facebook, {"ig_user_id":"456"} for Instagram</label>
        <input id="m-extra" placeholder='{"page_id":"your_page_id"}' style="width:100%" />
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button class="btn btn-ghost" id="m-cancel">Cancel</button>
        <button class="btn btn-primary" id="m-save">Save Account</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  $('m-cancel').onclick = () => overlay.remove();
  $('m-save').onclick = async () => {
    const data = {
      platform: $('m-platform').value,
      name: $('m-name').value.trim(),
      handle: $('m-handle').value.trim(),
      client_id: $('m-client-id').value.trim(),
      client_secret: $('m-client-secret').value.trim(),
      access_token: $('m-access-token').value.trim(),
      access_secret: $('m-access-secret').value.trim(),
      extra_data: $('m-extra').value.trim() || null,
    };
    if (!data.handle) { alert('Handle is required'); return; }
    await window.api.accounts.add(data);
    await loadAll();
    overlay.remove();
    renderAccounts();
    showAlert('Account added successfully!');
  };
}

// ── POSTS ──────────────────────────────────────────────────────
function renderPosts() {
  content().innerHTML = `
    <div class="card">
      ${state.posts.length === 0
        ? '<div class="empty"><div class="e-icon">≡</div><p>No posts yet. Create your first post in Publish.</p></div>'
        : `<table>
          <thead><tr><th>Content</th><th>Platforms</th><th>Status</th><th>Date</th><th>Targets</th></tr></thead>
          <tbody>
            ${state.posts.map(p => `
              <tr>
                <td style="max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.content}</td>
                <td>${[...new Set((p.targets||[]).map(t=>t.platform))].map(pl=>platformPill(pl)).join(' ')}</td>
                <td>${statusPill(p.status)}</td>
                <td>${fmtDate(p.published_at || p.scheduled_at || p.created_at)}</td>
                <td style="font-size:12px;color:#64748b">${(p.targets||[]).length} accounts</td>
              </tr>`).join('')}
          </tbody>
        </table>`}
    </div>`;
}

// ── REPORTS ────────────────────────────────────────────────────
function renderReports() {
  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-danger';
  addBtn.textContent = '⚑ File Report';
  addBtn.onclick = () => showReportModal();
  $('topbar-actions').appendChild(addBtn);

  function render() {
    const pending = state.reports.filter(r => r.status === 'pending');
    const others = state.reports.filter(r => r.status !== 'pending');

    content().innerHTML = `
      ${pending.length > 0 ? `<div class="alert alert-error" style="margin-bottom:18px">⚑ ${pending.length} report${pending.length>1?'s':''} pending review</div>` : ''}
      <div class="card" style="margin-bottom:18px">
        <div class="card-title" style="display:flex;justify-content:space-between;align-items:center">
          All Reports <span style="font-size:12px;color:#475569;font-weight:400;text-transform:none">${state.reports.length} total</span>
        </div>
        ${state.reports.length === 0
          ? '<div class="empty"><div class="e-icon">⚑</div><p>No abuse reports filed yet.</p></div>'
          : `<table>
            <thead><tr><th>Type</th><th>Profile</th><th>Platform</th><th>Description</th><th>Status</th><th>Reported</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.reports.map(r => `
                <tr>
                  <td>${r.report_type==='abusive'?'🚨 Abusive':r.report_type==='fake_news'?'📰 Fake News':r.report_type==='impersonation'?'🎭 Impersonation':'⚠️ Other'}</td>
                  <td>
                    <div style="font-weight:600">${r.profile_handle || '—'}</div>
                    <div style="font-size:11px;color:#475569;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.profile_url}</div>
                  </td>
                  <td>${platformPill(r.platform)}</td>
                  <td style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:#94a3b8">${r.description}</td>
                  <td>
                    <select class="status-select" data-id="${r.id}" style="padding:4px 8px;font-size:11px;background:#0f172a;color:#f1f5f9;border:1px solid #334155;border-radius:6px">
                      ${['pending','submitted','escalated','resolved','dismissed'].map(s=>`<option value="${s}" ${r.status===s?'selected':''}>${s}</option>`).join('')}
                    </select>
                  </td>
                  <td style="font-size:12px;color:#64748b">${fmtDate(r.reported_at)}</td>
                  <td>
                    <div style="display:flex;gap:6px">
                      <button class="btn btn-sm btn-ghost" onclick="openPlatformReport('${r.platform}','${r.profile_url}')">🔗 Report to Platform</button>
                      <button class="btn btn-sm" style="background:#7f1d1d;color:#fca5a5" onclick="deleteReport(${r.id})">🗑</button>
                    </div>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>`}
      </div>`;

    document.querySelectorAll('.status-select').forEach(sel => {
      sel.addEventListener('change', async () => {
        await window.api.reports.updateStatus(parseInt(sel.dataset.id), sel.value);
        await loadAll();
        updateReportBadge();
        render();
      });
    });
  }
  render();

  window.openPlatformReport = (platform, url) => window.api.reports.openPlatformUrl(platform, url);
  window.deleteReport = async (id) => {
    if (!confirm('Delete this report?')) return;
    await window.api.reports.delete(id);
    await loadAll();
    updateReportBadge();
    render();
  };
}

function showReportModal() {
  let selectedType = 'abusive';
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-title">⚑ File Abuse Report</div>
      <div class="form-row">
        <div><label>Report Type</label>
          <div class="type-select-grid">
            <div class="type-opt selected" data-type="abusive"><div class="t-icon">🚨</div><div class="t-label">Abusive Profile</div></div>
            <div class="type-opt" data-type="fake_news"><div class="t-icon">📰</div><div class="t-label">Fake News</div></div>
            <div class="type-opt" data-type="impersonation"><div class="t-icon">🎭</div><div class="t-label">Impersonation</div></div>
            <div class="type-opt" data-type="hate_speech"><div class="t-icon">🔥</div><div class="t-label">Hate Speech</div></div>
            <div class="type-opt" data-type="spam"><div class="t-icon">🤖</div><div class="t-label">Spam / Bot</div></div>
            <div class="type-opt" data-type="other"><div class="t-icon">⚠️</div><div class="t-label">Other</div></div>
          </div>
        </div>
      </div>
      <div class="form-row col2">
        <div><label>Platform</label>
          <select id="r-platform" style="width:100%">
            <option value="twitter">🐦 Twitter / X</option>
            <option value="facebook">👥 Facebook</option>
            <option value="instagram">📸 Instagram</option>
          </select>
        </div>
        <div><label>Profile Handle</label><input id="r-handle" placeholder="@username" style="width:100%"/></div>
      </div>
      <div class="form-row"><div><label>Profile URL</label><input id="r-url" placeholder="https://twitter.com/username" style="width:100%"/></div></div>
      <div class="form-row"><div><label>Description *</label><textarea id="r-desc" placeholder="Describe the abusive behavior, fake content, or violation in detail..." style="width:100%;min-height:90px;resize:vertical"></textarea></div></div>
      <div class="form-row"><div><label>Evidence URL (screenshot, post link, etc.)</label><input id="r-evidence" placeholder="https://..." style="width:100%"/></div></div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px">
        <button class="btn btn-ghost" id="r-cancel">Cancel</button>
        <button class="btn btn-danger" id="r-save">⚑ Submit Report</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelectorAll('[data-type]').forEach(el => {
    el.addEventListener('click', () => {
      overlay.querySelectorAll('[data-type]').forEach(e => e.classList.remove('selected'));
      el.classList.add('selected');
      selectedType = el.dataset.type;
    });
  });
  $('r-cancel').onclick = () => overlay.remove();
  $('r-save').onclick = async () => {
    const desc = $('r-desc').value.trim();
    const url = $('r-url').value.trim();
    if (!desc || !url) { alert('Profile URL and Description are required'); return; }
    await window.api.reports.add({
      platform: $('r-platform').value,
      profile_url: url,
      profile_handle: $('r-handle').value.trim() || null,
      report_type: selectedType,
      description: desc,
      evidence_url: $('r-evidence').value.trim() || null,
    });
    await loadAll();
    updateReportBadge();
    overlay.remove();
    renderReports();
    showAlert('Report filed successfully.');
  };
}

// ── API SETUP GUIDE ────────────────────────────────────────────
function renderApiSetup() {
  content().innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;max-width:780px">
      ${[
        {
          platform: 'twitter', icon: '🐦', name: 'Twitter / X API',
          color: '#1DA1F2',
          steps: [
            'Go to <a href="#" onclick="window.api.openExternal(\'https://developer.twitter.com/en/portal/dashboard\');return false" style="color:#1DA1F2">developer.twitter.com</a> and sign in.',
            'Click <strong>Create Project</strong> → give it a name → select "Making a bot" or "Building tools".',
            'Inside the project, create an <strong>App</strong>.',
            'Go to <strong>Keys and Tokens</strong> tab.',
            'Copy: <code style="background:#0f172a;padding:2px 6px;border-radius:4px">API Key</code>, <code style="background:#0f172a;padding:2px 6px;border-radius:4px">API Secret</code>, <code style="background:#0f172a;padding:2px 6px;border-radius:4px">Access Token</code>, <code style="background:#0f172a;padding:2px 6px;border-radius:4px">Access Token Secret</code>.',
            'Under <strong>App Settings → User authentication</strong>, enable <strong>OAuth 1.0a</strong> with Read & Write permissions.',
            'Add these credentials when adding a Twitter account in SocialHub.',
          ],
          note: 'You need a separate app + access token for EACH Twitter account you manage.'
        },
        {
          platform: 'facebook', icon: '👥', name: 'Facebook Page API',
          color: '#1877F2',
          steps: [
            'Go to <a href="#" onclick="window.api.openExternal(\'https://developers.facebook.com\');return false" style="color:#1877F2">developers.facebook.com</a> and create an app.',
            'Select <strong>Business</strong> app type.',
            'Add the <strong>Pages API</strong> product to your app.',
            'Go to <strong>Tools → Graph API Explorer</strong>.',
            'Select your app and generate a <strong>Page Access Token</strong> for your page.',
            'Copy your <strong>Page ID</strong> from your Facebook Page settings → About.',
            'In SocialHub, paste the Page Access Token as "Access Token" and add <code style="background:#0f172a;padding:2px 6px;border-radius:4px">{"page_id":"YOUR_PAGE_ID"}</code> in the Extra Info field.',
          ],
          note: 'Page Access Tokens expire. Use a long-lived token or set up token refresh for production.'
        },
        {
          platform: 'instagram', icon: '📸', name: 'Instagram Graph API',
          color: '#E1306C',
          steps: [
            'Your Instagram account must be a <strong>Professional Account</strong> (Business or Creator) connected to a Facebook Page.',
            'Use the same Facebook Developer App above — add the <strong>Instagram Graph API</strong> product.',
            'In Graph API Explorer, request: <code style="background:#0f172a;padding:2px 6px;border-radius:4px">instagram_basic, instagram_content_publish, pages_read_engagement</code>.',
            'Get your <strong>Instagram User ID</strong>: call <code style="background:#0f172a;padding:2px 6px;border-radius:4px">GET /me/accounts</code> to get page, then <code style="background:#0f172a;padding:2px 6px;border-radius:4px">GET /{page-id}?fields=instagram_business_account</code>.',
            'Copy the <strong>Page Access Token</strong> (same as Facebook above).',
            'In SocialHub Extra Info, use: <code style="background:#0f172a;padding:2px 6px;border-radius:4px">{"ig_user_id":"YOUR_IG_USER_ID","image_url":"https://yourcdn.com/default.jpg"}</code>',
          ],
          note: 'Instagram requires an image or video for every post. Text-only posts are NOT supported by the API.'
        },
      ].map(g => `
        <div class="card" style="border-left:3px solid ${g.color}">
          <div class="card-title" style="font-size:15px;text-transform:none;letter-spacing:0;color:${g.color}">${g.icon} ${g.name}</div>
          <ol style="padding-left:20px;display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
            ${g.steps.map(s => `<li style="font-size:13px;color:#cbd5e1;line-height:1.6">${s}</li>`).join('')}
          </ol>
          <div style="background:#0f172a;border-radius:8px;padding:10px 14px;font-size:12px;color:#f59e0b">⚠️ ${g.note}</div>
        </div>`).join('')}
      <div class="card" style="border-left:3px solid #6366f1">
        <div class="card-title" style="font-size:15px;text-transform:none;letter-spacing:0;color:#818cf8">🔑 Managing 100+ Accounts</div>
        <ul style="padding-left:20px;display:flex;flex-direction:column;gap:8px">
          <li style="font-size:13px;color:#cbd5e1">For <strong>Twitter</strong>: Each account needs its own OAuth 1.0a access token. Use <a href="#" onclick="window.api.openExternal('https://developer.twitter.com');return false" style="color:#1DA1F2">Twitter's 3-legged OAuth</a> to authorize each account separately.</li>
          <li style="font-size:13px;color:#cbd5e1">For <strong>Facebook</strong>: Add all your pages to one Business Manager. Use the Graph API to get a Page Access Token for each Page.</li>
          <li style="font-size:13px;color:#cbd5e1">For <strong>Instagram</strong>: Each professional IG account connected to a Facebook Page gets its own IG User ID and token.</li>
          <li style="font-size:13px;color:#cbd5e1">Store all credentials securely — SocialHub stores them in a local SQLite database on your machine only.</li>
        </ul>
      </div>
    </div>`;
}

// ── START ──────────────────────────────────────────────────────
init();
