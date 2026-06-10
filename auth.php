<?php
// auth.php - Session and Mock User Authentication

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__ . '/db.php';

function auth_get_user() {
    $db = db_read();
    
    // Default to Marcus Vance (ID 1) if not logged in
    if (!isset($_SESSION['user_id'])) {
        $_SESSION['user_id'] = 1;
    }
    
    $user_id = $_SESSION['user_id'];
    
    foreach ($db['users'] as $user) {
        if ($user['id'] == $user_id) {
            return $user;
        }
    }
    
    // Fallback if user is deleted or missing
    return $db['users'][0];
}

function auth_set_user($user_id) {
    $db = db_read();
    foreach ($db['users'] as $user) {
        if ($user['id'] == $user_id) {
            $_SESSION['user_id'] = (int)$user_id;
            return $user;
        }
    }
    return false;
}

function auth_logout() {
    unset($_SESSION['user_id']);
    session_destroy();
}
