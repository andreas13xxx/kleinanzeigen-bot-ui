import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Input } from '../Input';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('Input password toggle', () => {
  it('shows and hides the password with the eye button', () => {
    act(() => root.render(<Input type="password" label="Passwort" />));
    const input = host.querySelector('input') as HTMLInputElement;
    const button = host.querySelector('button') as HTMLButtonElement;
    expect(input.type).toBe('password');
    expect(button.getAttribute('aria-label')).toBe('Passwort anzeigen');

    act(() => button.click());
    expect(input.type).toBe('text');
    expect(button.getAttribute('aria-label')).toBe('Passwort verbergen');

    act(() => button.click());
    expect(input.type).toBe('password');
  });

  it('adds no button to other fields', () => {
    act(() => root.render(<Input type="text" label="Name" />));
    expect(host.querySelector('button')).toBeNull();
  });
});
