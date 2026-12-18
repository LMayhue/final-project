-- Admins can now add and rename languages (the admin Languages page), so
-- language names get the same kind of rules as usernames:
--   - unique ignoring case ("spanish" can't be added next to "Spanish")
--   - 1 to 50 characters
-- The existing names (English, Spanish) already follow both.

CREATE UNIQUE INDEX languages_name_lower_idx ON languages (LOWER(name));

ALTER TABLE languages
  ADD CONSTRAINT languages_name_length CHECK (char_length(name) BETWEEN 1 AND 50);
