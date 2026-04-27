/* ═══════════════════════════════════════════════
   ConnectNGO — Application Logic
   Pure JS, no dependencies
═══════════════════════════════════════════════ */

const app = (() => {

  /* ── State ── */
  const state = {
    users: JSON.parse(localStorage.getItem('cngo_users') || '[]'),
    needs: JSON.parse(localStorage.getItem('cngo_needs') || '[]'),
    currentUser: JSON.parse(localStorage.getItem('cngo_currentUser') || 'null'),
  };

  const SKILLS = ['Teaching','Medical assistance','Food distribution','Event management','Technical support'];

  /* ── Persist helpers ── */
  const save = () => {
    localStorage.setItem('cngo_users', JSON.stringify(state.users));
    localStorage.setItem('cngo_needs', JSON.stringify(state.needs));
    localStorage.setItem('cngo_currentUser', JSON.stringify(state.currentUser));
  };

  /* ── Toast notifications ── */
  const toast = (title, msg, type = 'info') => {
    const icons = { info: '💬', success: '✅', error: '❌' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `
      <span class="toast-icon">${icons[type]}</span>
      <div class="toast-body"><strong>${title}</strong>${msg ? `<span>${msg}</span>` : ''}</div>`;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => {
      el.classList.add('hiding');
      el.addEventListener('animationend', () => el.remove());
    }, 4000);
  };

  /* ── View management ── */
  const renderView = (id) => {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const view = document.getElementById(id);
    if (view) view.classList.add('active');

    // Show / hide user controls
    const ctrl = document.getElementById('user-controls');
    if (state.currentUser && id !== 'view-login' && id !== 'view-signup' && id !== 'view-success') {
      ctrl.classList.add('visible');
      document.getElementById('current-user-name').textContent = state.currentUser.name;
    } else {
      ctrl.classList.remove('visible');
    }

    // Render dashboard content
    if (id === 'view-ngo')       renderNGO();
    if (id === 'view-volunteer') renderVolunteer();
  };

  /* ── Auth ── */
  const signup = () => {
    const name     = val('signup-name');
    const email    = val('signup-email').toLowerCase();
    const password = val('signup-password');
    const phone    = val('signup-phone');
    const location = val('signup-location');

    if (!name || !email || !password) return toast('Missing info', 'Please fill in name, email, and password.', 'error');
    if (state.users.find(u => u.email === email)) return toast('Email taken', 'An account with that email already exists.', 'error');

    const user = { id: uid(), name, email, password, phone, location, role: null, skills: [], motivation: '' };
    state.users.push(user);
    state.currentUser = user;
    save();
    renderView('view-success');
    toast('Welcome!', `Account created for ${name}.`, 'success');
  };

  const login = () => {
    const email    = val('login-email').toLowerCase();
    const password = val('login-password');

    if (!email || !password) return toast('Missing info', 'Please enter your email and password.', 'error');

    const user = state.users.find(u => u.email === email && u.password === password);
    if (!user) return toast('Login failed', 'Incorrect email or password.', 'error');

    state.currentUser = user;
    save();
    toast('Welcome back!', `Good to see you, ${user.name}.`, 'success');
    if (user.role === 'ngo')       renderView('view-ngo');
    else if (user.role === 'volunteer') renderView('view-volunteer');
    else renderView('view-role');
  };

  const logout = () => {
    state.currentUser = null;
    save();
    renderView('view-login');
    toast('Signed out', 'See you soon!');
  };

  const selectRole = (role) => {
    if (!state.currentUser) return;
    state.currentUser.role = role;
    const idx = state.users.findIndex(u => u.id === state.currentUser.id);
    if (idx !== -1) state.users[idx].role = role;
    save();
    renderView(role === 'ngo' ? 'view-ngo' : 'view-volunteer');
    toast('Role set!', role === 'ngo' ? 'You joined as an NGO.' : 'You joined as a Volunteer.', 'success');
  };

  /* ── NGO ── */
  const postNeed = () => {
    const title    = val('need-title');
    const skills   = getChecked('need-skills');
    const location = val('need-location');
    const urgency  = document.getElementById('need-urgency').value;

    if (!title)          return toast('Missing title', 'Please give this need a title.', 'error');
    if (!skills.length)  return toast('No skills selected', 'Select at least one required skill.', 'error');
    if (!location)       return toast('Missing location', 'Please enter a location.', 'error');

    const need = {
      id: uid(), ngoId: state.currentUser.id, ngoName: state.currentUser.name,
      title, skills, location, urgency,
      createdAt: Date.now(),
    };
    state.needs.push(need);
    save();
    clearForm(['need-title','need-location']);
    document.querySelectorAll('#need-skills input').forEach(c => c.checked = false);
    renderNGO();
    toast('Need published!', `"${title}" is now live and matching.`, 'success');
  };

  const renderNGO = () => {
    renderInsights();
    const list = document.getElementById('ngo-needs-list');
    const myNeeds = state.needs.filter(n => n.ngoId === state.currentUser?.id);

    if (!myNeeds.length) {
      list.innerHTML = `<div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><rect x="8" y="8" width="32" height="32" rx="6" stroke="currentColor" stroke-width="2"/><path d="M18 24h12M24 18v12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <p>No needs posted yet. Use the form to create your first post.</p>
      </div>`;
      return;
    }

    list.innerHTML = myNeeds.sort((a,b) => b.createdAt - a.createdAt).map(need => {
      const matches = matchVolunteers(need);
      return `
        <div class="need-item">
          <div class="item-header">
            <div class="item-title">${need.title}</div>
            <span class="badge badge-urgent-${need.urgency}">${urgencyLabel(need.urgency)}</span>
          </div>
          <div class="item-meta">
            <span class="badge badge-location">📍 ${need.location}</span>
            ${need.skills.map(s => `<span class="badge badge-skill">${s}</span>`).join('')}
          </div>
          ${matches.length ? `
            <div class="item-matches">
              <div class="matches-label">🤝 ${matches.length} Volunteer match${matches.length > 1 ? 'es' : ''}</div>
              ${matches.slice(0,3).map(m => `
                <div class="match-entry">
                  <span class="match-name">${m.name}</span>
                  <span class="match-score">${m.score}% match</span>
                  <button class="btn-connect" onclick="app.connect('${need.id}','${m.id}')">Connect</button>
                </div>`).join('')}
            </div>` : `<p style="font-size:.85rem;margin-top:.5rem;">No volunteer matches yet. Check back soon!</p>`}
        </div>`;
    }).join('');
  };

  /* ── Volunteer ── */
  const updateProfile = () => {
    const skills     = getChecked('vol-skills');
    const motivation = val('vol-motivation');
    const location   = val('vol-location');

    if (!skills.length) return toast('No skills selected', 'Select at least one skill.', 'error');

    state.currentUser.skills     = skills;
    state.currentUser.motivation = motivation;
    state.currentUser.location   = location;
    const idx = state.users.findIndex(u => u.id === state.currentUser.id);
    if (idx !== -1) {
      state.users[idx].skills     = skills;
      state.users[idx].motivation = motivation;
      state.users[idx].location   = location;
    }
    save();
    renderVolunteer();
    toast('Profile updated!', 'Your matches have been refreshed.', 'success');
  };

  const renderVolunteer = () => {
    const u = state.currentUser;
    // Pre-fill saved profile
    if (u.skills?.length) {
      document.querySelectorAll('#vol-skills input').forEach(cb => {
        cb.checked = u.skills.includes(cb.value);
      });
    }
    if (u.location)   document.getElementById('vol-location').value   = u.location;
    if (u.motivation) document.getElementById('vol-motivation').value = u.motivation;

    const list   = document.getElementById('vol-tasks-list');
    const skills = u.skills || [];

    if (!skills.length) {
      list.innerHTML = `<div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="16" r="8" stroke="currentColor" stroke-width="2"/><path d="M10 40c0-7.732 6.268-14 14-14s14 6.268 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <p>Select your skills and update your profile to see recommended tasks.</p>
      </div>`;
      return;
    }

    const tasks = matchNeeds(u);

    if (!tasks.length) {
      list.innerHTML = `<div class="empty-state"><p>No tasks match your skills right now. Check back soon!</p></div>`;
      return;
    }

    list.innerHTML = tasks.map(t => `
      <div class="task-item">
        <div class="item-header">
          <div class="item-title">${t.title}</div>
          <span class="badge badge-urgent-${t.urgency}">${urgencyLabel(t.urgency)}</span>
        </div>
        <div class="item-meta">
          <span class="badge badge-location">📍 ${t.location}</span>
          ${t.skills.map(s => `<span class="badge badge-skill">${s}</span>`).join('')}
        </div>
        <p style="font-size:.85rem;margin-top:.25rem;">Posted by <strong>${t.ngoName}</strong> · ${timeAgo(t.createdAt)}</p>
        <button class="btn-interest ${t.applied ? 'applied' : ''}" onclick="app.express('${t.id}', this)" ${t.applied ? 'disabled' : ''}>
          ${t.applied ? '✓ Interest Expressed' : '👋 Express Interest'}
        </button>
      </div>`).join('');
  };

  /* ── Matching algorithm ── */
  const matchVolunteers = (need) => {
    const vols = state.users.filter(u => u.role === 'volunteer' && u.skills?.length);
    return vols.map(v => {
      const overlap    = need.skills.filter(s => v.skills?.includes(s)).length;
      const total      = need.skills.length;
      const locBonus   = (v.location || '').toLowerCase() === need.location.toLowerCase() ? 15 : 0;
      const score      = total ? Math.min(100, Math.round((overlap / total) * 85) + locBonus) : locBonus;
      return { ...v, score };
    }).filter(v => v.score > 0).sort((a,b) => b.score - a.score);
  };

  const matchNeeds = (user) => {
    const urgencyWeight = { high: 30, medium: 15, low: 0 };
    return state.needs.map(n => {
      const overlap  = n.skills.filter(s => user.skills?.includes(s)).length;
      const total    = n.skills.length;
      const base     = total ? Math.round((overlap / total) * 70) : 0;
      const urg      = urgencyWeight[n.urgency] || 0;
      const locBonus = (user.location || '').toLowerCase() === n.location.toLowerCase() ? 15 : 0;
      const score    = base + urg + locBonus;
      const applied  = !!(n.applications || []).find(a => a === user.id);
      return { ...n, score, applied };
    }).filter(n => n.score > 0).sort((a,b) => b.score - a.score);
  };

  /* ── Actions ── */
  const connect = (needId, volId) => {
    const vol = state.users.find(u => u.id === volId);
    const need = state.needs.find(n => n.id === needId);
    if (!vol || !need) return;
    toast('Connection request sent!', `We notified ${vol.name} about "${need.title}".`, 'success');
  };

  const express = (needId, btn) => {
    const need = state.needs.find(n => n.id === needId);
    if (!need || !state.currentUser) return;
    if (!need.applications) need.applications = [];
    if (!need.applications.includes(state.currentUser.id)) {
      need.applications.push(state.currentUser.id);
    }
    save();
    btn.textContent  = '✓ Interest Expressed';
    btn.disabled     = true;
    btn.classList.add('applied');
    toast('Interest sent!', `The NGO has been notified. They'll reach out soon.`, 'success');
  };

  /* ── AI Insights ── */
  const renderInsights = () => {
    const el = document.getElementById('ngo-insights');
    if (!el) return;
    const total    = state.needs.length;
    const urgent   = state.needs.filter(n => n.urgency === 'high').length;
    const vols     = state.users.filter(u => u.role === 'volunteer').length;
    const myNeeds  = state.needs.filter(n => n.ngoId === state.currentUser?.id).length;
    el.textContent = total > 0
      ? `${vols} volunteers active on the platform. ${urgent} urgent need${urgent !== 1 ? 's' : ''} platform-wide. You have posted ${myNeeds} need${myNeeds !== 1 ? 's' : ''}. ${vols > 0 ? `Matching algorithm is actively scanning profiles.` : 'Encourage volunteers to join!'}`
      : 'Post your first need to activate AI matching.';
  };

  /* ── Utilities ── */
  const val    = id => (document.getElementById(id)?.value || '').trim();
  const uid    = () => Math.random().toString(36).slice(2,10);
  const clearForm = ids => ids.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  const getChecked = groupId => [...document.querySelectorAll(`#${groupId} input:checked`)].map(c => c.value);
  const urgencyLabel = u => ({ high: '🔴 High', medium: '🟡 Medium', low: '🟢 Low' })[u] || u;
  const timeAgo = ts => {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60)   return 'just now';
    if (s < 3600) return `${Math.floor(s/60)}m ago`;
    if (s < 86400)return `${Math.floor(s/3600)}h ago`;
    return `${Math.floor(s/86400)}d ago`;
  };

  /* ── Seed demo data (first load only) ── */
  const seed = () => {
    if (state.users.length) return; // already seeded
    const demo = [
      { id: uid(), name: 'Green Earth NGO', email: 'ngo@demo.com', password: 'demo', phone: '', location: 'New York', role: 'ngo', skills: [], motivation: '' },
      { id: uid(), name: 'Alice Chen', email: 'alice@demo.com', password: 'demo', phone: '', location: 'New York', role: 'volunteer', skills: ['Teaching','Technical support'], motivation: 'I want to give back.' },
      { id: uid(), name: 'Marcus Reid', email: 'marcus@demo.com', password: 'demo', phone: '', location: 'Boston', role: 'volunteer', skills: ['Food distribution','Event management'], motivation: 'Community first.' },
    ];
    state.users.push(...demo);
    state.needs.push({
      id: uid(), ngoId: demo[0].id, ngoName: demo[0].name,
      title: 'Weekend Teaching Camp', skills: ['Teaching'], location: 'New York', urgency: 'high', createdAt: Date.now() - 7200000,
    });
    state.needs.push({
      id: uid(), ngoId: demo[0].id, ngoName: demo[0].name,
      title: 'Annual Food Drive Setup', skills: ['Food distribution','Event management'], location: 'New York', urgency: 'medium', createdAt: Date.now() - 3600000,
    });
    save();
    toast('Demo loaded', 'Try logging in as ngo@demo.com / demo', 'info');
  };

  /* ── Init ── */
  const init = () => {
    seed();
    if (state.currentUser) {
      if (state.currentUser.role === 'ngo')       renderView('view-ngo');
      else if (state.currentUser.role === 'volunteer') renderView('view-volunteer');
      else renderView('view-role');
    } else {
      renderView('view-login');
    }
    // Enter key submits forms
    document.getElementById('login-password')?.addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
    document.getElementById('login-email')?.addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
    document.getElementById('signup-password')?.addEventListener('keydown', e => { if (e.key === 'Enter') signup(); });
  };

  document.addEventListener('DOMContentLoaded', init);

  return { renderView, signup, login, logout, selectRole, postNeed, updateProfile, connect, express };

})();
