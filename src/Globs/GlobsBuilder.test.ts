import { GlobBuilder } from './GlobsBuilder';

test('should not find single file in single glob expression', () => {
  const builder = new GlobBuilder();
  builder.includeBlogPattern('testName', './testFolder/**/*.test.js');

  const matchers = builder.build();
  matchers.identify(['./testFolder/something.test.ts']);

  expect(matchers.hasMatches).toBeFalsy();
  expect([...matchers]).toHaveLength(1);
  expect(matchers.includes).toHaveLength(1);
  expect(matchers.matches).toHaveLength(0);

  const [[, matcher]] = matchers;
  expect(matcher.firstMatchedFilename).toBeUndefined();
});

test('should find single file in single glob expression', () => {
  const builder = new GlobBuilder();
  builder.includeBlogPattern('testName', './testFolder/**/*.test.js');

  const matchers = builder.build();
  matchers.identify(['./testFolder/something.test.js']);

  expect(matchers.hasMatches).toBeTruthy();
  expect([...matchers]).toHaveLength(1);
  expect(matchers.includes).toHaveLength(1);
  expect(matchers.matches).toHaveLength(1);

  const matcher = matchers.firstMatch();
  expect(matcher.firstMatchedFilename).toBe('./testFolder/something.test.js');
});

test('should find file in single glob expression from list of files', () => {
  const builder = new GlobBuilder();
  builder.includeBlogPattern('testName', './testFolder/**/*.test.js');

  const matchers = builder.build();
  matchers.identify(['./testFolder/something.test.js', './testFolder/abc/another.test.wrong']);

  expect(matchers.hasMatches).toBeTruthy();
  expect([...matchers]).toHaveLength(1);
  expect(matchers.includes).toHaveLength(1);
  expect(matchers.matches).toHaveLength(1);

  const matcher = matchers.firstMatch();
  expect(matcher.firstMatchedFilename).toBe('./testFolder/something.test.js');
  expect(matcher.matchedFilenames).toHaveLength(1);
});

test('should find files in single glob expression from list of files', () => {
  const builder = new GlobBuilder();
  builder.includeBlogPattern('testName', './testFolder/**/*.test.js');

  const matchers = builder.build();
  matchers.identify(['./testFolder/something.test.js', './testFolder/abc/another.test.js']);

  expect(matchers.hasMatches).toBeTruthy();
  expect([...matchers]).toHaveLength(1);
  expect(matchers.includes).toHaveLength(1);
  expect(matchers.matches).toHaveLength(1);

  const [[name, matcher]] = matchers;
  expect(name).toBe('testName');
  expect(matcher.firstMatchedFilename).toBe('./testFolder/something.test.js');
  expect(matcher.matchedFilenames).toEqual([
    './testFolder/something.test.js',
    './testFolder/abc/another.test.js'
  ]);
});

test('should find files in glob expressions from list of files', () => {
  const builder = new GlobBuilder();
  builder.includeGlobPatterns('test', ['./{testFolder1,testFolder2,testFolder3}/**/*.test.js']);

  const matchers = builder.build();
  matchers.identify([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js',
    './testFolder2/abc/another.test.js',
    './testFolder3/not-find.js'
  ]);

  expect(matchers.hasMatches).toBeTruthy();

  const [[name, matcher]] = matchers;
  expect(name).toBe('test_0');
  expect(matcher.matchedFilenames).toEqual([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js',
    './testFolder2/abc/another.test.js'
  ]);
  expect(matcher.isInclude).toBeTruthy();
  expect(matcher.isInclude).toBeTruthy();
});

test('should find files in glob expression from list of files but not others', () => {
  const builder = new GlobBuilder();
  builder.includeBlogPattern('testName1', './testFolder1/**/*.test.js');
  builder.includeBlogPattern('testName2', './testFolder2/**/*.test.js');
  builder.includeBlogPattern('testName4', './testFolder4/**/*.test.js');

  const matchers = builder.build();
  matchers.identify([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js',
    './testFolder2/abc/another.test.js',
    './testFolder3/not-find.test.js'
  ]);

  expect(matchers.hasMatches).toBeTruthy();
  expect([...matchers]).toHaveLength(3);
  expect(matchers.includes).toHaveLength(3);
  expect(matchers.matches).toHaveLength(2);

  const [[, matcher1], [, matcher2], [matcher3Name, matcher3]] = matchers;
  expect(matcher1.matchedFilenames).toEqual([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js'
  ]);
  expect(matcher2.matchedFilenames).toEqual(['./testFolder2/abc/another.test.js']);
  expect(matcher3.hasMatches).toBeFalsy();
  expect(matcher3Name).toBe('testName4');
});

test('should find files in glob expression but exclude others', () => {
  const builder = new GlobBuilder();
  builder.includeBlogPattern('testName1', './testFolder1/**/*.test.js');
  builder.includeBlogPattern('testName2', './testFolder2/**/*.test.js');
  builder.excludeGlobPatterns('testName4', ['./**/exclude.test.js']);

  const matchers = builder.build();
  matchers.identify([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js',
    './testFolder1/exclude.test.js',
    './testFolder2/abc/another.test.js'
  ]);

  expect(matchers.hasMatches).toBeTruthy();
  expect([...matchers]).toHaveLength(3);
  expect(matchers.includes).toHaveLength(2);
  expect(matchers.excludes).toHaveLength(1);
  expect(matchers.matches).toHaveLength(2);

  const [[, matcher1], [name2, matcher2], [, matcher3]] = matchers;
  expect(name2).toBe('testName2');
  expect(matcher1.matchedFilenames).toEqual([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js'
  ]);
  expect(matcher2.matchedFilenames).toEqual(['./testFolder2/abc/another.test.js']);
  expect(matcher3.matchedFilenames).toEqual(['./testFolder1/exclude.test.js']);
  expect(matcher3.hasMatches).toBeTruthy();
  expect(matcher3.isInclude).toBeFalsy();
});

test('should find files from named glob expressions', () => {
  const builder = new GlobBuilder();
  builder.includeGlobPatternByEntries([
    ['testName1', './testFolder1/**/*.test.js'],
    ['testName2', './testFolder2/**/*.test.js']
  ]);

  const matchers = builder.build();
  matchers.identify([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js',
    './testFolder2/abc/another.test.js',
    './testFolder3/not-find.test.js'
  ]);

  expect(matchers.hasMatches).toBeTruthy();
  expect([...matchers]).toHaveLength(2);
  expect(matchers.includes).toHaveLength(2);
  expect(matchers.matches).toHaveLength(2);

  const [[name, matcher1], [, matcher2]] = matchers;
  expect(name).toBe('testName1');
  expect(matcher1.matchedFilenames).toEqual([
    './testFolder1/something.test.js',
    './testFolder1/abc/another.test.js'
  ]);
  expect(matcher1.isInclude).toBeTruthy();
  expect(matcher2.matchedFilenames).toEqual(['./testFolder2/abc/another.test.js']);
  expect(matcher2.isInclude).toBeTruthy();
});
