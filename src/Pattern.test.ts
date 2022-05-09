import Pattern, { DEFAULT_OPTIONS } from './Pattern';

test('should not find single file in pattern', () => {
  const pattern = Pattern.for('./testFolder/**.test.js', DEFAULT_OPTIONS, 'test-pattern');

  expect(pattern.isMatch('./wrongFolder/something.test.js')).toBeFalsy();
  expect(pattern.matchFound).toBeFalsy();
  expect(pattern.matchedFilename).toBeUndefined();
});

test('should find single file in pattern', () => {
  const pattern = Pattern.for('./testFolder/**.test.js', DEFAULT_OPTIONS, 'test-pattern');

  expect(pattern.isMatch('./testFolder/something.test.js')).toBeTruthy();
  expect(pattern.matchFound).toBeTruthy();
  expect(pattern.matchedFilename).toBe('./testFolder/something.test.js');
});

test('should not find file in pattern from list of files', () => {
  const pattern = Pattern.for('./testFolder/**.test.js', DEFAULT_OPTIONS);

  expect(pattern.identifyMatch(['./testFolder/something.test.ts'])).toBeFalsy();
  expect(pattern.matchFound).toBeFalsy();
  expect(pattern.matchedFilename).toBeUndefined();
});

test('should find file in pattern from list of files', () => {
  const pattern = Pattern.for('./testFolder/**.test.js', DEFAULT_OPTIONS, 'test-pattern');

  expect(
    pattern.identifyMatch(['./testFolder/something.test.ts', './testFolder/something.test.js'])
  ).toBeTruthy();
  expect(pattern.matchFound).toBeTruthy();
  expect(pattern.matchedFilename).toBe('./testFolder/something.test.js');

  expect(pattern.identifyMatch(['asdf'])).toBeTruthy();
});
