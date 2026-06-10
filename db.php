<?php
// db.php - Simple JSON Database Engine

define('DB_FILE', __DIR__ . '/data/db.json');

function db_read() {
    if (!file_exists(dirname(DB_FILE))) {
        mkdir(dirname(DB_FILE), 0777, true);
    }

    if (!file_exists(DB_FILE)) {
        db_initialize();
    }

    $fp = fopen(DB_FILE, 'r');
    if (!$fp) {
        return [];
    }

    // Acquire shared lock for reading
    flock($fp, LOCK_SH);
    $size = filesize(DB_FILE);
    $content = $size > 0 ? fread($fp, $size) : '{}';
    flock($fp, LOCK_UN);
    fclose($fp);

    return json_decode($content, true) ?: [];
}

function db_write($data) {
    if (!file_exists(dirname(DB_FILE))) {
        mkdir(dirname(DB_FILE), 0777, true);
    }

    $fp = fopen(DB_FILE, 'c+');
    if (!$fp) {
        return false;
    }

    // Acquire exclusive lock for writing
    if (flock($fp, LOCK_EX)) {
        ftruncate($fp, 0); // Clear file
        rewind($fp);
        fwrite($fp, json_encode($data, JSON_PRETTY_PRINT));
        fflush($fp);
        flock($fp, LOCK_UN);
        fclose($fp);
        return true;
    }

    fclose($fp);
    return false;
}

function db_initialize() {
    $seed_data = [
        'users' => [
            [
                'id' => 1,
                'name' => 'Marcus Vance',
                'email' => 'marcus.vance@nexus.com',
                'branch' => 'New York',
                'department' => 'Operations',
                'role' => 'employee',
                'is_sme' => true,
                'expertise' => ['Logistics', 'Incident Management', 'Standard Operating Procedures (SOPs)'],
                'bio' => 'Operations Director with 15+ years experience in streamlining service delivery pipelines and cross-border customs handling.',
                'points' => 480,
                'badges' => ['Master Mentor', 'SOP Guru', 'Expert Pioneer']
            ],
            [
                'id' => 2,
                'name' => 'Dr. Elena Rostova',
                'email' => 'elena.rostova@nexus.com',
                'branch' => 'London',
                'department' => 'Engineering',
                'role' => 'employee',
                'is_sme' => true,
                'expertise' => ['Scale Architecture', 'Risk Analysis', 'Technical Strategy'],
                'bio' => 'Principal Architect specializing in high-load distributed systems, failover mechanisms, and technical risk matrices.',
                'points' => 650,
                'badges' => ['Knowledge Champion', 'Problem Solver', 'Tech Visionary']
            ],
            [
                'id' => 3,
                'name' => 'Aarav Mehta',
                'email' => 'aarav.mehta@nexus.com',
                'branch' => 'Mumbai',
                'department' => 'Customer Success',
                'role' => 'employee',
                'is_sme' => false,
                'expertise' => ['Client Escalations', 'Feedback Loops'],
                'bio' => 'Senior Customer Success Manager focused on building robust client health scorecards and turnaround strategies.',
                'points' => 220,
                'badges' => ['Rising Star', 'Rising Contributor']
            ],
            [
                'id' => 4,
                'name' => 'Sarah Jenkins',
                'email' => 'sarah.jenkins@nexus.com',
                'branch' => 'London',
                'department' => 'HR',
                'role' => 'admin',
                'is_sme' => false,
                'expertise' => ['Talent Development', 'Conflict Resolution', 'Ecosystem Strategy'],
                'bio' => 'HR Director driving continuous learning culture, mentorship engagement, and operational knowledge-base curation.',
                'points' => 50,
                'badges' => ['Culture Catalyst']
            ],
            [
                'id' => 5,
                'name' => 'Yuki Tanaka',
                'email' => 'yuki.tanaka@nexus.com',
                'branch' => 'Tokyo',
                'department' => 'Sales',
                'role' => 'employee',
                'is_sme' => true,
                'expertise' => ['Enterprise Deals', 'APAC Expansion', 'Negotiation Tactics'],
                'bio' => 'Regional Sales Director (APAC). Enjoys mentoring junior executives on complex B2B contract negotiations.',
                'points' => 390,
                'badges' => ['Dealmaker', 'Active Mentor']
            ],
            [
                'id' => 6,
                'name' => 'Chloe Dupont',
                'email' => 'chloe.dupont@nexus.com',
                'branch' => 'Paris',
                'department' => 'Operations',
                'role' => 'employee',
                'is_sme' => false,
                'expertise' => ['Process Mapping'],
                'bio' => 'Junior Operations Consultant. Passionate about drawing crystal-clear workflow swimlanes and identifying bottlenecks.',
                'points' => 90,
                'badges' => ['Curious Learner']
            ]
        ],
        'posts' => [
            [
                'id' => 1,
                'title' => 'Handling Critical Client Escalations in Service Delivery',
                'author_id' => 3,
                'author_name' => 'Aarav Mehta',
                'department' => 'Customer Success',
                'category' => 'Best Practices',
                'content' => "When a client escalates a service failure, follow this 4-step framework:\n\n1. **Acknowledge and Validate:** Respond within 15 minutes, expressing empathy for the disruption without immediately debating liability.\n2. **Isolate and Diagnose:** Spin up an internal war room with the technical and ops owners. Pinpoint the root cause within 2 hours.\n3. **Deliver a Workaround first, then Patch:** If a final fix takes 24 hours, provide an immediate temporary workaround so their business doesn't stall.\n4. **Post-Incident Review (PIR):** Send a formal RCA (Root Cause Analysis) document explaining what happened, how we fixed it, and preventative measures taken.",
                'status' => 'approved',
                'upvotes' => 24,
                'upvoted_by' => [1, 2, 5],
                'tags' => ['Client Escalations', 'Best Practices', 'Incident Management'],
                'attachments' => [
                    ['type' => 'document', 'name' => 'RCA-Template-CS-Dept.pdf', 'url' => '#'],
                    ['type' => 'video', 'name' => 'Client-Deescalation-Briefing.mp4', 'url' => '#']
                ],
                'created_at' => '2026-06-01T10:00:00Z'
            ],
            [
                'id' => 2,
                'title' => 'Operations Manual for Cross-Branch Logistics Redundancies',
                'author_id' => 1,
                'author_name' => 'Marcus Vance',
                'department' => 'Operations',
                'category' => 'Playbooks',
                'content' => "To prevent delays in delivery pipelines across London and New York operations, we must maintain a 15% courier capacity redundancy.\n\n### Key Guidelines:\n- Always clear customs declarations 48 hours prior to transit.\n- Use the dual-vendor protocol: if Vendor A fails to confirm tracking within 4 hours, automatically route to Vendor B.\n- Refer to the template attached in the shared drive (Ops-Redundancy-V4.pdf).",
                'status' => 'approved',
                'upvotes' => 18,
                'upvoted_by' => [2, 3],
                'tags' => ['Logistics', 'Operations', 'Standard Operating Procedures (SOPs)'],
                'attachments' => [
                    ['type' => 'template', 'name' => 'Ops-Redundancy-V4.pdf', 'url' => '#'],
                    ['type' => 'presentation', 'name' => 'NY-LDN-Transit-Flowchart.pptx', 'url' => '#']
                ],
                'created_at' => '2026-06-03T14:30:00Z'
            ],
            [
                'id' => 3,
                'title' => 'Lessons Learned: Transitioning to Agile in Multi-Branch Projects',
                'author_id' => 2,
                'author_name' => 'Dr. Elena Rostova',
                'department' => 'Engineering',
                'category' => 'Lessons Learned',
                'content' => "Our team transitioned to 2-week sprints across London, Tokyo, and Paris. Here are the key takeaways:\n\n1. **Timezone Alignment:** Do not hold daily standups synchronously if timezone gaps exceed 5 hours. Instead, use Slack asynchronous updates with a weekly sync on Fridays at 12:00 UTC.\n2. **Definition of Done (DoD):** Ensure DoD includes branch-specific localization tests. Failing to do this delayed our Tokyo release by 2 weeks because of currency formatting anomalies.",
                'status' => 'approved',
                'upvotes' => 35,
                'upvoted_by' => [1, 3, 5, 6],
                'tags' => ['Scale Architecture', 'Agile', 'Lessons Learned'],
                'attachments' => [
                    ['type' => 'presentation', 'name' => 'Agile-Standup-Timezones.pptx', 'url' => '#']
                ],
                'created_at' => '2026-06-05T09:15:00Z'
            ],
            [
                'id' => 4,
                'title' => 'Draft: APAC Sales Pitch Deck and Negotiation Best Practices',
                'author_id' => 5,
                'author_name' => 'Yuki Tanaka',
                'department' => 'Sales',
                'category' => 'Best Practices',
                'content' => "This is a blueprint for enterprise contract negotiations in the APAC region. Focus on long-term partnership values rather than immediate licensing discounts. Localize deck materials to Japanese/Korean depending on the prospect target.",
                'status' => 'pending',
                'upvotes' => 0,
                'upvoted_by' => [],
                'tags' => ['Enterprise Deals', 'Negotiation Tactics', 'APAC Expansion'],
                'attachments' => [
                    ['type' => 'template', 'name' => 'APAC-Contract-Negotiation-Brief.docx', 'url' => '#']
                ],
                'created_at' => '2026-06-08T16:00:00Z'
            ]
        ],
        'qa' => [
            [
                'id' => 1,
                'title' => 'How do we handle custom duty clearance for rapid spare parts shipment to Berlin branch?',
                'author_id' => 6,
                'author_name' => 'Chloe Dupont',
                'content' => 'We have an urgent ticket for a customer in Berlin requiring replacement control units. What is the fastest channel to bypass standard 5-day customs delay?',
                'tags' => ['Logistics', 'Operations'],
                'created_at' => '2026-06-07T11:00:00Z',
                'answers' => [
                    [
                        'id' => 1,
                        'author_id' => 1,
                        'author_name' => 'Marcus Vance',
                        'content' => "You need to use the 'Carnet ATA' documentation route. We have a pre-registered commercial invoice template in the Operations folder. File under 'Emergency Hardware Replacement' and select DHL Express Global Trade Services. DHL will clear customs pre-flight. Reach out to me directly if you need the account code.",
                        'created_at' => '2026-06-07T11:45:00Z',
                        'is_accepted' => true
                    ]
                ],
                'is_resolved' => true
            ],
            [
                'id' => 2,
                'title' => 'Is there a template for conducting risk analysis on multi-site service operations?',
                'author_id' => 3,
                'author_name' => 'Aarav Mehta',
                'content' => 'I am drafting a proposal for a client with operations across 3 cities. Is there a standardized template or risk registry document used in engineering or ops?',
                'tags' => ['Risk Analysis', 'Standard Operating Procedures (SOPs)'],
                'created_at' => '2026-06-08T09:00:00Z',
                'answers' => [],
                'is_resolved' => false
            ]
        ],
        'mentorship' => [
            [
                'id' => 1,
                'requester_id' => 3,
                'requester_name' => 'Aarav Mehta',
                'expert_id' => 1,
                'expert_name' => 'Marcus Vance',
                'topic' => 'Operations & SOP formulation',
                'message' => 'Hi Marcus, I\'d like to get your guidance on setting up standard SOPs for our customer success escalations team.',
                'status' => 'accepted',
                'created_at' => '2026-06-06T10:00:00Z'
            ],
            [
                'id' => 2,
                'requester_id' => 6,
                'requester_name' => 'Chloe Dupont',
                'expert_id' => 2,
                'expert_name' => 'Dr. Elena Rostova',
                'topic' => 'Risk Assessment Methodologies',
                'message' => 'Hi Elena, could you guide me on how to do process mapping with risk metrics?',
                'status' => 'pending',
                'created_at' => '2026-06-09T08:00:00Z'
            ]
        ],
        'notifications' => [
            [
                'id' => 1,
                'user_id' => 3,
                'message' => 'Marcus Vance accepted your mentorship request.',
                'read' => false,
                'created_at' => '2026-06-06T12:00:00Z'
            ],
            [
                'id' => 2,
                'user_id' => 1,
                'message' => 'Aarav Mehta requested your mentorship in Operations & SOP formulation.',
                'read' => true,
                'created_at' => '2026-06-06T10:00:00Z'
            ]
        ],
        'badges_catalog' => [
            ['name' => 'Knowledge Champion', 'icon' => '🏆', 'description' => 'Contributed high-impact knowledge articles with 25+ upvotes.'],
            ['name' => 'Master Mentor', 'icon' => '🤝', 'description' => 'Accepted and completed 3+ mentorship requests.'],
            ['name' => 'SOP Guru', 'icon' => '📋', 'description' => 'Authored 3+ approved operating procedures.'],
            ['name' => 'Problem Solver', 'icon' => '💡', 'description' => 'Provided an accepted answer to an open Q&A question.'],
            ['name' => 'Rising Star', 'icon' => '⭐', 'description' => 'Earned 100+ contribution points.'],
            ['name' => 'Dealmaker', 'icon' => '💼', 'description' => 'Shared valuable enterprise negotiation templates.'],
            ['name' => 'Culture Catalyst', 'icon' => '⚡', 'description' => 'HR leadership in building the organizational learning ecosystem.'],
            ['name' => 'Expert Pioneer', 'icon' => '🚀', 'description' => 'Designated as a Subject Matter Expert by Admin/HR.']
        ]
    ];

    $fp = fopen(DB_FILE, 'w');
    if ($fp) {
        fwrite($fp, json_encode($seed_data, JSON_PRETTY_PRINT));
        fclose($fp);
    }
}
