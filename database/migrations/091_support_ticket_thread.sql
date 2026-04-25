-- Support ticket message thread
-- Stores the back-and-forth between player and admin as a JSON array.
-- Each entry: { "from": "player"|"admin", "name": "...", "message": "...", "created_at": "..." }

ALTER TABLE support_tickets
  ADD COLUMN thread_json JSON NULL AFTER admin_comment,
  ADD COLUMN admin_notified TINYINT(1) NOT NULL DEFAULT 1
    COMMENT '0 = player replied, admin has not seen it'
    AFTER char_notified;
