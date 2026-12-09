import fs from 'fs';
import path from 'path';

/** GitHub repo the bot binary comes from unless an admin picks another one. */
export const DEFAULT_BOT_REPO = 'Second-Hand-Friends/kleinanzeigen-bot';

// Chosen by an admin in "Über"; the binary is shared by all users, so is the source (BOT_DIR/.temp).
const REPO_FILE = path.join('.temp', 'bot-repo.json');

// GitHub owner/name rules, narrowed so the value is safe inside an API URL (no slashes beyond one, no "." or "..").
const REPO_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;

export function isBotRepo(value: unknown): value is string {
  return typeof value === 'string' && REPO_PATTERN.test(value);
}

/** Repo for bot downloads: the admin's choice, else BOT_REPO from the environment, else the original. */
export function readBotRepo(botDir: string): string {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(botDir, REPO_FILE), 'utf-8')) as { repo?: unknown };
    if (isBotRepo(data.repo)) return data.repo;
  } catch {
    // no choice saved yet
  }
  return isBotRepo(process.env.BOT_REPO) ? process.env.BOT_REPO : DEFAULT_BOT_REPO;
}

/** Save the repo; the default repo removes the choice so the environment value applies again. */
export function writeBotRepo(botDir: string, repo: string): void {
  const file = path.join(botDir, REPO_FILE);
  if (repo === DEFAULT_BOT_REPO) {
    fs.rmSync(file, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ repo }), 'utf-8');
}
