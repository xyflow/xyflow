import { describe, expect, it } from 'vitest';

import { hasReliableModifierState, isModifierKey, isReleasedKeyCode, isReleasedModifierKey, parseKeyCombination, releaseStaleModifierKeys } from './dom';

const noModifiers = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

describe('parseKeyCombination', () => {
  it('splits a combination into its keys', () => {
    expect(parseKeyCombination('a')).toEqual(['a']);
    expect(parseKeyCombination('Meta+a')).toEqual(['Meta', 'a']);
    expect(parseKeyCombination('Control+Shift+z')).toEqual(['Control', 'Shift', 'z']);
  });

  it('supports + as a key', () => {
    expect(parseKeyCombination('a++')).toEqual(['a', '+']);
  });
});

describe('isModifierKey', () => {
  it('detects modifier keys and codes', () => {
    expect(isModifierKey('Shift')).toBe(true);
    expect(isModifierKey('ControlLeft')).toBe(true);
    expect(isModifierKey('MetaRight')).toBe(true);
    expect(isModifierKey('alt')).toBe(true);
  });

  it('ignores other keys', () => {
    expect(isModifierKey('a')).toBe(false);
    expect(isModifierKey('Space')).toBe(false);
    expect(isModifierKey('AltGraph')).toBe(false);
    expect(isModifierKey('ShiftLock')).toBe(false);
  });
});

describe('isReleasedModifierKey', () => {
  it('detects released modifiers by key, code and lowercase name', () => {
    expect(isReleasedModifierKey('Shift', noModifiers)).toBe(true);
    expect(isReleasedModifierKey('ShiftLeft', noModifiers)).toBe(true);
    expect(isReleasedModifierKey('meta', noModifiers)).toBe(true);
    expect(isReleasedModifierKey('ControlRight', noModifiers)).toBe(true);
  });

  it('keeps modifiers that are pressed', () => {
    expect(isReleasedModifierKey('Shift', { ...noModifiers, shiftKey: true })).toBe(false);
    expect(isReleasedModifierKey('MetaLeft', { ...noModifiers, metaKey: true })).toBe(false);
    expect(isReleasedModifierKey('Control', { ...noModifiers, ctrlKey: true })).toBe(false);
  });

  it('ignores keys that are not modifiers', () => {
    expect(isReleasedModifierKey('a', noModifiers)).toBe(false);
    expect(isReleasedModifierKey(' ', noModifiers)).toBe(false);
    expect(isReleasedModifierKey('AltGraph', noModifiers)).toBe(false);
  });
});

describe('isReleasedKeyCode', () => {
  it('is true when every key code contains a released modifier', () => {
    expect(isReleasedKeyCode('Shift', noModifiers)).toBe(true);
    expect(isReleasedKeyCode(['Meta', 'Control'], noModifiers)).toBe(true);
    expect(isReleasedKeyCode('Meta+a', noModifiers)).toBe(true);
  });

  it('is false when a key code could still be pressed', () => {
    expect(isReleasedKeyCode('Space', noModifiers)).toBe(false);
    expect(isReleasedKeyCode(['Meta', 'Space'], noModifiers)).toBe(false);
    expect(isReleasedKeyCode(['Meta', 'Control'], { ...noModifiers, ctrlKey: true })).toBe(false);
    expect(isReleasedKeyCode('a++', noModifiers)).toBe(false);
    expect(isReleasedKeyCode([], noModifiers)).toBe(false);
  });
});

describe('hasReliableModifierState', () => {
  it('trusts keyboard events, mouse pointers and wheel events', () => {
    expect(hasReliableModifierState({ key: 'a' } as KeyboardEvent)).toBe(true);
    expect(hasReliableModifierState({ pointerType: 'mouse' } as PointerEvent)).toBe(true);
    expect(hasReliableModifierState({ deltaY: 1 } as WheelEvent)).toBe(true);
  });

  it('does not trust touch and pen pointers', () => {
    expect(hasReliableModifierState({ pointerType: 'touch' } as PointerEvent)).toBe(false);
    expect(hasReliableModifierState({ pointerType: 'pen' } as PointerEvent)).toBe(false);
  });
});

describe('releaseStaleModifierKeys', () => {
  it('removes released modifiers and keeps pressed ones', () => {
    const pressedKeys = new Set(['Shift', 'Control', 'z']);

    expect(releaseStaleModifierKeys(pressedKeys, { ...noModifiers, ctrlKey: true })).toBe(true);
    expect([...pressedKeys]).toEqual(['Control', 'z']);
  });

  it('removes the other keys when Meta was released', () => {
    const pressedKeys = new Set(['shift', 'metaleft', 'x']);

    expect(releaseStaleModifierKeys(pressedKeys, { ...noModifiers, shiftKey: true })).toBe(true);
    expect([...pressedKeys]).toEqual(['shift']);
  });

  it('returns false when nothing was released', () => {
    const pressedKeys = new Set(['Meta', 'a']);

    expect(releaseStaleModifierKeys(pressedKeys, { ...noModifiers, metaKey: true })).toBe(false);
    expect([...pressedKeys]).toEqual(['Meta', 'a']);
  });
});
