import { minimatch } from 'minimatch';
import Pattern, { PatternType } from './Pattern';

export type PatternOptions = {
  debug: boolean;
  dot: boolean;
  nocase: boolean;
  matchBase: boolean;
  partial: boolean;
};

const DEFAULT_OPTIONS: PatternOptions = {
  debug: false,
  dot: true,
  nocase: true,
  matchBase: true,
  partial: true
};

export class PatternsBuilder {
  readonly options: PatternOptions;
  #patterns: Map<string, Pattern>;

  constructor(options?: PatternOptions | null | undefined) {
    this.options = {
      ...DEFAULT_OPTIONS,
      ...options
    };
    this.#patterns = new Map();
  }

  get patterns() {
    return this.#patterns.entries();
  }

  add(id: string, pattern: Pattern) {
    if (!id) throw new TypeError('id missing');
    if (this.#patterns.has(id)) throw new TypeError(`id of [${id}] already exists`);
    return this.#patterns.set(id, pattern);
  }

  includeByExpression(id: string, value: string, expression: RegExp) {
    return this.add(id, new Pattern(value, expression, PatternType.INCLUDE));
  }

  includeByValue(id: string, value: string) {
    return this.add(id, PatternsBuilder.#for(value, this.options));
  }

  includes(entries: [id: string, patternValue: string][]) {
    const resolvedEntries = entries.map(
      ([id, patternValue]) =>
        [id, PatternsBuilder.#for(patternValue, this.options)] as [string, Pattern]
    );

    this.#patterns = new Map([...this.#patterns, ...resolvedEntries]);
  }

  excludeByExpression(id: string, value: string, expression: RegExp) {
    return this.add(id, new Pattern(value, expression, PatternType.EXCLUDE));
  }

  excludeByValue(id: string, value: string) {
    return this.add(id, PatternsBuilder.#for(value, this.options, PatternType.EXCLUDE));
  }

  static #for(
    patternValue: string,
    options?: PatternOptions,
    type: PatternType = PatternType.INCLUDE
  ) {
    return new Pattern(patternValue, minimatch.makeRe(patternValue, options) as RegExp, type);
  }

  build(): Patterns {
    if (this.#patterns.size < 1)
      throw new TypeError('Cannot build with no patterns included or excluded');
    return new Patterns([...this.#patterns]);
  }
}

export default class Patterns implements Iterable<[id: string, pattern: Pattern]> {
  readonly #patterns: [string, Pattern][];
  #hasIdentified = false;
  #hasMatches = false;

  constructor(patterns: [string, Pattern][]) {
    if (!patterns?.every(([id, pattern]) => id && pattern))
      throw new TypeError('patterns cannot be empty or have empty values');

    this.#patterns = patterns;
  }

  firstMatch(): Pattern {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    const [pattern] = this.matches;
    return pattern;
  }

  get includes(): Pattern[] {
    return this.#patterns.filter(([, pattern]) => pattern.isInclude).map(([, pattern]) => pattern);
  }

  get excludes(): Pattern[] {
    return this.#patterns.filter(([, pattern]) => !pattern.isInclude).map(([, pattern]) => pattern);
  }

  get matches(): Pattern[] {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.includes.filter(pattern => pattern.hasMatches);
  }

  get hasMatches() {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.#hasMatches;
  }

  identify(filenames: string[]): boolean {
    for (const pattern of this.excludes) pattern.identify(filenames);

    const excludedFilenames = this.excludes.flatMap(pattern => pattern.matchedFilenames);
    const includedFilenames = filenames.filter(filename => !excludedFilenames.includes(filename));

    for (const pattern of this.includes) pattern.identify(includedFilenames);

    this.#hasIdentified = true;
    this.#hasMatches = this.matches.length > 0;
    return this.#hasMatches;
  }

  [Symbol.iterator]() {
    return this.#patterns[Symbol.iterator]();
  }

  toJSON() {
    return {
      hasMatches: this.#hasMatches,
      hasIdentified: this.#hasIdentified,
      patterns: Object.fromEntries(this.#patterns)
    };
  }

  toString() {
    return this.#patterns.map(([, pattern]) => `${pattern.type}:${pattern.value}`).join(', ');
  }
}
