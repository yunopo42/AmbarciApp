import { describe, expect, it } from 'vitest';

import { relativeTimeLabel } from '../src/relative-time';

const now = new Date('2026-12-10T12:00:00.000Z');

describe('relativeTimeLabel', () => {
  it('bir dakikadan yeni kayıt ve gelecekteki an "Az önce"', () => {
    expect(relativeTimeLabel('2026-12-10T11:59:30.000Z', now)).toBe('Az önce');
    expect(relativeTimeLabel('2026-12-10T12:03:00.000Z', now)).toBe('Az önce');
  });

  it('bir saatten yeni kayıtta tam dakika, aşağı yuvarlanır', () => {
    expect(relativeTimeLabel('2026-12-10T11:59:00.000Z', now)).toBe('1 dk önce');
    expect(relativeTimeLabel('2026-12-10T11:47:40.000Z', now)).toBe('12 dk önce');
    expect(relativeTimeLabel('2026-12-10T11:00:01.000Z', now)).toBe('59 dk önce');
  });

  it('bir günden yeni kayıtta tam saat', () => {
    expect(relativeTimeLabel('2026-12-10T11:00:00.000Z', now)).toBe('1 sa önce');
    expect(relativeTimeLabel('2026-12-09T12:00:01.000Z', now)).toBe('23 sa önce');
  });

  it('bir gün ve daha eski kayıtta ya da geçersiz tarihte null', () => {
    expect(relativeTimeLabel('2026-12-09T12:00:00.000Z', now)).toBeNull();
    expect(relativeTimeLabel('2026-11-01T08:00:00.000Z', now)).toBeNull();
    expect(relativeTimeLabel('tarih değil', now)).toBeNull();
  });
});
