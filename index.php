<?php
// index.php - Front-end Page Shell
require_once __DIR__ . '/auth.php';
$current_user = auth_get_user();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Nexus // Expertise & Knowledge Ecosystem</title>
    
    <!-- Google Fonts: Outfit & Inter -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    
    <!-- Stylesheets -->
    <link rel="stylesheet" href="assets/style.css">
</head>
<body>
    <div class="app-container">
        
        <!-- Global Header -->
        <header class="app-header">
            <div class="header-brand">
                <div class="brand-logo">
                    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect width="32" height="32" rx="8" fill="url(#brand-grad)" />
                        <path d="M9 9H13L19 23H15L9 9Z" fill="white" />
                        <path d="M19 9H23L17 23H13L19 9Z" fill="white" fill-opacity="0.6" />
                        <circle cx="16" cy="16" r="3" fill="#00f0ff" />
                        <defs>
                            <linearGradient id="brand-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                                <stop stop-color="#6366f1" />
                                <stop offset="1" stop-color="#a855f7" />
                            </linearGradient>
                        </defs>
                    </svg>
                </div>
                <div class="brand-text">
                    <h1>NEXUS</h1>
                    <span>Knowledge Hub</span>
                </div>
            </div>
            
            <!-- Global search across all playbooks/Q&A -->
            <div class="header-search">
                <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <input type="text" id="global-search-input" placeholder="Search expertise, playbooks, colleagues, tags...">
            </div>
            
            <div class="header-actions">
                <!-- Notifications Bell -->
                <div class="notification-trigger" id="notif-bell-btn">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                    <span class="notification-badge" id="notif-badge" style="display:none;">0</span>
                    
                    <!-- Notifications Dropdown -->
                    <div class="notif-dropdown" id="notif-dropdown-menu">
                        <div class="notif-header">
                            <h3>Notifications</h3>
                            <button id="notif-clear-btn">Clear All</button>
                        </div>
                        <div class="notif-list" id="notif-list-container">
                            <div class="notif-empty">No new notifications</div>
                        </div>
                    </div>
                </div>
                
                <!-- Quick User Switcher for Assessment -->
                <div class="user-switcher-container">
                    <label for="active-user-select">Role Tester:</label>
                    <select id="active-user-select" class="custom-select">
                        <!-- Filled dynamically -->
                    </select>
                </div>
                
                <!-- Active Profile Header Segment -->
                <div class="active-user-profile" id="header-profile-info">
                    <div class="user-avatar" id="header-user-avatar">?</div>
                    <div class="user-meta">
                        <span class="user-name" id="header-user-name">Loading...</span>
                        <span class="user-role-badge" id="header-user-badge">-</span>
                    </div>
                </div>
            </div>
        </header>
        
        <!-- App Workspace -->
        <div class="app-workspace">
            
            <!-- Left Navigation Sidebar -->
            <aside class="app-sidebar">
                
                <!-- Navigation Sections -->
                <div class="sidebar-section">
                    <div class="section-label">Employee Portal</div>
                    <nav class="sidebar-nav">
                        <a href="#feed" class="nav-item active" data-tab="feed">
                            <span class="nav-icon">📊</span>
                            Dashboard Feed
                        </a>
                        <a href="#playbooks" class="nav-item" data-tab="playbooks">
                            <span class="nav-icon">📚</span>
                            Playbooks & Guides
                        </a>
                        <a href="#qa" class="nav-item" data-tab="qa">
                            <span class="nav-icon">💬</span>
                            Q&A Discussions
                        </a>
                        <a href="#directory" class="nav-item" data-tab="directory">
                            <span class="nav-icon">🔍</span>
                            Expert Directory
                        </a>
                        <a href="#profile" class="nav-item" data-tab="profile">
                            <span class="nav-icon">👤</span>
                            My Profile & Mentorship
                        </a>
                    </nav>
                </div>
                
                <div class="sidebar-section admin-only-section" id="sidebar-admin-section" style="display:none;">
                    <div class="section-label">HR / Admin Command Centre</div>
                    <nav class="sidebar-nav">
                        <a href="#admin-analytics" class="nav-item" data-tab="admin-analytics">
                            <span class="nav-icon">📈</span>
                            Ecosystem Analytics
                        </a>
                        <a href="#admin-moderation" class="nav-item" data-tab="admin-moderation">
                            <span class="nav-icon">🛡️</span>
                            Moderation Queue
                            <span class="sidebar-badge" id="mod-queue-badge" style="display:none;">0</span>
                        </a>
                        <a href="#admin-sme" class="nav-item" data-tab="admin-sme">
                            <span class="nav-icon">🏅</span>
                            SME Designations
                        </a>
                        <a href="#admin-rewards" class="nav-item" data-tab="admin-rewards">
                            <span class="nav-icon">🎁</span>
                            Rewards & Recognition
                        </a>
                        <a href="#admin-gaps" class="nav-item" data-tab="admin-gaps">
                            <span class="nav-icon">⚠️</span>
                            Knowledge Gaps
                        </a>
                    </nav>
                </div>
                
                <!-- Sidebar footer with system info -->
                <div class="sidebar-footer">
                    <div class="footer-stats">
                        <div class="stat-row"><span>Backend:</span> <strong>PHP 8.2</strong></div>
                        <div class="stat-row"><span>Database:</span> <strong>JSON-DB</strong></div>
                        <div class="stat-row"><span>Workspace:</span> <strong>Multi-branch</strong></div>
                    </div>
                </div>
                
            </aside>
            
            <!-- Main Content Panels -->
            <main class="app-content">
                
                <!-- Dynamic View Wrapper -->
                <div class="content-panel active" id="panel-feed">
                    <!-- Dashboard Feed Content -->
                </div>
                
                <div class="content-panel" id="panel-playbooks">
                    <!-- Playbooks Library Content -->
                </div>
                
                <div class="content-panel" id="panel-qa">
                    <!-- Q&A Discussions Content -->
                </div>
                
                <div class="content-panel" id="panel-directory">
                    <!-- Expert Directory Content -->
                </div>
                
                <div class="content-panel" id="panel-profile">
                    <!-- My Profile Panel Content -->
                </div>
                
                <!-- Admin Panels -->
                <div class="content-panel" id="panel-admin-analytics">
                    <!-- Admin Analytics Content -->
                </div>
                
                <div class="content-panel" id="panel-admin-moderation">
                    <!-- Moderation Queue Content -->
                </div>
                
                <div class="content-panel" id="panel-admin-sme">
                    <!-- SME Designations Content -->
                </div>
                
                <div class="content-panel" id="panel-admin-rewards">
                    <!-- Rewards Content -->
                </div>
                
                <div class="content-panel" id="panel-admin-gaps">
                    <!-- Knowledge Gaps Content -->
                </div>
                
            </main>
            
        </div>
    </div>
    
    <!-- Modal Overlays (Playbook form, Ask Question, Request Mentorship, etc.) -->
    <div class="modal-backdrop" id="modal-container">
        <div class="modal-dialog" id="modal-dialog-content">
            <!-- Injected dynamically -->
        </div>
    </div>
    
    <!-- Toast Notifications -->
    <div class="toast-container" id="toast-wrapper"></div>
    
    <!-- Core Application JavaScript -->
    <script src="assets/app.js"></script>
</body>
</html>
