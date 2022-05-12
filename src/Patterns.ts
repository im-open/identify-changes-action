import minimatch from 'minimatch';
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

  include(id: string, pattern: Pattern) {
    if (!id) throw new TypeError('id missing');
    if (this.#patterns.has(id)) throw new TypeError(`id of [${id}] already exists`);
    return this.#patterns.set(id, pattern);
  }

  includeByExpression(id: string, value: string, expression: RegExp) {
    return this.include(id, new Pattern(value, expression, PatternType.INCLUDE));
  }

  includeByValue(id: string, value: string) {
    return this.include(id, PatternsBuilder.#for(value, this.options));
  }

  includes(entries: [id: string, patternValue: string][]) {
    const resolvedEntries = entries.map(
      ([id, patternValue]) =>
        [id, PatternsBuilder.#for(patternValue, this.options)] as [string, Pattern]
    );

    this.#patterns = new Map([...this.#patterns, ...resolvedEntries]);
  }

  // exclude()
  // excludes()

  static #for(
    patternValue: string,
    options?: PatternOptions,
    type: PatternType = PatternType.INCLUDE
  ) {
    return new Pattern(patternValue, minimatch.makeRe(patternValue, options), type);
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

  identify(filenames: string[]): boolean {
    // filter out filenames that are excluded

    for (const [, pattern] of this.#patterns.filter(([, pattern]) => pattern.isInclude)) {
      pattern.identify(filenames);
      if (pattern.hasMatches) this.#hasMatches = true;
    }

    this.#hasIdentified = true;
    return this.#hasMatches;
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
    return this.#patterns.filter(([, pattern]) => pattern.hasMatches).map(([, pattern]) => pattern);
  }

  get hasMatches() {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.#hasMatches;
  }

  [Symbol.iterator]() {
    return this.#patterns[Symbol.iterator]();
  }

  toJSON() {
    return {
      foundChanges: this.#hasMatches,
      hasIdentified: this.#hasIdentified,
      patterns: Object.fromEntries(this.#patterns)
    };
  }

  toString() {
    return this.#patterns.map(([, pattern]) => `${pattern.type}:${pattern.value}`).join(', ');
  }
}
