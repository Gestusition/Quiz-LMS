import { expect, test } from 'bun:test';
import { matchColumns, readTable } from './import';

test('a table is read with every usual separator, with quotes and with line breaks inside a cell', () => {
  expect(readTable('\uFEFFno;ad\r\n1;"Ay; ""Koç"""\r\n\r\n2;Ece\n')).toEqual([
    ['no', 'ad'],
    ['1', 'Ay; "Koç"'],
    ['2', 'Ece']
  ]);
  expect(readTable('a,b\n"one\ntwo",3')).toEqual([
    ['a', 'b'],
    ['one\ntwo', '3']
  ]);
  expect(readTable('20270001\tElif Aydın\n20270002\tCan, Öz')).toEqual([
    ['20270001', 'Elif Aydın'],
    ['20270002', 'Can, Öz']
  ]);
  expect(readTable('5" pipe,2\n')).toEqual([['5" pipe', '2']]);
});

test('columns are found by English and Turkish names, or by their order', () => {
  expect(matchColumns('people', [['ÖĞRENCİ NO', 'Adı Soyadı', 'E-posta', 'Boy']])).toEqual({
    columns: ['number', 'name', 'email', null],
    hasHead: true
  });
  expect(matchColumns('people', [['firstName', 'lastName', 'username']]).columns).toEqual(['first', 'last', 'number']);
  expect(matchColumns('people', [['20270001', 'Elif Aydın']])).toEqual({ columns: ['number', 'name'], hasHead: false });
});
