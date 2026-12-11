import { describe, expect, it } from 'vitest';

import { decimalPercent, isZeroDecimal, splitIntoUnit } from '../src/index.js';

// Gösterge panelindeki doluluk çubukları (#128): oran metinden, float'a çevirmeden hesaplanır.

describe('decimalPercent', () => {
  it('farklı ondalık hanelerdeki değerleri aynı haneye getirip oranlar ve aşağı yuvarlar', () => {
    expect(decimalPercent('18.000', '40.000')).toBe(45);
    expect(decimalPercent('0.4335', '1.00')).toBe(43);
    expect(decimalPercent('0.1235', '0.25')).toBe(49);
    expect(decimalPercent('2', '3')).toBe(66);
  });

  it('float ile yuvarlanacak değerlerde kayma olmaz', () => {
    // 0.29 * 100 JS'de 28.999999999999996 olur; tam sayı hesabında 29.
    expect(decimalPercent('0.29', '1')).toBe(29);
    expect(decimalPercent('99999999999.999', '99999999999.999')).toBe(100);
  });

  it('sonucu 0–100 aralığına kırpar', () => {
    expect(decimalPercent('0', '40.000')).toBe(0);
    expect(decimalPercent('1.25', '1.00')).toBe(100);
    expect(decimalPercent('-1', '10')).toBe(0);
  });

  it('bölen sıfır ya da eksiyse veya metin ondalık değilse null döner', () => {
    expect(decimalPercent('5', '0.000')).toBeNull();
    expect(decimalPercent('5', '-1')).toBeNull();
    expect(decimalPercent('5', '1e3')).toBeNull();
    expect(decimalPercent('abc', '10')).toBeNull();
  });
});

describe('isZeroDecimal', () => {
  it('sıfırın bütün yazılışlarını tanır', () => {
    expect(isZeroDecimal('0')).toBe(true);
    expect(isZeroDecimal('0.000')).toBe(true);
    expect(isZeroDecimal('-0.0')).toBe(true);
  });

  it('sıfırdan büyük küçük değerleri sıfır saymaz', () => {
    expect(isZeroDecimal('0.001')).toBe(false);
    expect(isZeroDecimal('10')).toBe(false);
  });
});

// Tara ekranında okutulan birimin karşılığı (#138): "34 adet · 1 koli 14 adet".
describe('splitIntoUnit', () => {
  it('miktarı tam birime ve artan ana birime böler', () => {
    expect(splitIntoUnit('600.000', '20.000000')).toEqual({ units: '30', remainder: '0.000000' });
    expect(splitIntoUnit('34.000', '20.000000')).toEqual({ units: '1', remainder: '14.000000' });
    expect(splitIntoUnit('0.000', '12.000000')).toEqual({ units: '0', remainder: '0.000000' });
  });

  it('ondalıklı katsayıda float kayması olmaz', () => {
    // 0,3 / 0,1 float ile 2,9999… çıkar; aşağı yuvarlanınca 2 olurdu.
    expect(splitIntoUnit('0.300', '0.100000')).toEqual({ units: '3', remainder: '0.000000' });
    expect(splitIntoUnit('10.500', '2.500000')).toEqual({ units: '4', remainder: '0.500000' });
  });

  it('geçersiz değerde null döner', () => {
    expect(splitIntoUnit('10.000', '0.000000')).toBeNull();
    expect(splitIntoUnit('-1.000', '12.000000')).toBeNull();
    expect(splitIntoUnit('abc', '12.000000')).toBeNull();
  });
});
