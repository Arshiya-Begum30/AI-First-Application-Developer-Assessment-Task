<?php
// api.php - REST API Controller
header('Content-Type: application/json');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

// Helper to send JSON error
function send_error($message, $code = 400) {
    http_response_code($code);
    echo json_encode(['success' => false, 'error' => $message]);
    exit;
}

// Helper to send JSON success
function send_success($data = []) {
    echo json_encode(array_merge(['success' => true], $data));
    exit;
}

// Read JSON input body if present
$input = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    if (!empty($raw)) {
        $input = json_decode($raw, true) ?: [];
    }
    // Fallback to $_POST if not JSON
    if (empty($input)) {
        $input = $_POST;
    }
}

$action = isset($_GET['action']) ? $_GET['action'] : '';

// 1. GET STATE - returns current session user & all db collections
if ($action === 'get_state') {
    $db = db_read();
    $current_user = auth_get_user();
    
    // Add current user to response
    send_success([
        'current_user' => $current_user,
        'users' => $db['users'],
        'posts' => $db['posts'],
        'qa' => $db['qa'],
        'mentorship' => $db['mentorship'],
        'notifications' => $db['notifications'],
        'badges_catalog' => $db['badges_catalog']
    ]);
}

// 2. SWITCH USER
if ($action === 'switch_user') {
    $user_id = isset($input['user_id']) ? (int)$input['user_id'] : 0;
    $user = auth_set_user($user_id);
    if ($user) {
        send_success(['current_user' => $user]);
    } else {
        send_error('User not found');
    }
}

// 3. CREATE PLAYBOOK / POST
if ($action === 'create_post') {
    $db = db_read();
    $current_user = auth_get_user();
    
    $title = isset($input['title']) ? trim($input['title']) : '';
    $category = isset($input['category']) ? trim($input['category']) : '';
    $content = isset($input['content']) ? trim($input['content']) : '';
    $tags_raw = isset($input['tags']) ? $input['tags'] : '';
    
    if (empty($title) || empty($category) || empty($content)) {
        send_error('Title, Category, and Content are required fields.');
    }
    
    // Parse tags
    $tags = [];
    if (is_array($tags_raw)) {
        $tags = $tags_raw;
    } elseif (!empty($tags_raw)) {
        $tags = array_filter(array_map('trim', explode(',', $tags_raw)));
    }
    
    // Auto-approve if created by Admin
    $status = ($current_user['role'] === 'admin') ? 'approved' : 'pending';
    
    // Determine new ID
    $new_id = 1;
    foreach ($db['posts'] as $p) {
        if ($p['id'] >= $new_id) {
            $new_id = $p['id'] + 1;
        }
    }
    
    // Generate dynamic mock attachments based on tags
    $attachments = [];
    foreach ($tags as $t) {
        $lt = strtolower(trim($t));
        if ($lt === 'template') {
            $attachments[] = ['type' => 'template', 'name' => 'Custom-Process-Template.docx', 'url' => '#'];
        } elseif ($lt === 'document' || $lt === 'checklist' || $lt === 'guideline' || $lt === 'sop') {
            $attachments[] = ['type' => 'document', 'name' => 'Operational-Guidelines.pdf', 'url' => '#'];
        } elseif ($lt === 'video' || $lt === 'tutorial' || $lt === 'training') {
            $attachments[] = ['type' => 'video', 'name' => 'Expert-Walkthrough-Brief.mp4', 'url' => '#'];
        } elseif ($lt === 'slides' || $lt === 'presentation' || $lt === 'deck') {
            $attachments[] = ['type' => 'presentation', 'name' => 'Project-Briefing-Deck.pptx', 'url' => '#'];
        }
    }

    $new_post = [
        'id' => $new_id,
        'title' => $title,
        'author_id' => $current_user['id'],
        'author_name' => $current_user['name'],
        'department' => $current_user['department'],
        'category' => $category,
        'content' => $content,
        'status' => $status,
        'upvotes' => 0,
        'upvoted_by' => [],
        'tags' => array_values($tags),
        'attachments' => $attachments,
        'created_at' => date('c')
    ];
    
    $db['posts'][] = $new_post;
    
    // If Admin, reward points directly, else notify admins
    if ($status === 'approved') {
        // Find index of author and award 20 points
        foreach ($db['users'] as &$u) {
            if ($u['id'] === $current_user['id']) {
                $u['points'] += 20;
                
                // Check if they deserve Rising Star badge
                if ($u['points'] >= 100 && !in_array('Rising Star', $u['badges'])) {
                    $u['badges'][] = 'Rising Star';
                }
                
                // SOP Guru Check
                $sop_count = 0;
                foreach ($db['posts'] as $post) {
                    if ($post['author_id'] === $u['id'] && $post['status'] === 'approved' && in_array('Standard Operating Procedures (SOPs)', $post['tags'])) {
                        $sop_count++;
                    }
                }
                if ($sop_count >= 3 && !in_array('SOP Guru', $u['badges'])) {
                    $u['badges'][] = 'SOP Guru';
                }
                break;
            }
        }
    } else {
        // Send a notification to Admin users about new submission
        $notif_id = 1;
        foreach ($db['notifications'] as $n) {
            if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
        }
        foreach ($db['users'] as $u) {
            if ($u['role'] === 'admin') {
                $db['notifications'][] = [
                    'id' => $notif_id++,
                    'user_id' => $u['id'],
                    'message' => "New playbook submitted by {$current_user['name']}: \"{$title}\" requires moderation approval.",
                    'read' => false,
                    'created_at' => date('c')
                ];
            }
        }
    }
    
    db_write($db);
    send_success(['posts' => $db['posts'], 'users' => $db['users']]);
}

// 4. UPVOTE POST
if ($action === 'vote_post') {
    $db = db_read();
    $current_user = auth_get_user();
    
    $post_id = isset($input['post_id']) ? (int)$input['post_id'] : 0;
    
    $found_index = -1;
    for ($i = 0; $i < count($db['posts']); $i++) {
        if ($db['posts'][$i]['id'] === $post_id) {
            $found_index = $i;
            break;
        }
    }
    
    if ($found_index === -1) {
        send_error('Post not found.');
    }
    
    $post = &$db['posts'][$found_index];
    $author_id = $post['author_id'];
    
    // Toggle upvote
    $voted_index = array_search($current_user['id'], $post['upvoted_by']);
    $point_diff = 0;
    
    if ($voted_index !== false) {
        // Undo upvote
        array_splice($post['upvoted_by'], $voted_index, 1);
        $post['upvotes']--;
        $point_diff = -10; // Deduct 10 points from author
    } else {
        // Cast upvote
        $post['upvoted_by'][] = $current_user['id'];
        $post['upvotes']++;
        $point_diff = 10; // Award 10 points to author
    }
    
    // Update author's points
    foreach ($db['users'] as &$u) {
        if ($u['id'] === $author_id) {
            $u['points'] += $point_diff;
            if ($u['points'] < 0) $u['points'] = 0;
            
            // Re-evaluate badges
            if ($u['points'] >= 100 && !in_array('Rising Star', $u['badges'])) {
                $u['badges'][] = 'Rising Star';
            }
            
            // Knowledge Champion Badge Check (25+ upvotes on an article)
            if ($post['upvotes'] >= 25 && !in_array('Knowledge Champion', $u['badges'])) {
                $u['badges'][] = 'Knowledge Champion';
            }
            break;
        }
    }
    
    db_write($db);
    send_success(['posts' => $db['posts'], 'users' => $db['users']]);
}

// 5. ASK A QUESTION (Q&A)
if ($action === 'ask_question') {
    $db = db_read();
    $current_user = auth_get_user();
    
    $title = isset($input['title']) ? trim($input['title']) : '';
    $content = isset($input['content']) ? trim($input['content']) : '';
    $tags_raw = isset($input['tags']) ? $input['tags'] : '';
    
    if (empty($title) || empty($content)) {
        send_error('Title and description content are required.');
    }
    
    $tags = [];
    if (is_array($tags_raw)) {
        $tags = $tags_raw;
    } elseif (!empty($tags_raw)) {
        $tags = array_filter(array_map('trim', explode(',', $tags_raw)));
    }
    
    $new_id = 1;
    foreach ($db['qa'] as $q) {
        if ($q['id'] >= $new_id) $new_id = $q['id'] + 1;
    }
    
    $new_q = [
        'id' => $new_id,
        'title' => $title,
        'author_id' => $current_user['id'],
        'author_name' => $current_user['name'],
        'content' => $content,
        'tags' => array_values($tags),
        'created_at' => date('c'),
        'answers' => [],
        'is_resolved' => false
    ];
    
    $db['qa'][] = $new_q;
    
    db_write($db);
    send_success(['qa' => $db['qa']]);
}

// 6. ANSWER A QUESTION (Q&A)
if ($action === 'answer_question') {
    $db = db_read();
    $current_user = auth_get_user();
    
    $question_id = isset($input['question_id']) ? (int)$input['question_id'] : 0;
    $content = isset($input['content']) ? trim($input['content']) : '';
    
    if (empty($content)) {
        send_error('Answer content cannot be empty.');
    }
    
    $q_index = -1;
    for ($i = 0; $i < count($db['qa']); $i++) {
        if ($db['qa'][$i]['id'] === $question_id) {
            $q_index = $i;
            break;
        }
    }
    
    if ($q_index === -1) {
        send_error('Question not found.');
    }
    
    $new_ans_id = 1;
    foreach ($db['qa'][$q_index]['answers'] as $ans) {
        if ($ans['id'] >= $new_ans_id) $new_ans_id = $ans['id'] + 1;
    }
    
    $new_answer = [
        'id' => $new_ans_id,
        'author_id' => $current_user['id'],
        'author_name' => $current_user['name'],
        'content' => $content,
        'created_at' => date('c'),
        'is_accepted' => false
    ];
    
    $db['qa'][$q_index]['answers'][] = $new_answer;
    
    // Notify the question owner
    $owner_id = $db['qa'][$q_index]['author_id'];
    if ($owner_id !== $current_user['id']) {
        $notif_id = 1;
        foreach ($db['notifications'] as $n) {
            if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
        }
        $db['notifications'][] = [
            'id' => $notif_id,
            'user_id' => $owner_id,
            'message' => "{$current_user['name']} answered your question: \"{$db['qa'][$q_index]['title']}\"",
            'read' => false,
            'created_at' => date('c')
        ];
    }
    
    db_write($db);
    send_success(['qa' => $db['qa']]);
}

// 7. ACCEPT ANSWER (Q&A)
if ($action === 'accept_answer') {
    $db = db_read();
    $current_user = auth_get_user();
    
    $question_id = isset($input['question_id']) ? (int)$input['question_id'] : 0;
    $answer_id = isset($input['answer_id']) ? (int)$input['answer_id'] : 0;
    
    $q_index = -1;
    for ($i = 0; $i < count($db['qa']); $i++) {
        if ($db['qa'][$i]['id'] === $question_id) {
            $q_index = $i;
            break;
        }
    }
    
    if ($q_index === -1) {
        send_error('Question not found.');
    }
    
    $question = &$db['qa'][$q_index];
    
    // Only the question author (or Admin) can accept answers
    if ($question['author_id'] !== $current_user['id'] && $current_user['role'] !== 'admin') {
        send_error('Only the author of the question can accept answers.');
    }
    
    $ans_index = -1;
    for ($j = 0; $j < count($question['answers']); $j++) {
        if ($question['answers'][$j]['id'] === $answer_id) {
            $ans_index = $j;
            break;
        }
    }
    
    if ($ans_index === -1) {
        send_error('Answer not found.');
    }
    
    // Mark as accepted
    $question['is_resolved'] = true;
    $question['answers'][$ans_index]['is_accepted'] = true;
    $solver_id = $question['answers'][$ans_index]['author_id'];
    
    // Reward solver with 50 points and Problem Solver badge
    foreach ($db['users'] as &$u) {
        if ($u['id'] === $solver_id) {
            $u['points'] += 50;
            if (!in_array('Problem Solver', $u['badges'])) {
                $u['badges'][] = 'Problem Solver';
            }
            if ($u['points'] >= 100 && !in_array('Rising Star', $u['badges'])) {
                $u['badges'][] = 'Rising Star';
            }
            break;
        }
    }
    
    // Notify the solver
    $notif_id = 1;
    foreach ($db['notifications'] as $n) {
        if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
    }
    $db['notifications'][] = [
        'id' => $notif_id,
        'user_id' => $solver_id,
        'message' => "Your answer on \"{$question['title']}\" was accepted! +50 pts awarded.",
        'read' => false,
        'created_at' => date('c')
    ];
    
    db_write($db);
    send_success(['qa' => $db['qa'], 'users' => $db['users']]);
}

// 8. REQUEST MENTORSHIP
if ($action === 'request_mentorship') {
    $db = db_read();
    $current_user = auth_get_user();
    
    $expert_id = isset($input['expert_id']) ? (int)$input['expert_id'] : 0;
    $topic = isset($input['topic']) ? trim($input['topic']) : '';
    $message = isset($input['message']) ? trim($input['message']) : '';
    
    if (empty($topic) || empty($message) || $expert_id <= 0) {
        send_error('Expert, Topic, and Message fields are required.');
    }
    
    // Find expert info
    $expert_name = '';
    foreach ($db['users'] as $u) {
        if ($u['id'] === $expert_id) {
            $expert_name = $u['name'];
            break;
        }
    }
    
    if (empty($expert_name)) {
        send_error('Expert profile not found.');
    }
    
    $new_id = 1;
    foreach ($db['mentorship'] as $m) {
        if ($m['id'] >= $new_id) $new_id = $m['id'] + 1;
    }
    
    $new_request = [
        'id' => $new_id,
        'requester_id' => $current_user['id'],
        'requester_name' => $current_user['name'],
        'expert_id' => $expert_id,
        'expert_name' => $expert_name,
        'topic' => $topic,
        'message' => $message,
        'status' => 'pending',
        'created_at' => date('c')
    ];
    
    $db['mentorship'][] = $new_request;
    
    // Notify the expert
    $notif_id = 1;
    foreach ($db['notifications'] as $n) {
        if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
    }
    $db['notifications'][] = [
        'id' => $notif_id,
        'user_id' => $expert_id,
        'message' => "{$current_user['name']} has requested mentorship on \"{$topic}\".",
        'read' => false,
        'created_at' => date('c')
    ];
    
    db_write($db);
    send_success(['mentorship' => $db['mentorship']]);
}

// 9. UPDATE MENTORSHIP STATUS (Accept / Decline)
if ($action === 'update_mentorship') {
    $db = db_read();
    $current_user = auth_get_user();
    
    $request_id = isset($input['request_id']) ? (int)$input['request_id'] : 0;
    $status = isset($input['status']) ? trim($input['status']) : ''; // 'accepted' or 'declined'
    
    if ($status !== 'accepted' && $status !== 'declined') {
        send_error('Invalid status.');
    }
    
    $req_index = -1;
    for ($i = 0; $i < count($db['mentorship']); $i++) {
        if ($db['mentorship'][$i]['id'] === $request_id) {
            $req_index = $i;
            break;
        }
    }
    
    if ($req_index === -1) {
        send_error('Mentorship request not found.');
    }
    
    $req = &$db['mentorship'][$req_index];
    
    if ($req['expert_id'] !== $current_user['id']) {
        send_error('Only the selected expert can update this request.');
    }
    
    $req['status'] = $status;
    $requester_id = $req['requester_id'];
    
    // Notify requester
    $notif_id = 1;
    foreach ($db['notifications'] as $n) {
        if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
    }
    $db['notifications'][] = [
        'id' => $notif_id,
        'user_id' => $requester_id,
        'message' => "{$current_user['name']} has " . ($status === 'accepted' ? 'accepted' : 'declined') . " your mentorship request on \"{$req['topic']}\".",
        'read' => false,
        'created_at' => date('c')
    ];
    
    // If accepted, reward expert with 30 points
    if ($status === 'accepted') {
        foreach ($db['users'] as &$u) {
            if ($u['id'] === $current_user['id']) {
                $u['points'] += 30;
                
                // Verify Master Mentor badge (accepted 3+ mentorships)
                $accepted_mentorships = 0;
                foreach ($db['mentorship'] as $m) {
                    if ($m['expert_id'] === $u['id'] && $m['status'] === 'accepted') {
                        $accepted_mentorships++;
                    }
                }
                if ($accepted_mentorships >= 3 && !in_array('Master Mentor', $u['badges'])) {
                    $u['badges'][] = 'Master Mentor';
                }
                if ($u['points'] >= 100 && !in_array('Rising Star', $u['badges'])) {
                    $u['badges'][] = 'Rising Star';
                }
                break;
            }
        }
    }
    
    db_write($db);
    send_success(['mentorship' => $db['mentorship'], 'users' => $db['users']]);
}

// 10. ADMIN MODERATE POST
if ($action === 'admin_moderate') {
    $db = db_read();
    $current_user = auth_get_user();
    
    if ($current_user['role'] !== 'admin') {
        send_error('Permission denied. Admin authorization required.', 403);
    }
    
    $post_id = isset($input['post_id']) ? (int)$input['post_id'] : 0;
    $status = isset($input['status']) ? trim($input['status']) : ''; // 'approved' or 'rejected'
    
    $p_index = -1;
    for ($i = 0; $i < count($db['posts']); $i++) {
        if ($db['posts'][$i]['id'] === $post_id) {
            $p_index = $i;
            break;
        }
    }
    
    if ($p_index === -1) {
        send_error('Post not found.');
    }
    
    $post = &$db['posts'][$p_index];
    $author_id = $post['author_id'];
    
    if ($status === 'approved') {
        $post['status'] = 'approved';
        
        // Reward author with 20 points
        foreach ($db['users'] as &$u) {
            if ($u['id'] === $author_id) {
                $u['points'] += 20;
                if ($u['points'] >= 100 && !in_array('Rising Star', $u['badges'])) {
                    $u['badges'][] = 'Rising Star';
                }
                
                // SOP Guru Check
                $sop_count = 0;
                foreach ($db['posts'] as $p) {
                    if ($p['author_id'] === $u['id'] && $p['status'] === 'approved' && in_array('Standard Operating Procedures (SOPs)', $p['tags'])) {
                        $sop_count++;
                    }
                }
                if ($sop_count >= 3 && !in_array('SOP Guru', $u['badges'])) {
                    $u['badges'][] = 'SOP Guru';
                }
                break;
            }
        }
        
        // Notify author
        $notif_id = 1;
        foreach ($db['notifications'] as $n) {
            if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
        }
        $db['notifications'][] = [
            'id' => $notif_id,
            'user_id' => $author_id,
            'message' => "Your playbook \"{$post['title']}\" was approved by HR! +20 pts awarded.",
            'read' => false,
            'created_at' => date('c')
        ];
        
    } elseif ($status === 'rejected') {
        // Remove the post
        array_splice($db['posts'], $p_index, 1);
        
        // Notify author
        $notif_id = 1;
        foreach ($db['notifications'] as $n) {
            if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
        }
        $db['notifications'][] = [
            'id' => $notif_id,
            'user_id' => $author_id,
            'message' => "Your playbook draft \"{$post['title']}\" was rejected/removed during moderation.",
            'read' => false,
            'created_at' => date('c')
        ];
    } else {
        send_error('Invalid moderation action.');
    }
    
    db_write($db);
    send_success(['posts' => $db['posts'], 'users' => $db['users']]);
}

// 11. ADMIN PROMOTE TO SME
if ($action === 'admin_assign_sme') {
    $db = db_read();
    $current_user = auth_get_user();
    
    if ($current_user['role'] !== 'admin') {
        send_error('Permission denied. Admin authorization required.', 403);
    }
    
    $target_user_id = isset($input['user_id']) ? (int)$input['user_id'] : 0;
    $expertise_raw = isset($input['expertise']) ? $input['expertise'] : [];
    $bio = isset($input['bio']) ? trim($input['bio']) : '';
    
    $u_index = -1;
    for ($i = 0; $i < count($db['users']); $i++) {
        if ($db['users'][$i]['id'] === $target_user_id) {
            $u_index = $i;
            break;
        }
    }
    
    if ($u_index === -1) {
        send_error('Target employee not found.');
    }
    
    $target_user = &$db['users'][$u_index];
    $target_user['is_sme'] = true;
    
    $expertise = [];
    if (is_array($expertise_raw)) {
        $expertise = $expertise_raw;
    } elseif (!empty($expertise_raw)) {
        $expertise = array_filter(array_map('trim', explode(',', $expertise_raw)));
    }
    
    // Add expertise tags uniquely
    $target_user['expertise'] = array_values(array_unique(array_merge($target_user['expertise'], $expertise)));
    
    if (!empty($bio)) {
        $target_user['bio'] = $bio;
    }
    
    // Award Expert Pioneer badge
    if (!in_array('Expert Pioneer', $target_user['badges'])) {
        $target_user['badges'][] = 'Expert Pioneer';
    }
    
    // Notify employee
    $notif_id = 1;
    foreach ($db['notifications'] as $n) {
        if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
    }
    $db['notifications'][] = [
        'id' => $notif_id,
        'user_id' => $target_user_id,
        'message' => "Congratulations! You have been designated as a Subject Matter Expert (SME) in: " . implode(', ', $expertise),
        'read' => false,
        'created_at' => date('c')
    ];
    
    db_write($db);
    send_success(['users' => $db['users']]);
}

// 12. ADMIN AWARD BADGE
if ($action === 'admin_award_badge') {
    $db = db_read();
    $current_user = auth_get_user();
    
    if ($current_user['role'] !== 'admin') {
        send_error('Permission denied. Admin authorization required.', 403);
    }
    
    $target_user_id = isset($input['user_id']) ? (int)$input['user_id'] : 0;
    $badge_name = isset($input['badge_name']) ? trim($input['badge_name']) : '';
    
    if (empty($badge_name)) {
        send_error('Badge name is required.');
    }
    
    // Verify badge exists in catalog
    $badge_exists = false;
    foreach ($db['badges_catalog'] as $cat) {
        if ($cat['name'] === $badge_name) {
            $badge_exists = true;
            break;
        }
    }
    
    if (!$badge_exists) {
        send_error('Badge name not found in system catalog.');
    }
    
    $u_index = -1;
    for ($i = 0; $i < count($db['users']); $i++) {
        if ($db['users'][$i]['id'] === $target_user_id) {
            $u_index = $i;
            break;
        }
    }
    
    if ($u_index === -1) {
        send_error('Target employee not found.');
    }
    
    $target_user = &$db['users'][$u_index];
    
    if (in_array($badge_name, $target_user['badges'])) {
        send_error("Employee already has the '{$badge_name}' badge.");
    }
    
    $target_user['badges'][] = $badge_name;
    $target_user['points'] += 100; // 100 bonus points for awarded badge
    
    if ($target_user['points'] >= 100 && !in_array('Rising Star', $target_user['badges'])) {
        $target_user['badges'][] = 'Rising Star';
    }
    
    // Notify employee
    $notif_id = 1;
    foreach ($db['notifications'] as $n) {
        if ($n['id'] >= $notif_id) $notif_id = $n['id'] + 1;
    }
    $db['notifications'][] = [
        'id' => $notif_id,
        'user_id' => $target_user_id,
        'message' => "HR has awarded you the \"{$badge_name}\" badge! +100 bonus points added to your profile.",
        'read' => false,
        'created_at' => date('c')
    ];
    
    db_write($db);
    send_success(['users' => $db['users']]);
}

// 13. MARK NOTIFICATIONS AS READ
if ($action === 'mark_notifications_read') {
    $db = db_read();
    $current_user = auth_get_user();
    
    foreach ($db['notifications'] as &$n) {
        if ($n['user_id'] === $current_user['id']) {
            $n['read'] = true;
        }
    }
    
    db_write($db);
    send_success(['notifications' => $db['notifications']]);
}

send_error('Endpoint action not found.');
