import { describe, expect, it } from 'vitest';
import { isCustomId, isPublicId, isValidNodeId, makeCustomId, newUuid } from '../src/core/ids';

describe('ids', () => {
  it('公共 id 规则', () => {
    expect(isPublicId('exp.nature.stargazing')).toBe(true);
    expect(isPublicId('exp.nature-and-outdoor.stargazing-night')).toBe(true);
    expect(isPublicId('exp.nature')).toBe(false);
    expect(isPublicId('custom:abc')).toBe(false);
    expect(isPublicId('EXP.Nature.X')).toBe(false);
  });

  it('自定义 id 规则', () => {
    expect(isCustomId('custom:abc')).toBe(true);
    expect(isCustomId('exp.a.b')).toBe(false);
    expect(isValidNodeId('exp.a.b')).toBe(true);
    expect(isValidNodeId('custom:x')).toBe(true);
    expect(isValidNodeId('nope')).toBe(false);
  });

  it('uuid 与自定义 id 生成', () => {
    const a = newUuid();
    const b = newUuid();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a).not.toBe(b);
    expect(makeCustomId()).toMatch(/^custom:/);
  });
});
