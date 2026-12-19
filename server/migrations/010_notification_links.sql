-- Notifications can now be about an Expert Advice question too ("bob
-- answered your question"), not only an order. A notice links to at most one
-- of them: the page it opens. Deleting the question deletes its notices, as
-- deleting an order already does (migration 004).

ALTER TABLE notifications
  ADD COLUMN question_id INTEGER REFERENCES questions(id) ON DELETE CASCADE;

ALTER TABLE notifications
  ADD CONSTRAINT notification_links_one_thing CHECK (num_nonnulls(order_id, question_id) <= 1);
