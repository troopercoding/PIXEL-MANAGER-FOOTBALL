import test from 'node:test';
import assert from 'node:assert/strict';
import { getShortDisplayName } from './playerDisplayName';

test('getShortDisplayName handles known football aliases and suffixes', () => {
  assert.equal(getShortDisplayName('Vinícius Júnior'), 'Vini Jr.');
  assert.equal(getShortDisplayName('Kevin De Bruyne'), 'De Bruyne');
  assert.equal(getShortDisplayName('Marc-André ter Stegen'), 'Ter Stegen');
  assert.equal(getShortDisplayName('Rodrygo Goes'), 'Rodrygo');
  assert.equal(getShortDisplayName('Alisson Becker'), 'Alisson');
  assert.equal(getShortDisplayName('Emile Smith Rowe'), 'Smith Rowe');
  assert.equal(getShortDisplayName('Son Heung-min'), 'Son');
});

test('getShortDisplayName preserves Dutch/European nobiliary particles', () => {
  assert.equal(getShortDisplayName('Sepp van den Berg'), 'van den Berg');
  assert.equal(getShortDisplayName('Jan Paul van Hecke'), 'van Hecke');
  assert.equal(getShortDisplayName('Frenkie de Jong'), 'De Jong');
  assert.equal(getShortDisplayName('Matthijs de Ligt'), 'de Ligt');
  assert.equal(getShortDisplayName('Lucas van der Vaart'), 'van der Vaart');
  assert.equal(getShortDisplayName('Klaas de Vries'), 'de Vries');
});

test('getShortDisplayName handles Indonesian players naturally', () => {
  assert.equal(getShortDisplayName('Ernando Ari', 'Indonesia'), 'Ernando');
  assert.equal(getShortDisplayName('Marselino Ferdinan', 'Indonesia'), 'Marselino');
  assert.equal(getShortDisplayName('Rizky Ridho', 'Indonesia'), 'Rizky Ridho');
  assert.equal(getShortDisplayName('Reza Arya Pratama', 'Indonesia'), 'Reza Arya');
  assert.equal(getShortDisplayName('Rizky Eka Pratama', 'Indonesia'), 'Rizky Eka');
});

test('getShortDisplayName handles generational suffixes and single names', () => {
  assert.equal(getShortDisplayName('Neymar Jr.'), 'Neymar Jr.');
  assert.equal(getShortDisplayName('Carlos Junior'), 'Carlos Jr.');
  assert.equal(getShortDisplayName('Berguinho'), 'Berguinho');
  assert.equal(getShortDisplayName('Jaja'), 'Jaja');
  assert.equal(getShortDisplayName('Robert Lewandowski'), 'Lewandowski');
});
