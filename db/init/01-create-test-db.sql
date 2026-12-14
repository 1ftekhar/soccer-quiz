-- Runs once, when the Postgres container starts with an empty data volume.
-- Creates a second, separate database for pytest, so running tests
-- never touches your development data.
CREATE DATABASE soccer_quiz_test;
