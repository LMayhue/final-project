-- Usernames: unique ignoring case, so "Logan" and "logan" can't both exist.
-- People keep the capitalization they typed; only the uniqueness check ignores case.
ALTER TABLE users DROP CONSTRAINT users_username_key;
CREATE UNIQUE INDEX users_username_lower_idx ON users (LOWER(username));

-- Emails: no longer unique (several accounts may share one, e.g. a business),
-- and looked up ignoring case. This index speeds up those lookups.
ALTER TABLE users DROP CONSTRAINT users_email_key;
CREATE INDEX users_email_lower_idx ON users (LOWER(email));
