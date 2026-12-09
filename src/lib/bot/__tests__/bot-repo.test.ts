import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DEFAULT_BOT_REPO, isBotRepo, readBotRepo, writeBotRepo } from '../bot-repo';
import { findReleaseAsset } from '../release-asset';

describe('isBotRepo', () => {
  it('accepts owner/name', () => {
    expect(isBotRepo('andreas13xxx/kleinanzeigen-bot')).toBe(true);
    expect(isBotRepo('Second-Hand-Friends/kleinanzeigen-bot')).toBe(true);
    expect(isBotRepo('a/b.c_d-e')).toBe(true);
  });

  it('rejects anything that could change the API path', () => {
    for (const bad of ['', 'owner', 'owner/', '/name', 'a/b/c', 'a/..', 'a/.', '../x', 'a b/c', 'a/b?x=1', 'a/b#c', '-a/b', 'a/b\n', 42, null]) {
      expect(isBotRepo(bad)).toBe(false);
    }
  });
});

describe('readBotRepo / writeBotRepo', () => {
  let dir: string;
  const oldEnv = process.env.BOT_REPO;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-repo-'));
    delete process.env.BOT_REPO;
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    if (oldEnv === undefined) delete process.env.BOT_REPO; else process.env.BOT_REPO = oldEnv;
  });

  it('defaults to the original repo', () => {
    expect(readBotRepo(dir)).toBe(DEFAULT_BOT_REPO);
  });

  it('uses BOT_REPO from the environment, ignoring an invalid one', () => {
    process.env.BOT_REPO = 'me/fork';
    expect(readBotRepo(dir)).toBe('me/fork');
    process.env.BOT_REPO = 'not valid';
    expect(readBotRepo(dir)).toBe(DEFAULT_BOT_REPO);
  });

  it('the saved choice wins; saving the default removes it', () => {
    process.env.BOT_REPO = 'me/fork';
    writeBotRepo(dir, 'other/bot');
    expect(readBotRepo(dir)).toBe('other/bot');
    writeBotRepo(dir, DEFAULT_BOT_REPO);
    expect(readBotRepo(dir)).toBe('me/fork');
  });

  it('ignores a corrupt or invalid file', () => {
    fs.mkdirSync(path.join(dir, '.temp'));
    fs.writeFileSync(path.join(dir, '.temp', 'bot-repo.json'), JSON.stringify({ repo: '../../etc' }));
    expect(readBotRepo(dir)).toBe(DEFAULT_BOT_REPO);
  });
});

describe('findReleaseAsset with another repo', () => {
  const digest = `sha256:${'a'.repeat(64)}`;
  const release = (url: string) => ({ assets: [{ name: 'kleinanzeigen-bot-linux-amd64', url, size: 10, digest }] });

  it('accepts asset URLs of the chosen repo, case-insensitive', () => {
    const asset = findReleaseAsset(release('https://api.github.com/repos/Andreas13xxx/Kleinanzeigen-Bot/releases/assets/7'), 'kleinanzeigen-bot-linux-amd64', 'andreas13xxx/kleinanzeigen-bot');
    expect(asset.url).toContain('/assets/7');
  });

  it('rejects asset URLs of a different repo', () => {
    expect(() => findReleaseAsset(release('https://api.github.com/repos/Second-Hand-Friends/kleinanzeigen-bot/releases/assets/7'), 'kleinanzeigen-bot-linux-amd64', 'andreas13xxx/kleinanzeigen-bot'))
      .toThrow('Unerwartete Download-Adresse');
  });
});
