-- Free-text search is `ilike '%term%'`. The leading wildcard leaves a btree
-- index nothing to seek on, so every search reads the whole table; pg_trgm
-- indexes the three-character sequences instead, which a wildcard match can
-- be answered from. The trigram indexes themselves are declared in the schema
-- alongside the columns they cover, and need this extension to exist first.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
