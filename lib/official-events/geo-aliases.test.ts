import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveAreaName } from './geo-aliases';

describe('geo aliases SDE', () => {
  it('maps canonical SDE names', () => {
    assert.equal(resolveAreaName('Los Mameyes').sectorSlug, 'los-mameyes');
    assert.equal(resolveAreaName('Villa Duarte').mappingStatus, 'mapped');
    assert.equal(resolveAreaName('Alma Rosa II').sectorSlug, 'alma-rosa');
  });

  it('flags partial coverage without inventing full-area certainty', () => {
    const area = resolveAreaName('La Caleta (parcial)');
    assert.equal(area.sectorSlug, 'la-caleta');
    assert.equal(area.isPartial, true);
    assert.equal(area.mappingStatus, 'mapped');
  });

  it('keeps unknown zones for review', () => {
    const area = resolveAreaName('Sector Inventado XYZ');
    assert.equal(area.mappingStatus, 'unknown');
    assert.equal(area.sectorSlug, undefined);
  });

  it('maps Distrito Nacional neighborhoods from the official bulletin', () => {
    const capotillo = resolveAreaName('Capotillo', 'distrito-nacional');
    assert.equal(capotillo.mappingStatus, 'mapped');
    assert.equal(capotillo.sectorSlug, 'capotillo');
    assert.equal(capotillo.provinceSlug, 'distrito-nacional');

    const social = resolveAreaName('Mejoramiento Social', 'distrito-nacional');
    assert.equal(social.mappingStatus, 'mapped');
    assert.equal(social.sectorSlug, 'mejoramiento-social');
    assert.equal(social.provinceSlug, 'distrito-nacional');
  });

  it('treats Gran Santo Domingo as one area for exact aliases', () => {
    const capotillo = resolveAreaName('Capotillo', 'santo-domingo-este');
    assert.equal(capotillo.sectorSlug, 'capotillo');
    assert.equal(capotillo.provinceSlug, 'distrito-nacional');
  });

  it('does not link a same-named sector from another province', () => {
    const area = resolveAreaName('Los Mina', 'la-altagracia');
    assert.equal(area.mappingStatus, 'unknown');
    assert.equal(area.sectorSlug, undefined);
  });
});
