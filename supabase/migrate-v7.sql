-- Migration v7 — document attachments (pdf, zip, any file) on messages.
-- Run in the Supabase SQL editor after migrate-v6.sql.

alter table sg_messages add column if not exists doc_file text;
alter table sg_messages add column if not exists doc_name text;
