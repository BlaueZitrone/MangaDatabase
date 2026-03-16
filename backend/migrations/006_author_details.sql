-- Migration 006: Add author birth and death dates
ALTER TABLE authors ADD COLUMN born_date TEXT;
ALTER TABLE authors ADD COLUMN died_date TEXT;
