import { PatternsBuilder } from './Patterns';

test('should not find single file in single pattern', () => {
  const builder = new PatternsBuilder();
  builder.includeByValue('testId', './testFolder/**/*.test.js');

  const patterns = builder.build();
  patterns.identify(['./testFolder/something.test.ts']);

  expect(patterns.hasMatches).toBeFalsy();
  expect([...patterns]).toHaveLength(1);
  expect(patterns.includes).toHaveLength(1);
  expect(patterns.matches).toHaveLength(0);

  const [[, pattern]] = patterns;
  expect(pattern.firstMatchedFilename).toBeUndefined();
});

test('should find single file in single pattern', () => {
  const builder = new PatternsBuilder();
  builder.includeByValue('testId', './testFolder/**/*.test.js');

  const patterns = builder.build();
  patterns.identify(['./testFolder/something.test.js']);

  expect(patterns.hasMatches).toBeTruthy();
  expect([...patterns]).toHaveLength(1);
  expect(patterns.includes).toHaveLength(1);
  expect(patterns.matches).toHaveLength(1);

  const pattern = patterns.firstMatch();
  expect(pattern.firstMatchedFilename).toBe('./testFolder/something.test.js');
});

test('should find file in single pattern from list of files', () => {
  const builder = new PatternsBuilder();
  builder.includeByValue('testId', './testFolder/**/*.test.js');

  const patterns = builder.build();
  patterns.identify(['./testFolder/something.test.js', './testFolder/abc/another.test.wrong']);

  expect(patterns.hasMatches).toBeTruthy();
  expect([...patterns]).toHaveLength(1);
  expect(patterns.includes).toHaveLength(1);
  expect(patterns.matches).toHaveLength(1);

  const pattern = patterns.firstMatch();
  expect(pattern.firstMatchedFilename).toBe('./testFolder/something.test.js');
  expect(pattern.matchedFilenames).toHaveLength(1);
});

test('should find files in single pattern from list of files', () => {
  const builder = new PatternsBuilder();
  builder.includeByValue('testId', './testFolder/**/*.test.js');

  const patterns = builder.build();
  patterns.identify(['./testFolder/something.test.js', './testFolder/abc/another.test.js']);

  expect(patterns.hasMatches).toBeTruthy();
  expect([...patterns]).toHaveLength(1);
  expect(patterns.includes).toHaveLength(1);
  expect(patterns.matches).toHaveLength(1);

  const [[id, pattern]] = patterns;
  expect(id).toBe('testId');
  expect(pattern.firstMatchedFilename).toBe('./testFolder/something.test.js');
  expect(pattern.matchedFilenames).toEqual([
    './testFolder/something.test.js',
    './testFolder/abc/another.test.js'
  ]);
});

test('should find files in patterns from list of files', () => {
  const builder = new PatternsBuilder();
  builder.includeByValue('testId1', './testFolder1/**/*.test.js');
  builder.includeByValue('testId2', './testFolder2/**/*.test.js');

  const patterns = builder.build();
  patterns.identify([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js',
    './testFolder2/abc/another.test.js',
    './testFolder3/not-find.test.js'
  ]);

  expect(patterns.hasMatches).toBeTruthy();
  expect([...patterns]).toHaveLength(2);
  expect(patterns.includes).toHaveLength(2);
  expect(patterns.matches).toHaveLength(2);

  const [[id, pattern1], [, pattern2]] = patterns;
  expect(id).toBe('testId1');
  expect(pattern1.matchedFilenames).toEqual([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js'
  ]);
  expect(pattern1.isInclude).toBeTruthy();
  expect(pattern2.matchedFilenames).toEqual(['./testFolder2/abc/another.test.js']);
  expect(pattern2.isInclude).toBeTruthy();
});

test('should find files in patterns from list of files but not others', () => {
  const builder = new PatternsBuilder();
  builder.includeByValue('testId1', './testFolder1/**/*.test.js');
  builder.includeByValue('testId2', './testFolder2/**/*.test.js');
  builder.includeByValue('testId4', './testFolder4/**/*.test.js');

  const patterns = builder.build();
  patterns.identify([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js',
    './testFolder2/abc/another.test.js',
    './testFolder3/not-find.test.js'
  ]);

  expect(patterns.hasMatches).toBeTruthy();
  expect([...patterns]).toHaveLength(3);
  expect(patterns.includes).toHaveLength(3);
  expect(patterns.matches).toHaveLength(2);

  const [[, pattern1], [, pattern2], [id, pattern3]] = patterns;
  expect(id).toBe('testId4');
  expect(pattern1.matchedFilenames).toEqual([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js'
  ]);
  expect(pattern2.matchedFilenames).toEqual(['./testFolder2/abc/another.test.js']);
  expect(pattern3.hasMatches).toBeFalsy();
});

// test('should find files in patterns but exclude others', () => {
//   const builder = new PatternsBuilder();
//   builder.includeByValue('testId1', './testFolder1/**/*.test.js');
//   builder.includeByValue('testId2', './testFolder2/**/*.test.js');
//   builder.excludeByValue('testId4', './**/exclude.test.js');
//
//   const patterns = builder.build();
//   patterns.identify([
//     './testFolder1/something.test.js',
//     './testFolder1/abc/another.test.js',
//     './testFolder1/exclude.test.js',
//     './testFolder2/abc/another.test.js'
//   ]);
//
//   console.log(JSON.stringify(patterns))
//
//   expect(patterns.hasMatches).toBeTruthy();
//   expect([...patterns]).toHaveLength(3);
//   expect(patterns.includes).toHaveLength(2);
//   expect(patterns.excludes).toHaveLength(1);
//   expect(patterns.matches).toHaveLength(2);
//
//   const [[,pattern1], [id, pattern2], [,pattern3]] = patterns;
//   expect(id).toBe('testId2');
//   expect(pattern1.matchedFilenames).toEqual(['./testFolder1/something.test.js', './testFolder1/abc/another.test.js']);
//   expect(pattern2.matchedFilenames).toEqual(['./testFolder2/abc/another.test.js']);
//   expect(pattern3.matchedFilenames).toEqual(['./testFolder1/exclude.test.js']);
//   expect(pattern3.hasMatches).toBeTruthy();
//   expect(pattern3.isInclude).toBeFalsy();
// });
