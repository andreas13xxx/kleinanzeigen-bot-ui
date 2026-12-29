import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// A CSS module renames the keyframes an `animation` names, so one that names a keyframe of src/styles/animations.css finds nothing.
// The toast starts at opacity 0 and relies on toastIn to show: that left every toast invisible (v3.4.0). Its animations are global classes.
const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');
const scss = read('src/components/ui/Toast/Toast.module.scss');
const provider = read('src/components/ui/Toast/ToastProvider.tsx');
const animations = read('src/styles/animations.css');

describe('toast animations', () => {
  it('are not named from the CSS module', () => {
    expect([...scss.matchAll(/animation:\s*([^;]+);/g)].map((m) => m[1].trim()).filter((v) => v !== 'none')).toEqual([]);
  });

  it.each([['animToastIn', 'toastIn'], ['animToastProgress', 'progressDrain']])('%s is global, animates %s and is set by ToastProvider', (cls, keyframes) => {
    expect(animations).toMatch(new RegExp(`\\.${cls}\\s*\\{[^}]*animation:\\s*${keyframes}\\b`));
    expect(animations).toContain(`@keyframes ${keyframes}`);
    expect(provider).toContain(cls);
  });
});
