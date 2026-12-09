import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import yaml from 'js-yaml';
import { onJobCompleted } from '../hooks';
import { jobs } from '../jobs';
import type { Job } from '@/types/bot';

// Batch publish where some ads get republished (new IDs) and a later ad aborts the job.

const COMMAND = 'kleinanzeigen-bot publish --ads=due';

function writeAd(workspace: string, id: number): void {
  const file = path.join(workspace, 'downloaded-ads', `ad_${id}`, `ad_${id}.yaml`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, yaml.dump({ id, title: `Ad ${id}`, category: 'misc', active: true }), 'utf-8');
}

function writeOnlineIds(workspace: string, ids: number[]): void {
  fs.writeFileSync(
    path.join(workspace, '.last_download_all.json'),
    JSON.stringify({ timestamp: new Date().toISOString(), ids }),
    'utf-8',
  );
}

function readOnlineIds(workspace: string): number[] {
  return JSON.parse(fs.readFileSync(path.join(workspace, '.last_download_all.json'), 'utf-8')).ids;
}

function createJob(jobId: string, workspace: string, exitCode: number): void {
  const job: Job = {
    job_id: jobId,
    command: COMMAND,
    status: exitCode === 0 ? 'completed' : 'failed',
    started_at: new Date().toISOString(),
    finished_at: new Date().toISOString(),
    exit_code: exitCode,
    // A partly failed batch reports its failures in the summary line.
    output: exitCode === 0 ? '' : '[INFO] FERTIG: 2 Anzeigen veröffentlicht (1 fehlgeschlagen)\n',
    user_id: '',
    workspace,
  };
  jobs.set(jobId, job);
}

let workspace: string;

beforeEach(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'online-ids-'));
  delete process.env.BOT_DIR;
});

afterEach(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
  jobs.clear();
  delete process.env.BOT_DIR;
});

describe('refreshOnlineIds after publish', () => {
  it('adds republished IDs even if the job failed on a later ad', () => {
    // 100 = untouched, 201 = republished (was 101), 102 = the ad that made the job fail
    writeOnlineIds(workspace, [100, 101, 102]);
    writeAd(workspace, 100);
    writeAd(workspace, 201);
    writeAd(workspace, 102);
    createJob('job_partial', workspace, 1);

    onJobCompleted('job_partial', COMMAND, workspace);

    expect(readOnlineIds(workspace)).toContain(201);
  });

  it('adds republished IDs after a successful job', () => {
    writeOnlineIds(workspace, [100, 101]);
    writeAd(workspace, 100);
    writeAd(workspace, 201);
    createJob('job_ok', workspace, 0);

    onJobCompleted('job_ok', COMMAND, workspace);

    expect(readOnlineIds(workspace)).toEqual(expect.arrayContaining([100, 201]));
  });

  it('does nothing for an unknown job', () => {
    writeOnlineIds(workspace, [100]);
    writeAd(workspace, 201);

    onJobCompleted('job_missing', COMMAND, workspace);

    expect(readOnlineIds(workspace)).toEqual([100]);
  });
});
