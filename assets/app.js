// assets/app.js - SPA Frontend Controller

// Global Application State
let state = {
    current_user: null,
    users: [],
    posts: [],
    qa: [],
    mentorship: [],
    notifications: [],
    badges_catalog: []
};

let activeTab = 'feed';

// Document Ready
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

// App Initialization
async function initApp() {
    await fetchState();
    setupEventListeners();
    renderUserSwitcher();
    renderHeaderProfile();
    updateUnreadNotifications();
    routeTo(activeTab);
}

// Fetch Full State from PHP backend
async function fetchState() {
    try {
        const response = await fetch('api.php?action=get_state');
        const res = await response.json();
        if (res.success) {
            state.current_user = res.current_user;
            state.users = res.users;
            state.posts = res.posts;
            state.qa = res.qa;
            state.mentorship = res.mentorship;
            state.notifications = res.notifications;
            state.badges_catalog = res.badges_catalog;
        } else {
            showToast('Failed to load state: ' + res.error, 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server connection failed.', 'error');
    }
}

// API Post Request Helper
async function postAPI(action, data = {}) {
    try {
        const response = await fetch(`api.php?action=${action}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        const res = await response.json();
        if (!res.success) {
            showToast(res.error, 'error');
            return null;
        }
        return res;
    } catch (err) {
        console.error(err);
        showToast('API transaction failed.', 'error');
        return null;
    }
}

// Setup Event Handlers
function setupEventListeners() {
    // Tab switching routing
    document.querySelectorAll('.sidebar-nav a').forEach(navLink => {
        navLink.addEventListener('click', (e) => {
            e.preventDefault();
            const tab = navLink.getAttribute('data-tab');
            routeTo(tab);
        });
    });

    // User Role Switcher change
    document.getElementById('active-user-select').addEventListener('change', async (e) => {
        const userId = e.target.value;
        const res = await postAPI('switch_user', { user_id: userId });
        if (res) {
            showToast(`Switched user to ${res.current_user.name}`, 'success');
            await initApp();
        }
    });

    // Search bar global filter
    const searchInput = document.getElementById('global-search-input');
    searchInput.addEventListener('input', () => {
        const query = searchInput.value.toLowerCase().trim();
        applyGlobalSearch(query);
    });

    // Notification dropdown toggle
    const bell = document.getElementById('notif-bell-btn');
    const dropdown = document.getElementById('notif-dropdown-menu');
    bell.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('active');
    });

    // Clear notifications click
    document.getElementById('notif-clear-btn').addEventListener('click', async (e) => {
        e.stopPropagation();
        const res = await postAPI('mark_notifications_read');
        if (res) {
            state.notifications = res.notifications;
            renderNotifications();
            updateUnreadNotifications();
            showToast('All notifications marked as read', 'success');
        }
        dropdown.classList.remove('active');
    });

    // Close notifications dropdown when clicking outside
    document.addEventListener('click', () => {
        dropdown.classList.remove('active');
    });
    dropdown.addEventListener('click', (e) => {
        e.stopPropagation();
    });
}

// Router
function routeTo(tab) {
    activeTab = tab;
    
    // Update active class on nav links
    document.querySelectorAll('.sidebar-nav a').forEach(link => {
        if (link.getAttribute('data-tab') === tab) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    // Update panel active states
    document.querySelectorAll('.content-panel').forEach(panel => {
        if (panel.id === `panel-${tab}`) {
            panel.classList.add('active');
        } else {
            panel.classList.remove('active');
        }
    });

    // Clear global search input when switching tabs
    document.getElementById('global-search-input').value = '';

    // Render appropriate tab contents
    switch (tab) {
        case 'feed':
            renderDashboard();
            break;
        case 'playbooks':
            renderPlaybooks();
            break;
        case 'qa':
            renderQA();
            break;
        case 'directory':
            renderDirectory();
            break;
        case 'profile':
            renderProfile();
            break;
        case 'admin-analytics':
            renderAdminAnalytics();
            break;
        case 'admin-moderation':
            renderAdminModeration();
            break;
        case 'admin-sme':
            renderAdminSME();
            break;
        case 'admin-rewards':
            renderAdminRewards();
            break;
        case 'admin-gaps':
            renderAdminGaps();
            break;
    }
}

// Render dynamic elements
function renderUserSwitcher() {
    const select = document.getElementById('active-user-select');
    select.innerHTML = '';
    
    state.users.forEach(u => {
        const option = document.createElement('option');
        option.value = u.id;
        option.textContent = `${u.name} (${u.role === 'admin' ? 'HR Admin' : u.department})`;
        if (state.current_user && u.id === state.current_user.id) {
            option.selected = true;
        }
        select.appendChild(option);
    });

    // Toggle HR Section in Sidebar based on user role
    const adminSec = document.getElementById('sidebar-admin-section');
    if (state.current_user && state.current_user.role === 'admin') {
        adminSec.style.display = 'block';
    } else {
        adminSec.style.display = 'none';
        // If current active tab is an admin-only tab, redirect them to dashboard feed
        if (['admin-analytics', 'admin-moderation', 'admin-sme', 'admin-rewards', 'admin-gaps'].includes(activeTab)) {
            routeTo('feed');
        }
    }
}

function renderHeaderProfile() {
    if (!state.current_user) return;
    
    const avatar = document.getElementById('header-user-avatar');
    avatar.textContent = state.current_user.name.split(' ').map(n=>n[0]).join('');
    
    const nameSpan = document.getElementById('header-user-name');
    nameSpan.textContent = state.current_user.name;

    const badgeSpan = document.getElementById('header-user-badge');
    badgeSpan.textContent = state.current_user.role === 'admin' ? 'HR / Admin' : `${state.current_user.department} (${state.current_user.branch})`;
}

function updateUnreadNotifications() {
    const unread = state.notifications.filter(n => n.user_id === state.current_user.id && !n.read);
    const badge = document.getElementById('notif-badge');
    if (unread.length > 0) {
        badge.textContent = unread.length;
        badge.style.display = 'block';
    } else {
        badge.style.display = 'none';
    }
    renderNotifications();
}

function renderNotifications() {
    const container = document.getElementById('notif-list-container');
    container.innerHTML = '';
    
    const userNotifs = state.notifications
        .filter(n => n.user_id === state.current_user.id)
        .sort((a,b) => new Date(b.created_at) - new Date(a.created_at));

    if (userNotifs.length === 0) {
        container.innerHTML = '<div class="notif-empty">No new notifications</div>';
        return;
    }

    userNotifs.forEach(n => {
        const div = document.createElement('div');
        div.className = `notif-item ${!n.read ? 'unread' : ''}`;
        
        const text = document.createElement('p');
        text.textContent = n.message;
        div.appendChild(text);

        const time = document.createElement('span');
        time.className = 'notif-time';
        time.textContent = timeAgo(n.created_at);
        div.appendChild(time);
        
        container.appendChild(div);
    });
}

// ----------------------------------------------------
// 1. DASHBOARD FEED PANEL
// ----------------------------------------------------
function renderDashboard() {
    const panel = document.getElementById('panel-feed');
    
    // Approved posts list
    const approvedPosts = state.posts.filter(p => p.status === 'approved');
    const unresolvedQuestions = state.qa.filter(q => !q.is_resolved);
    const pendingRequests = state.mentorship.filter(m => m.expert_id === state.current_user.id && m.status === 'pending');
    
    let feedItemsHtml = '';
    
    // Sort both together or show recentApproved
    const recentApproved = [...approvedPosts].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 3);
    const recentQA = [...state.qa].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 2);

    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 24px;">
            <div>
                <h2 class="panel-heading">Welcome, ${state.current_user.name}</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Discover expertise, solve operational problems, and access institutional learning.</p>
            </div>
            <div style="display:flex; gap:10px;">
                <button class="btn-primary" onclick="openCreatePlaybookModal()">+ Publish Playbook</button>
                <button class="btn-secondary" onclick="openAskQuestionModal()">Ask Question</button>
            </div>
        </div>

        <!-- Metrics Grid -->
        <div class="metrics-grid">
            <div class="glass-panel metric-card">
                <div class="metric-icon-box">🏆</div>
                <div class="metric-info">
                    <h3>${state.current_user.points}</h3>
                    <p>My Contributor Points</p>
                </div>
            </div>
            <div class="glass-panel metric-card">
                <div class="metric-icon-box">📚</div>
                <div class="metric-info">
                    <h3>${approvedPosts.length}</h3>
                    <p>Total Org Playbooks</p>
                </div>
            </div>
            <div class="glass-panel metric-card">
                <div class="metric-info">
                    <h3>${unresolvedQuestions.length}</h3>
                    <p>Open Q&A Gaps</p>
                </div>
                <div class="metric-icon-box">💬</div>
            </div>
            <div class="glass-panel metric-card">
                <div class="metric-icon-box">🤝</div>
                <div class="metric-info">
                    <h3>${state.mentorship.filter(m => m.status === 'accepted').length}</h3>
                    <p>Active Mentorships</p>
                </div>
            </div>
        </div>

        <!-- Dashboard Layout -->
        <div class="dashboard-layout">
            
            <!-- Feed Stream -->
            <div class="feed-main">
                <h3 class="panel-subheading">Recent Knowledge Sharing</h3>
                
                ${recentApproved.map(post => `
                    <div class="glass-panel post-item" data-category="${post.category}">
                        <div class="post-header">
                            <div class="post-title-wrapper">
                                <span class="post-category-tag">${post.category}</span>
                                <h4 class="post-title">${escapeHtml(post.title)}</h4>
                            </div>
                            <div class="post-meta">
                                <span>By <strong>${escapeHtml(post.author_name)}</strong> (${escapeHtml(post.department)})</span>
                                <span>•</span>
                                <span>${timeAgo(post.created_at)}</span>
                            </div>
                        </div>
                        <div class="post-body">${escapeHtml(post.content.slice(0, 220))}${post.content.length > 220 ? '...' : ''}</div>
                        <div class="post-footer">
                            <div class="post-tags">
                                ${post.tags.map(t => `<span class="tag-badge" onclick="filterPlaybooksByTag('${escapeHtml(t)}')">#${escapeHtml(t)}</span>`).join('')}
                            </div>
                            <div class="post-actions">
                                <button class="action-vote-btn ${post.upvoted_by.includes(state.current_user.id) ? 'active' : ''}" onclick="votePost(${post.id}, event)">
                                    <span>▲ Upvote</span>
                                    <span>(${post.upvotes})</span>
                                </button>
                                <button class="btn-secondary" style="padding: 4px 10px; font-size:11px;" onclick="routeTo('playbooks')">Read Full</button>
                            </div>
                        </div>
                    </div>
                `).join('')}

                <h3 class="panel-subheading">Latest Q&A Challenges</h3>
                ${recentQA.map(q => `
                    <div class="glass-panel post-item">
                        <div class="post-header">
                            <div class="post-title-wrapper">
                                <span class="${q.is_resolved ? 'qa-badge-resolved' : 'qa-badge-unresolved'}">${q.is_resolved ? 'Resolved' : 'Open Question'}</span>
                                <h4 class="post-title" style="margin-top: 6px;">${escapeHtml(q.title)}</h4>
                            </div>
                            <div class="post-meta">
                                <span>Asked by ${escapeHtml(q.author_name)}</span>
                                <span>•</span>
                                <span>${timeAgo(q.created_at)}</span>
                            </div>
                        </div>
                        <div class="post-body">${escapeHtml(q.content.slice(0, 150))}${q.content.length > 150 ? '...' : ''}</div>
                        <div class="post-footer">
                            <div class="post-tags">
                                ${q.tags.map(t => `<span class="tag-badge">#${escapeHtml(t)}</span>`).join('')}
                            </div>
                            <div class="post-actions">
                                <span style="font-size:12px; color:var(--text-muted);">${q.answers.length} answers</span>
                                <button class="btn-secondary" style="padding: 4px 10px; font-size:11px;" onclick="routeTo('qa')">View Answers</button>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>

            <!-- Sidebar Info Panel -->
            <div class="sidebar-panel">
                
                <!-- Gamification Leaderboard -->
                <div class="glass-panel">
                    <h3 class="panel-subheading">Top Contributors</h3>
                    <div class="leaderboard-list">
                        ${renderLeaderboardHTML()}
                    </div>
                    <p style="font-size:10.5px; color:var(--text-muted); margin-top:14px; text-align:center;">
                        Earn +20 pts for playbooks, +50 pts for accepted answers, +10 pts when peers upvote you!
                    </p>
                </div>

                <!-- Pending Mentorship alert -->
                ${pendingRequests.length > 0 ? `
                    <div class="glass-panel" style="border-color: var(--color-warning); background: rgba(245, 158, 11, 0.05);">
                        <h4 style="color: var(--color-warning); font-family: var(--font-header); font-size: 14px; margin-bottom: 8px;">🤝 Pending Mentorship</h4>
                        <p style="font-size:12px; margin-bottom: 12px;">You have ${pendingRequests.length} incoming help requests waiting in your profile tab.</p>
                        <button class="btn-primary" style="background:var(--color-warning); font-size:11px; padding: 6px 12px;" onclick="routeTo('profile')">Manage Requests</button>
                    </div>
                ` : ''}

                <!-- About Nexus Ecosystem -->
                <div class="glass-panel" style="background: rgba(0, 240, 255, 0.03);">
                    <h4 style="color: var(--color-secondary); font-family: var(--font-header); font-size: 14px; margin-bottom: 8px;">💡 Ecosystem Tip</h4>
                    <p style="font-size:11.5px; line-height: 1.5; color: var(--text-muted);">
                        To catalog institutional knowledge, tag your playbooks with exact software, tools, or process tags. This makes expertise mapping discoverable across departments.
                    </p>
                </div>
            </div>

        </div>
    `;
}

function renderLeaderboardHTML() {
    const sorted = [...state.users].sort((a,b) => b.points - a.points);
    return sorted.map((user, idx) => `
        <div class="leader-item">
            <div class="leader-rank">${idx + 1}</div>
            <div class="leader-avatar">${user.name.split(' ').map(n=>n[0]).join('')}</div>
            <div class="leader-info">
                <span class="leader-name">${escapeHtml(user.name)}${user.is_sme ? '<span class="expert-tag-sme" style="font-size:7px; padding:0 3px;">SME</span>' : ''}</span>
                <span class="leader-dept">${escapeHtml(user.department)} (${escapeHtml(user.branch)})</span>
            </div>
            <div class="leader-score">${user.points}</div>
        </div>
    `).join('');
}

// ----------------------------------------------------
// 2. PLAYBOOKS & GUIDES LIBRARY PANEL
// ----------------------------------------------------
let activePlaybookCategory = 'All';

function renderPlaybooks() {
    const panel = document.getElementById('panel-playbooks');
    const categories = ['All', 'Best Practices', 'Playbooks', 'Lessons Learned', 'Success Stories'];
    
    // Gather all approved posts
    let filtered = state.posts.filter(p => p.status === 'approved');
    if (activePlaybookCategory !== 'All') {
        filtered = filtered.filter(p => p.category === activePlaybookCategory);
    }

    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 20px;">
            <div>
                <h2 class="panel-heading">Playbook & Knowledge Collection</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Institutional best practices, blueprints, and operational checklists.</p>
            </div>
            <button class="btn-primary" onclick="openCreatePlaybookModal()">+ Publish Playbook</button>
        </div>

        <!-- Filter bar -->
        <div class="filter-bar">
            ${categories.map(cat => `
                <button class="filter-btn ${activePlaybookCategory === cat ? 'active' : ''}" onclick="filterPlaybookCategory('${cat}')">${cat}</button>
            `).join('')}
        </div>

        <!-- Grid of articles -->
        <div style="display: flex; flex-direction: column; gap: 20px;">
            ${filtered.length === 0 ? `
                <div class="glass-panel" style="text-align:center; padding: 40px; color:var(--text-dark);">
                    <h3>No playbooks found in this category.</h3>
                    <p style="margin-top:8px;">Be the first to share your branch's best practice guidelines!</p>
                </div>
            ` : filtered.map(post => `
                <div class="glass-panel post-item" data-category="${post.category}">
                    <div class="post-header">
                        <div class="post-title-wrapper">
                            <span class="post-category-tag">${post.category}</span>
                            <h3 class="post-title" style="margin-top:4px;">${escapeHtml(post.title)}</h3>
                        </div>
                        <div class="post-meta">
                            <span>By <strong>${escapeHtml(post.author_name)}</strong> (${escapeHtml(post.department)})</span>
                            <span>•</span>
                            <span>Branch: <strong>${escapeHtml(state.users.find(u=>u.id===post.author_id)?.branch || 'Global')}</strong></span>
                            <span>•</span>
                            <span>${timeAgo(post.created_at)}</span>
                        </div>
                    </div>
                    <div class="post-body" style="font-size:14.2px;">${escapeHtml(post.content)}</div>
                    ${post.attachments && post.attachments.length > 0 ? `
                        <div class="post-attachments-section" style="margin-top: 14px; margin-bottom: 14px; background: rgba(0,0,0,0.15); padding: 12px; border-radius: 8px; border: 1px solid var(--border-glass);">
                            <span style="font-size: 11px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 8px;">📎 Linked Assets &amp; Templates:</span>
                            <div style="display: flex; flex-wrap: wrap; gap: 10px;">
                                ${post.attachments.map(att => {
                                    let icon = '📄';
                                    if (att.type === 'video') icon = '🎥';
                                    if (att.type === 'presentation') icon = '📊';
                                    if (att.type === 'template') icon = '📋';
                                    return `
                                        <a href="${att.url}" onclick="showToast('Simulated Download: ${escapeHtml(att.name)}', 'success'); event.preventDefault();" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; background: rgba(255,255,255,0.03); border: 1px solid var(--border-glass); border-radius: 6px; color: var(--color-secondary); font-size: 12px; text-decoration: none; font-weight: 500; transition: var(--transition-smooth);" onmouseover="this.style.background='rgba(0, 240, 255, 0.08)'" onmouseout="this.style.background='rgba(255,255,255,0.03)'">
                                            <span>${icon}</span>
                                            <span>${escapeHtml(att.name)}</span>
                                        </a>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    ` : ''}
                    <div class="post-footer">
                        <div class="post-tags">
                            ${post.tags.map(t => `<span class="tag-badge" onclick="filterPlaybooksByTag('${escapeHtml(t)}')">#${escapeHtml(t)}</span>`).join('')}
                        </div>
                        <div class="post-actions">
                            <button class="action-vote-btn ${post.upvoted_by.includes(state.current_user.id) ? 'active' : ''}" onclick="votePost(${post.id}, event)">
                                <span>▲ Upvote</span>
                                <span>(${post.upvotes})</span>
                            </button>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function filterPlaybookCategory(cat) {
    activePlaybookCategory = cat;
    renderPlaybooks();
}

function filterPlaybooksByTag(tag) {
    routeTo('playbooks');
    activePlaybookCategory = 'All';
    renderPlaybooks();
    // After rendering, filter posts containing tag
    const items = document.querySelectorAll('#panel-playbooks .post-item');
    items.forEach(el => {
        const text = el.textContent.toLowerCase();
        if (text.includes('#' + tag.toLowerCase())) {
            el.style.display = 'block';
        } else {
            el.style.display = 'none';
        }
    });
    showToast(`Filtering playbooks by tag: #${tag}`, 'success');
}

// Vote on a post
async function votePost(postId, event) {
    event.stopPropagation();
    const res = await postAPI('vote_post', { post_id: postId });
    if (res) {
        state.posts = res.posts;
        state.users = res.users;
        
        // Refresh active views
        if (activeTab === 'feed') renderDashboard();
        if (activeTab === 'playbooks') renderPlaybooks();
        
        // Find if current user points updated
        const updatedSelf = res.users.find(u => u.id === state.current_user.id);
        if (updatedSelf) {
            state.current_user = updatedSelf;
            renderHeaderProfile();
        }
        showToast('Vote processed', 'success');
    }
}

// Create Playbook Modal
function openCreatePlaybookModal() {
    const categories = ['Best Practices', 'Playbooks', 'Lessons Learned', 'Success Stories'];
    const formHtml = `
        <form id="create-playbook-form" onsubmit="submitPlaybook(event)">
            <div class="form-group">
                <label for="playbook-title">Playbook Title</label>
                <input type="text" class="form-control" id="playbook-title" placeholder="e.g. Standard Procedure for Incident Response" required>
            </div>
            <div class="form-group">
                <label for="playbook-category">Category</label>
                <select class="form-control" id="playbook-category" required>
                    ${categories.map(c=>`<option value="${c}">${c}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label for="playbook-content">Playbook Details & Guidelines</label>
                <textarea class="form-control" id="playbook-content" placeholder="Share your lessons learned, checklists, or success blueprints..." required></textarea>
            </div>
            <div class="form-group">
                <label for="playbook-tags">Tags (comma separated)</label>
                <input type="text" class="form-control" id="playbook-tags" placeholder="Logistics, SOPs, AWS, IncidentManagement">
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn-primary">Publish Article</button>
            </div>
        </form>
    `;
    showModal('Publish New Playbook', formHtml);
}

async function submitPlaybook(event) {
    event.preventDefault();
    const title = document.getElementById('playbook-title').value;
    const category = document.getElementById('playbook-category').value;
    const content = document.getElementById('playbook-content').value;
    const tags = document.getElementById('playbook-tags').value;
    
    const res = await postAPI('create_post', { title, category, content, tags });
    if (res) {
        state.posts = res.posts;
        state.users = res.users;
        closeModal();
        
        if (state.current_user.role === 'admin') {
            showToast('Playbook approved and published directly!', 'success');
        } else {
            showToast('Playbook draft submitted to HR moderation queue.', 'success');
        }
        
        routeTo('playbooks');
    }
}

// ----------------------------------------------------
// 3. Q&A DISCUSSION PANELS
// ----------------------------------------------------
function renderQA() {
    const panel = document.getElementById('panel-qa');
    
    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 20px;">
            <div>
                <h2 class="panel-heading">Discussion Forums & Expert Q&A</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Ask questions to find Subject Matter Experts, solve issues, and answer peer doubts.</p>
            </div>
            <button class="btn-primary" onclick="openAskQuestionModal()">Ask A Question</button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 24px;">
            ${state.qa.length === 0 ? `
                <div class="glass-panel" style="text-align:center; padding: 40px;">
                    <h3>No active discussion threads found.</h3>
                    <p style="color:var(--text-muted); margin-top:8px;">Have an operational query? Drop a question here!</p>
                </div>
            ` : state.qa.map(q => `
                <div class="glass-panel post-item qa-item">
                    <div class="qa-header">
                        <div class="post-title-wrapper">
                            <span class="${q.is_resolved ? 'qa-badge-resolved' : 'qa-badge-unresolved'}">${q.is_resolved ? 'Resolved // Answered' : 'Unresolved Query'}</span>
                            <h3 class="post-title" style="margin-top: 6px;">${escapeHtml(q.title)}</h3>
                        </div>
                        <div class="post-meta">
                            <span>Asked by <strong>${escapeHtml(q.author_name)}</strong></span>
                            <span>•</span>
                            <span>${timeAgo(q.created_at)}</span>
                        </div>
                    </div>
                    <div class="post-body">${escapeHtml(q.content)}</div>
                    
                    <div class="post-footer" style="border-bottom:none;">
                        <div class="post-tags">
                            ${q.tags.map(t => `<span class="tag-badge">#${escapeHtml(t)}</span>`).join('')}
                        </div>
                        <span style="font-size:12px; color:var(--text-muted);">${q.answers.length} Responses</span>
                    </div>

                    <!-- Answers section -->
                    <div class="qa-answers-section">
                        <h4 class="answers-title">Responses:</h4>
                        ${q.answers.length === 0 ? `
                            <p style="font-size:12px; color:var(--text-dark); font-style:italic;">No answers yet. Share your experience or loop in an expert!</p>
                        ` : q.answers.map(ans => `
                            <div class="answer-card ${ans.is_accepted ? 'accepted' : ''}">
                                ${ans.is_accepted ? '<span class="accepted-indicator">✔ Accepted Expert Answer</span>' : ''}
                                <div class="answer-header">
                                    <span>By <strong>${escapeHtml(ans.author_name)}</strong> (${escapeHtml(state.users.find(u=>u.id===ans.author_id)?.department || 'Staff')})</span>
                                    <span>${timeAgo(ans.created_at)}</span>
                                </div>
                                <p class="answer-body">${escapeHtml(ans.content)}</p>
                                
                                <!-- Show accept button to question owner if question is unresolved -->
                                ${!q.is_resolved && (q.author_id === state.current_user.id || state.current_user.role === 'admin') ? `
                                    <div style="margin-top: 8px; text-align: right;">
                                        <button class="accept-action-btn" onclick="acceptAnswer(${q.id}, ${ans.id})">Accept Answer & Close</button>
                                    </div>
                                ` : ''}
                            </div>
                        `).join('')}
                        
                        <!-- Answer submit form -->
                        <form class="add-answer-form" onsubmit="submitAnswer(event, ${q.id})">
                            <textarea placeholder="Write a response or suggest a colleague who knows this..." required></textarea>
                            <button type="submit" class="btn-primary" style="padding: 8px 16px; font-size:12px;">Submit Answer</button>
                        </form>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function openAskQuestionModal() {
    const formHtml = `
        <form id="ask-question-form" onsubmit="submitQuestion(event)">
            <div class="form-group">
                <label for="question-title">Your Question</label>
                <input type="text" class="form-control" id="question-title" placeholder="e.g. How do I bypass DHL clearances in Munich?" required>
            </div>
            <div class="form-group">
                <label for="question-content">Explain what you need help with</label>
                <textarea class="form-control" id="question-content" placeholder="Describe your query or situation in detail, so experts can help..." required></textarea>
            </div>
            <div class="form-group">
                <label for="question-tags">Tags (comma separated)</label>
                <input type="text" class="form-control" id="question-tags" placeholder="Operations, Logistics, Excel">
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn-primary">Post Question</button>
            </div>
        </form>
    `;
    showModal('Ask the Community', formHtml);
}

async function submitQuestion(event) {
    event.preventDefault();
    const title = document.getElementById('question-title').value;
    const content = document.getElementById('question-content').value;
    const tags = document.getElementById('question-tags').value;
    
    const res = await postAPI('ask_question', { title, content, tags });
    if (res) {
        state.qa = res.qa;
        closeModal();
        showToast('Question posted successfully', 'success');
        renderQA();
    }
}

async function submitAnswer(event, questionId) {
    event.preventDefault();
    const form = event.target;
    const content = form.querySelector('textarea').value;
    
    const res = await postAPI('answer_question', { question_id: questionId, content: content });
    if (res) {
        state.qa = res.qa;
        showToast('Response submitted. Thank you for contributing!', 'success');
        renderQA();
    }
}

async function acceptAnswer(questionId, answerId) {
    const res = await postAPI('accept_answer', { question_id: questionId, answer_id: answerId });
    if (res) {
        state.qa = res.qa;
        state.users = res.users;
        
        // Update local profile score if resolved
        const updatedSelf = res.users.find(u => u.id === state.current_user.id);
        if (updatedSelf) {
            state.current_user = updatedSelf;
            renderHeaderProfile();
        }
        
        showToast('Answer accepted! Thread closed.', 'success');
        renderQA();
    }
}

// ----------------------------------------------------
// 4. EXPERT DIRECTORY PANEL
// ----------------------------------------------------
function renderDirectory() {
    const panel = document.getElementById('panel-directory');
    
    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 20px;">
            <div>
                <h2 class="panel-heading">Expertise & Colleagues Directory</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Identify Subject Matter Experts (SMEs) and request peer-to-peer mentoring or help.</p>
            </div>
        </div>

        <!-- Directory Grid -->
        <div class="experts-grid">
            ${state.users.map(user => `
                <div class="glass-panel expert-card">
                    <div>
                        <div class="expert-card-header">
                            <div class="expert-status-container">
                                <div class="user-avatar" style="width:48px; height:48px; font-size:18px;">
                                    ${user.name.split(' ').map(n=>n[0]).join('')}
                                </div>
                                <div class="expert-status-indicator"></div>
                            </div>
                            <div class="expert-name-wrap">
                                <h3 style="display:flex; align-items:center;">
                                    ${escapeHtml(user.name)}
                                    ${user.is_sme ? '<span class="expert-tag-sme">SME</span>' : ''}
                                </h3>
                                <span class="expert-title-wrap">${escapeHtml(user.department)} // Branch: <strong>${escapeHtml(user.branch)}</strong></span>
                            </div>
                        </div>
                        <p class="expert-bio">${escapeHtml(user.bio || 'Professional team member contributing to operational success.')}</p>
                        
                        <div class="expert-skills">
                            ${user.expertise.map(skill => `<span class="skill-tag">${escapeHtml(skill)}</span>`).join('')}
                        </div>
                    </div>
                    
                    <div class="expert-card-footer">
                        <span class="expert-stat-pts">Score: <strong>${user.points}</strong> pts</span>
                        ${user.id !== state.current_user.id ? `
                            <button class="btn-primary" style="padding: 6px 12px; font-size:11.5px; font-family:var(--font-body);" onclick="openRequestMentorshipModal(${user.id})">Request Help</button>
                        ` : `<span style="font-size:10px; color:var(--text-dark); font-style:italic;">You</span>`}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function openRequestMentorshipModal(expertId) {
    const expert = state.users.find(u => u.id === expertId);
    const formHtml = `
        <form id="mentorship-request-form" onsubmit="submitMentorshipRequest(event, ${expertId})">
            <p style="font-size:13px; color:var(--text-muted); margin-bottom: 16px;">
                You are requesting help/mentorship from <strong>${escapeHtml(expert.name)}</strong>. A notification will be sent immediately.
            </p>
            <div class="form-group">
                <label for="mentorship-topic">Topic of Discussion</label>
                <input type="text" class="form-control" id="mentorship-topic" placeholder="e.g. Standard Procedure for DHL Duty clearance" required>
            </div>
            <div class="form-group">
                <label for="mentorship-message">Briefly describe what you need assistance with</label>
                <textarea class="form-control" id="mentorship-message" placeholder="Provide a short description so the expert understands your query..." required></textarea>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn-primary">Send Request</button>
            </div>
        </form>
    `;
    showModal('Request Mentorship & Assistance', formHtml);
}

async function submitMentorshipRequest(event, expertId) {
    event.preventDefault();
    const topic = document.getElementById('mentorship-topic').value;
    const message = document.getElementById('mentorship-message').value;
    
    const res = await postAPI('request_mentorship', { expert_id: expertId, topic, message });
    if (res) {
        state.mentorship = res.mentorship;
        closeModal();
        showToast('Mentorship request sent successfully.', 'success');
        routeTo('directory');
    }
}

// ----------------------------------------------------
// 5. PROFILE & MENTORSHIP PANEL
// ----------------------------------------------------
function renderProfile() {
    const panel = document.getElementById('panel-profile');
    
    // Get requests where current user is expert (received) or requester (sent)
    const received = state.mentorship.filter(m => m.expert_id === state.current_user.id);
    const sent = state.mentorship.filter(m => m.requester_id === state.current_user.id);

    panel.innerHTML = `
        <div class="glass-panel" style="padding:30px;">
            <div class="profile-hero">
                <div class="profile-avatar-large">
                    ${state.current_user.name.split(' ').map(n=>n[0]).join('')}
                </div>
                <div class="profile-identity">
                    <h2>
                        ${escapeHtml(state.current_user.name)}
                        ${state.current_user.is_sme ? '<span class="expert-tag-sme" style="font-size:11px; padding:2px 8px;">SME</span>' : ''}
                    </h2>
                    <div class="profile-sub">
                        <span>Department: <strong>${escapeHtml(state.current_user.department)}</strong></span>
                        <span>•</span>
                        <span>Branch: <strong>${escapeHtml(state.current_user.branch)}</strong></span>
                        <span>•</span>
                        <span>Email: <strong>${escapeHtml(state.current_user.email)}</strong></span>
                    </div>
                </div>
            </div>
            
            <p style="font-size: 14.5px; margin-bottom: 24px;">${escapeHtml(state.current_user.bio || 'No profile biography provided yet.')}</p>

            <div class="profile-stats-row">
                <div class="profile-stat-box">
                    <div class="profile-stat-val">${state.current_user.points}</div>
                    <div class="profile-stat-lbl">Total Points</div>
                </div>
                <div class="profile-stat-box">
                    <div class="profile-stat-val">${state.current_user.badges.length}</div>
                    <div class="profile-stat-lbl">Badges Earned</div>
                </div>
                <div class="profile-stat-box">
                    <div class="profile-stat-val">
                        ${state.posts.filter(p => p.author_id === state.current_user.id && p.status === 'approved').length}
                    </div>
                    <div class="profile-stat-lbl">Playbooks Published</div>
                </div>
            </div>

            <!-- Expertise Skills tags -->
            <div style="margin-bottom:24px;">
                <h4 class="panel-subheading" style="margin-bottom:10px;">My Expertise Tags</h4>
                <div class="expert-skills">
                    ${state.current_user.expertise.length === 0 ? `
                        <span style="font-size:12px; color:var(--text-dark); font-style:italic;">No expertise designated yet. Contact HR/Admin.</span>
                    ` : state.current_user.expertise.map(s => `<span class="skill-tag" style="font-size:12px; padding:4px 10px;">${escapeHtml(s)}</span>`).join('')}
                </div>
            </div>

            <!-- Badges List -->
            <div>
                <h4 class="panel-subheading" style="margin-bottom:12px;">Badges & Recognition</h4>
                <div class="badges-container">
                    ${state.current_user.badges.length === 0 ? `
                        <p style="font-size:12.5px; color:var(--text-dark);">Share playbooks or answer community questions to earn badges!</p>
                    ` : state.current_user.badges.map(bName => {
                        const cat = state.badges_catalog.find(c => c.name === bName) || { icon: '🏅', description: 'Special achievement.' };
                        return `
                            <div class="badge-card">
                                <span class="badge-icon">${cat.icon}</span>
                                <div class="badge-details">
                                    <h4>${escapeHtml(bName)}</h4>
                                    <p>${escapeHtml(cat.description)}</p>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>

        <!-- Mentorship Management -->
        <div class="glass-panel">
            <h3 class="panel-subheading" style="margin-bottom:16px;">Assistance & Mentorship Requests Received</h3>
            <div class="table-responsive">
                <table class="custom-table">
                    <thead>
                        <tr>
                            <th>Requester</th>
                            <th>Topic</th>
                            <th>Message</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${received.length === 0 ? `
                            <tr>
                                <td colspan="5" style="text-align:center; color:var(--text-dark);">No mentorship requests received.</td>
                            </tr>
                        ` : received.map(req => `
                            <tr>
                                <td><strong>${escapeHtml(req.requester_name)}</strong></td>
                                <td>${escapeHtml(req.topic)}</td>
                                <td style="max-width:200px; font-size:12px; color:var(--text-muted);">${escapeHtml(req.message)}</td>
                                <td><span class="badge-status ${req.status}">${req.status}</span></td>
                                <td>
                                    ${req.status === 'pending' ? `
                                        <button class="btn-approve" onclick="updateMentorshipStatus(${req.id}, 'accepted')">Accept</button>
                                        <button class="btn-reject" onclick="updateMentorshipStatus(${req.id}, 'declined')">Decline</button>
                                    ` : `<span style="font-size:11px; color:var(--text-dark);">Closed</span>`}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <div class="glass-panel">
            <h3 class="panel-subheading" style="margin-bottom:16px;">My Mentorship Queries Sent</h3>
            <div class="table-responsive">
                <table class="custom-table">
                    <thead>
                        <tr>
                            <th>Expert</th>
                            <th>Topic</th>
                            <th>Details</th>
                            <th>Status</th>
                            <th>Sent Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sent.length === 0 ? `
                            <tr>
                                <td colspan="5" style="text-align:center; color:var(--text-dark);">You haven't requested help from any experts yet.</td>
                            </tr>
                        ` : sent.map(req => `
                            <tr>
                                <td><strong>${escapeHtml(req.expert_name)}</strong></td>
                                <td>${escapeHtml(req.topic)}</td>
                                <td style="max-width:200px; font-size:12px; color:var(--text-muted);">${escapeHtml(req.message)}</td>
                                <td><span class="badge-status ${req.status}">${req.status}</span></td>
                                <td style="font-size:11px; color:var(--text-dark);">${new Date(req.created_at).toLocaleDateString()}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

async function updateMentorshipStatus(requestId, status) {
    const res = await postAPI('update_mentorship', { request_id: requestId, status });
    if (res) {
        state.mentorship = res.mentorship;
        state.users = res.users;
        
        // Update local session points
        const updatedSelf = res.users.find(u => u.id === state.current_user.id);
        if (updatedSelf) {
            state.current_user = updatedSelf;
            renderHeaderProfile();
        }
        
        showToast(`Request ${status}`, 'success');
        renderProfile();
    }
}

// ----------------------------------------------------
// 6. HR / ADMIN ANALYTICS PANEL
// ----------------------------------------------------
function renderAdminAnalytics() {
    const panel = document.getElementById('panel-admin-analytics');
    
    // Compute analytics details
    const totalPlaybooks = state.posts.filter(p => p.status === 'approved').length;
    const pendingPlaybooks = state.posts.filter(p => p.status === 'pending').length;
    const activeExperts = state.users.filter(u => u.is_sme).length;
    const solvedQA = state.qa.filter(q => q.is_resolved).length;
    
    // Group upvotes by branch
    const branchScores = {};
    const deptScores = {};
    
    state.users.forEach(u => {
        if (!branchScores[u.branch]) branchScores[u.branch] = 0;
        branchScores[u.branch] += u.points;

        if (!deptScores[u.department]) deptScores[u.department] = 0;
        deptScores[u.department] += 1;
    });

    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 24px;">
            <div>
                <h2 class="panel-heading">Ecosystem Command Centre</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Monitor expert coverage, knowledge volume, and branch engagement analytics.</p>
            </div>
        </div>

        <!-- Metrics Grid -->
        <div class="metrics-grid">
            <div class="glass-panel metric-card">
                <div class="metric-icon-box">📊</div>
                <div class="metric-info">
                    <h3>${totalPlaybooks}</h3>
                    <p>Approved Playbooks</p>
                </div>
            </div>
            <div class="glass-panel metric-card">
                <div class="metric-icon-box">🛡️</div>
                <div class="metric-info">
                    <h3>${pendingPlaybooks}</h3>
                    <p>Moderation Pending</p>
                </div>
            </div>
            <div class="glass-panel metric-card">
                <div class="metric-icon-box">🏅</div>
                <div class="metric-info">
                    <h3>${activeExperts}</h3>
                    <p>Designated SMEs</p>
                </div>
            </div>
            <div class="glass-panel metric-card">
                <div class="metric-icon-box">💡</div>
                <div class="metric-info">
                    <h3>${solvedQA}</h3>
                    <p>Discussion Resolves</p>
                </div>
            </div>
        </div>

        <!-- Analytics Visualizations -->
        <div class="analytics-grid">
            
            <!-- SVG Chart 1: Branch Engagement -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom:16px;">Branch Contribution Points</h3>
                <div class="svg-chart-container">
                    ${renderBranchChartSVG(branchScores)}
                </div>
            </div>
            
            <!-- SVG Chart 2: SME Department Count -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom:16px;">SME Department Representation</h3>
                <div class="svg-chart-container">
                    ${renderSmeChartSVG()}
                </div>
            </div>

        </div>

        <div class="glass-panel">
            <h3 class="panel-subheading" style="margin-bottom:16px;">Branch Engagement Index</h3>
            <div class="table-responsive">
                <table class="custom-table">
                    <thead>
                        <tr>
                            <th>Branch Location</th>
                            <th>Total Employees</th>
                            <th>Knowledge Points Generated</th>
                            <th>SMEs Registered</th>
                            <th>Action Required</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${Object.keys(branchScores).map(branch => {
                            const emps = state.users.filter(u=>u.branch === branch);
                            const smes = emps.filter(u=>u.is_sme).length;
                            return `
                                <tr>
                                    <td><strong>${escapeHtml(branch)}</strong></td>
                                    <td>${emps.length} employees</td>
                                    <td style="color:var(--color-secondary); font-weight:700;">${branchScores[branch]} pts</td>
                                    <td>${smes} SMEs</td>
                                    <td>
                                        ${smes === 0 ? `
                                            <span style="color:var(--color-danger); font-size:11px; font-weight:700;">⚠️ No local SMEs. Promote someone.</span>
                                        ` : `<span style="color:var(--color-success); font-size:11px;">✔ Stable</span>`}
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// Draw dynamic SVG charts
function renderBranchChartSVG(scores) {
    const branches = Object.keys(scores);
    const values = Object.values(scores);
    const maxVal = Math.max(...values, 100);
    
    const chartHeight = 150;
    const chartWidth = 350;
    const barWidth = 35;
    const gap = 20;

    let barsHtml = '';
    branches.forEach((branch, index) => {
        const val = scores[branch];
        const pct = val / maxVal;
        const barHeight = pct * 110; // scale to fit comfortably
        
        const x = 30 + index * (barWidth + gap);
        const y = chartHeight - barHeight - 20;
        
        barsHtml += `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" class="chart-bar"></rect>
            <text x="${x + barWidth/2}" y="${chartHeight - 4}" class="chart-label">${escapeHtml(branch)}</text>
            <text x="${x + barWidth/2}" y="${y - 6}" class="chart-value">${val}</text>
        `;
    });

    return `
        <svg width="100%" height="100%" viewBox="0 0 350 150" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="chart-bar-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#00f0ff" />
                    <stop offset="100%" stop-color="#7c3aed" />
                </linearGradient>
            </defs>
            <!-- Grid lines -->
            <line x1="20" y1="130" x2="330" y2="130" stroke="rgba(255,255,255,0.1)" stroke-width="1" />
            <line x1="20" y1="75" x2="330" y2="75" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="4" />
            <line x1="20" y1="20" x2="330" y2="20" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="4" />
            
            ${barsHtml}
        </svg>
    `;
}

function renderSmeChartSVG() {
    // Group SMEs by department
    const depts = {};
    state.users.forEach(u => {
        if (u.is_sme) {
            if (!depts[u.department]) depts[u.department] = 0;
            depts[u.department]++;
        }
    });

    const deptNames = Object.keys(depts);
    const values = Object.values(depts);
    const maxVal = Math.max(...values, 5);

    const chartHeight = 150;
    const barWidth = 35;
    const gap = 20;
    
    let barsHtml = '';
    deptNames.forEach((dept, index) => {
        const val = depts[dept];
        const pct = val / maxVal;
        const barHeight = pct * 110;
        
        const x = 30 + index * (barWidth + gap);
        const y = chartHeight - barHeight - 20;
        
        barsHtml += `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" fill="#10b981" fill-opacity="0.85" class="chart-bar" style="fill: #10b981;"></rect>
            <text x="${x + barWidth/2}" y="${chartHeight - 4}" class="chart-label">${escapeHtml(dept.slice(0, 7))}</text>
            <text x="${x + barWidth/2}" y="${y - 6}" class="chart-value">${val}</text>
        `;
    });

    if (deptNames.length === 0) {
        return `<p style="text-align:center; padding-top:60px; color:var(--text-dark);">No SMEs designated in system yet.</p>`;
    }

    return `
        <svg width="100%" height="100%" viewBox="0 0 350 150" xmlns="http://www.w3.org/2000/svg">
            <line x1="20" y1="130" x2="330" y2="130" stroke="rgba(255,255,255,0.1)" stroke-width="1" />
            ${barsHtml}
        </svg>
    `;
}

// ----------------------------------------------------
// 7. HR / ADMIN MODERATION QUEUE PANEL
// ----------------------------------------------------
function renderAdminModeration() {
    const panel = document.getElementById('panel-admin-moderation');
    
    const pendings = state.posts.filter(p => p.status === 'pending');
    
    // Update red notification badge count in sidebar
    const badge = document.getElementById('mod-queue-badge');
    if (pendings.length > 0) {
        badge.textContent = pendings.length;
        badge.style.display = 'inline-block';
    } else {
        badge.style.display = 'none';
    }

    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 20px;">
            <div>
                <h2 class="panel-heading">Content Moderation Center</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Review employee knowledge contributions prior to publishing them to the org catalog.</p>
            </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:20px;">
            ${pendings.length === 0 ? `
                <div class="glass-panel" style="text-align:center; padding: 40px; color:var(--text-dark);">
                    <h3>✔ Moderation Queue is empty</h3>
                    <p style="margin-top:8px;">All submitted playbooks have been processed.</p>
                </div>
            ` : pendings.map(post => `
                <div class="glass-panel post-item moderation-item" style="border-left: 4px solid var(--color-warning);">
                    <div class="post-header">
                        <div class="post-title-wrapper">
                            <span class="post-category-tag" style="background:rgba(245,158,11,0.12); color:var(--color-warning); border-color:rgba(245,158,11,0.3)">
                                ${post.category}
                            </span>
                            <h3 class="post-title" style="margin-top:4px;">${escapeHtml(post.title)}</h3>
                        </div>
                        <div class="post-meta">
                            <span>Author: <strong>${escapeHtml(post.author_name)}</strong> (${escapeHtml(post.department)})</span>
                            <span>•</span>
                            <span>Submitted: ${timeAgo(post.created_at)}</span>
                        </div>
                    </div>
                    <div class="moderation-body">${escapeHtml(post.content)}</div>
                    
                    <div class="post-footer">
                        <div class="post-tags">
                            ${post.tags.map(t => `<span class="tag-badge">#${escapeHtml(t)}</span>`).join('')}
                        </div>
                        <div class="moderation-actions">
                            <button class="btn-approve" onclick="moderatePost(${post.id}, 'approved')">Approve & Publish</button>
                            <button class="btn-reject" onclick="moderatePost(${post.id}, 'rejected')">Reject / Delete</button>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

async function moderatePost(postId, action) {
    const res = await postAPI('admin_moderate', { post_id: postId, status: action });
    if (res) {
        state.posts = res.posts;
        state.users = res.users;
        showToast(`Playbook ${action} successfully.`, 'success');
        
        // Re-read queue
        renderAdminModeration();
    }
}

// ----------------------------------------------------
// 8. HR / ADMIN SME DESIGNATIONS PANEL
// ----------------------------------------------------
function renderAdminSME() {
    const panel = document.getElementById('panel-admin-sme');
    
    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 20px;">
            <div>
                <h2 class="panel-heading">Subject Matter Expert (SME) Promotions</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Designate specialized expertise to employees, making them discoverable in the directory.</p>
            </div>
        </div>

        <div class="dashboard-layout">
            
            <!-- SME Assignment Form -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom: 16px;">Elevate Employee to SME</h3>
                <form id="assign-sme-form" onsubmit="submitSMEPromotion(event)">
                    <div class="form-group">
                        <label for="sme-employee">Select Employee</label>
                        <select class="form-control" id="sme-employee" required>
                            <option value="">-- Choose employee --</option>
                            ${state.users.map(u => `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.department)} - ${escapeHtml(u.branch)})</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="sme-expertise">Expertise Tags (comma separated)</label>
                        <input type="text" class="form-control" id="sme-expertise" placeholder="e.g. logistics, API Integrations, contract law" required>
                    </div>
                    <div class="form-group">
                        <label for="sme-bio">Update Biography</label>
                        <textarea class="form-control" id="sme-bio" placeholder="Provide professional experience context..." required></textarea>
                    </div>
                    <div style="text-align:right;">
                        <button type="submit" class="btn-primary">Elevate Status</button>
                    </div>
                </form>
            </div>

            <!-- Current SMEs list -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom: 16px;">Active Designated Experts</h3>
                <div class="leaderboard-list">
                    ${state.users.filter(u=>u.is_sme).map(user => `
                        <div class="leader-item" style="padding:12px;">
                            <div class="leader-avatar">${user.name.split(' ').map(n=>n[0]).join('')}</div>
                            <div class="leader-info">
                                <span class="leader-name">${escapeHtml(user.name)}</span>
                                <span class="leader-dept">${escapeHtml(user.department)} // ${escapeHtml(user.branch)}</span>
                                <div style="display:flex; flex-wrap:wrap; gap:3px; margin-top:6px;">
                                    ${user.expertise.map(e=>`<span class="skill-tag" style="font-size:8px; padding:1px 4px;">${escapeHtml(e)}</span>`).join('')}
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>

        </div>
    `;
}

async function submitSMEPromotion(event) {
    event.preventDefault();
    const userId = document.getElementById('sme-employee').value;
    const expertise = document.getElementById('sme-expertise').value;
    const bio = document.getElementById('sme-bio').value;

    if (!userId) {
        showToast('Please select an employee.', 'error');
        return;
    }

    const res = await postAPI('admin_assign_sme', { user_id: userId, expertise, bio });
    if (res) {
        state.users = res.users;
        showToast('Employee promoted to Subject Matter Expert!', 'success');
        
        // Reset form
        document.getElementById('assign-sme-form').reset();
        
        // Reload pane
        renderAdminSME();
    }
}

// ----------------------------------------------------
// 9. HR / ADMIN REWARDS & BADGES PANEL
// ----------------------------------------------------
function renderAdminRewards() {
    const panel = document.getElementById('panel-admin-rewards');
    
    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 20px;">
            <div>
                <h2 class="panel-heading">Rewards & Recognition Portal</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Award appreciation badges to employees, boosting their credibility and points.</p>
            </div>
        </div>

        <div class="dashboard-layout">
            
            <!-- Award Badge Form -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom: 16px;">Distribute System Badge</h3>
                <form id="award-badge-form" onsubmit="submitAwardBadge(event)">
                    <div class="form-group">
                        <label for="award-employee">Select Employee</label>
                        <select class="form-control" id="award-employee" required>
                            <option value="">-- Choose employee --</option>
                            ${state.users.map(u => `<option value="${u.id}">${escapeHtml(u.name)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="award-badge-select">Choose Badge</label>
                        <select class="form-control" id="award-badge-select" required>
                            <option value="">-- Select Badge --</option>
                            ${state.badges_catalog.map(b => `<option value="${b.name}">${b.icon} ${escapeHtml(b.name)}</option>`).join('')}
                        </select>
                    </div>
                    <p style="font-size:11px; color:var(--text-muted); margin-bottom:18px;">
                        Note: Awarding a custom badge will instantly send a notification to the employee and credit <strong>+100 bonus points</strong> to their score.
                    </p>
                    <div style="text-align:right;">
                        <button type="submit" class="btn-primary">Award Badge</button>
                    </div>
                </form>
            </div>

            <!-- Badges Catalog details -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom: 16px;">Ecosystem Badges Catalog</h3>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${state.badges_catalog.map(cat => `
                        <div class="badge-card" style="flex:none;">
                            <span class="badge-icon">${cat.icon}</span>
                            <div class="badge-details">
                                <h4 style="font-size:13px;">${escapeHtml(cat.name)}</h4>
                                <p style="font-size:11px;">${escapeHtml(cat.description)}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>

        </div>
    `;
}

async function submitAwardBadge(event) {
    event.preventDefault();
    const userId = document.getElementById('award-employee').value;
    const badgeName = document.getElementById('award-badge-select').value;
    
    if (!userId || !badgeName) {
        showToast('Please specify employee and badge fields.', 'error');
        return;
    }

    const res = await postAPI('admin_award_badge', { user_id: userId, badge_name: badgeName });
    if (res) {
        state.users = res.users;
        showToast(`Successfully awarded '${badgeName}' badge!`, 'success');
        
        // Reset form
        document.getElementById('award-badge-form').reset();
    }
}

// ----------------------------------------------------
// 10. HR / ADMIN KNOWLEDGE GAPS PANEL
// ----------------------------------------------------
function renderAdminGaps() {
    const panel = document.getElementById('panel-admin-gaps');
    
    // Analyze gaps
    const unansweredQuestions = state.qa.filter(q => q.answers.length === 0);
    
    // Calculate department SME coverage gaps
    const depts = ['Operations', 'Customer Success', 'Engineering', 'Sales', 'HR'];
    const deptSmeCounts = {};
    depts.forEach(d => {
        deptSmeCounts[d] = state.users.filter(u => u.department === d && u.is_sme).length;
    });

    panel.innerHTML = `
        <div class="feed-title-bar" style="margin-bottom: 20px;">
            <div>
                <h2 class="panel-heading">Ecosystem Knowledge Gaps</h2>
                <p style="color:var(--text-muted); font-size:13.5px;">Identify unanswered queries and thin SME coverage sectors to target content campaigns.</p>
            </div>
        </div>

        <div class="dashboard-layout">
            
            <!-- Unanswered Questions -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom:16px;">Unanswered Questions (Need playbooks)</h3>
                ${unansweredQuestions.length === 0 ? `
                    <p style="color:var(--text-success); font-size:13px;">✔ All questions in Q&A forums have replies.</p>
                ` : unansweredQuestions.map(q => `
                    <div class="glass-card" style="margin-bottom:12px;">
                        <h4 style="font-size:14px; margin-bottom:6px;">${escapeHtml(q.title)}</h4>
                        <p style="font-size:12px; color:var(--text-muted); margin-bottom:8px;">
                            Asked by ${escapeHtml(q.author_name)} • ${timeAgo(q.created_at)}
                        </p>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div class="post-tags">
                                ${q.tags.map(t=>`<span class="tag-badge" style="font-size:9px;">#${escapeHtml(t)}</span>`).join('')}
                            </div>
                            <button class="btn-primary" style="font-size:10px; padding:4px 8px;" onclick="routeTo('qa')">Answer Thread</button>
                        </div>
                    </div>
                `).join('')}
            </div>

            <!-- SME Coverage Gap by Department -->
            <div class="glass-panel">
                <h3 class="panel-subheading" style="margin-bottom:16px;">Department Expert Distribution</h3>
                <div class="table-responsive">
                    <table class="custom-table" style="font-size:13px;">
                        <thead>
                            <tr>
                                <th>Department</th>
                                <th>Active SMEs</th>
                                <th>Coverage Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${depts.map(d => {
                                const count = deptSmeCounts[d];
                                let statusHtml = '';
                                if (count === 0) {
                                    statusHtml = `<span style="color:var(--color-danger); font-weight:700;">🚨 CRITICAL GAP (0 Experts)</span>`;
                                } else if (count === 1) {
                                    statusHtml = `<span style="color:var(--color-warning);">⚠️ Thin Coverage (1 Expert)</span>`;
                                } else {
                                    statusHtml = `<span style="color:var(--color-success);">✔ Adequate (${count} Experts)</span>`;
                                }
                                return `
                                    <tr>
                                        <td><strong>${escapeHtml(d)}</strong></td>
                                        <td>${count} SMEs</td>
                                        <td>${statusHtml}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="margin-top:14px; background:rgba(255,255,255,0.02); padding:10px; border-radius:6px; border:1px dashed var(--border-glass);">
                    <p style="font-size:11px; color:var(--text-muted);">
                        *Tip: Assign Subject Matter Expert tags to active knowledge contributors in critical gap departments to balance knowledge discovery pathways.
                    </p>
                </div>
            </div>

        </div>
    `;
}

// ----------------------------------------------------
// GLOBAL SEARCH IMPLEMENTATION
// ----------------------------------------------------
function applyGlobalSearch(query) {
    if (activeTab !== 'playbooks' && activeTab !== 'qa' && activeTab !== 'directory') {
        // Redirect to playbooks tab to show results
        routeTo('playbooks');
        document.getElementById('global-search-input').value = query;
        document.getElementById('global-search-input').focus();
    }

    if (activeTab === 'playbooks') {
        const posts = document.querySelectorAll('#panel-playbooks .post-item');
        posts.forEach(el => {
            const text = el.textContent.toLowerCase();
            if (text.includes(query)) {
                el.style.display = 'block';
            } else {
                el.style.display = 'none';
            }
        });
    } else if (activeTab === 'qa') {
        const questions = document.querySelectorAll('#panel-qa .qa-item');
        questions.forEach(el => {
            const text = el.textContent.toLowerCase();
            if (text.includes(query)) {
                el.style.display = 'block';
            } else {
                el.style.display = 'none';
            }
        });
    } else if (activeTab === 'directory') {
        const experts = document.querySelectorAll('#panel-directory .expert-card');
        experts.forEach(el => {
            const text = el.textContent.toLowerCase();
            if (text.includes(query)) {
                el.parentElement.style.display = 'block';
            } else {
                el.parentElement.style.display = 'none';
            }
        });
    }
}

// ----------------------------------------------------
// MODAL & UI UTILITIES
// ----------------------------------------------------
function showModal(title, htmlContent) {
    const container = document.getElementById('modal-container');
    const dialog = document.getElementById('modal-dialog-content');
    
    dialog.innerHTML = `
        <div class="modal-header">
            <h2>${escapeHtml(title)}</h2>
            <button class="modal-close-btn" onclick="closeModal()">×</button>
        </div>
        <div class="modal-body">
            ${htmlContent}
        </div>
    `;
    
    container.classList.add('active');
}

function closeModal() {
    const container = document.getElementById('modal-container');
    container.classList.remove('active');
}

// Toast System
function showToast(message, type = 'success') {
    const wrapper = document.getElementById('toast-wrapper');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    toast.innerHTML = `
        <span>${escapeHtml(message)}</span>
        <span style="cursor:pointer; font-weight:bold; margin-left:12px;" onclick="this.parentElement.remove()">×</span>
    `;
    
    wrapper.appendChild(toast);
    
    // Auto remove after 4.5s
    setTimeout(() => {
        toast.remove();
    }, 4500);
}

// Helpers
function escapeHtml(unsafe) {
    if (unsafe === null || unsafe === undefined) return '';
    return String(unsafe)
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function timeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);
    
    if (seconds < 60) return 'Just now';
    
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    return `${days}d ago`;
}
