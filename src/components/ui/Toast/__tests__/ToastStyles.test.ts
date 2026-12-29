import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// CSS modules rename keyframes: an `animation: name` finds only a @keyframes of the SAME file. The toast starts at opacity 0 and
// relies on toastIn to show, so a keyframe kept in the global sheet left every toast invisible (v3.4.0).
const scss = readFileSync(resolve(process.cwd(), 'src/components/ui/Toast/Toast.module.scss'), 'utf8');

describe('Toast.module.scss', () => {
  it('defines every keyframe its animations use', () => {
    const defined = new Set([...scss.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
    const used = [...scss.matchAll(/animation:\s*([a-zA-Z][\w-]*)/g)].map((m) => m[1]).filter((n) => n !== 'none');
    expect(used).toContain('toastIn');
    for (const name of used) expect(defined, `@keyframes ${name}`).toContain(name);
  });
});
