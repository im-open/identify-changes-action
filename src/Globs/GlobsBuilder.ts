import TaggedExpression, { ExpressionType, Glob } from './TaggedExpression';
import minimatch from 'minimatch';
import GlobMatches, { GlobMatcher } from './GlobMatches';
import { GlobPattern } from '../globals';

export interface GlobExpressionOptions {
  debug: boolean;
  dot: boolean;
  nocase: boolean;
  matchBase: boolean;
  partial: boolean;
}

const DEFAULT_GLOB_EXPRESSION_OPTIONS: GlobExpressionOptions = {
  debug: false,
  dot: true,
  nocase: true,
  matchBase: true,
  partial: true
};

export interface GlobBuilderOptions {
  globExpressionOptions?: GlobExpressionOptions;
}

export class GlobBuilder {
  readonly globExpressionOptions: GlobExpressionOptions;
  #taggedEntries: Map<string, TaggedExpression>;

  constructor(options: GlobBuilderOptions = {}) {
    const { globExpressionOptions } = options;
    this.globExpressionOptions = {
      ...DEFAULT_GLOB_EXPRESSION_OPTIONS,
      ...(globExpressionOptions ?? {})
    };
    this.#taggedEntries = new Map();
  }

  get entries() {
    return this.#taggedEntries.entries();
  }

  add(name: string, tagged: TaggedExpression) {
    if (!name) throw new TypeError('id missing');
    if (!tagged) throw new TypeError('tagged expression missing');
    if (this.#taggedEntries.has(name)) throw new TypeError(`name [${name}] already exists`);
    return this.#taggedEntries.set(name, tagged);
  }

  includeGlobPatternByEntries(entries: [name: string, globPattern: GlobPattern][]) {
    for (const [name, pattern] of entries) {
      this.includeBlogPattern(name, pattern);
    }
    return this;
  }

  includeBlogPattern(name: string, globPattern: GlobPattern) {
    return this.add(
      name,
      GlobBuilder.glob(globPattern, ExpressionType.include, this.globExpressionOptions)
    );
  }

  includeGlobPatterns(name: string, globPatterns: GlobPattern[]) {
    globPatterns.forEach((pattern, index) => this.includeBlogPattern(`${name}_${index}`, pattern));
    return this;
  }

  excludeGlobPattern(name: string, globPattern: GlobPattern) {
    return this.add(
      name,
      GlobBuilder.glob(globPattern, ExpressionType.exclude, this.globExpressionOptions)
    );
  }

  excludeGlobPatterns(name: string, globPatterns: GlobPattern[]) {
    globPatterns.forEach((pattern, index) => this.excludeGlobPattern(`${name}_${index}`, pattern));
    return this;
  }

  includePattern(name: string, pattern: string) {
    return this.add(
      name,
      GlobBuilder.expression(pattern, ExpressionType.include, this.globExpressionOptions)
    );
  }

  includePatterns(name: string, patterns: string[]) {
    patterns.forEach((pattern, index) => this.includePattern(`${name}_${index}`, pattern));
    return this;
  }

  excludeExpression(name: string, pattern: string) {
    return this.add(
      name,
      GlobBuilder.expression(pattern, ExpressionType.exclude, this.globExpressionOptions)
    );
  }

  excludeExpressions(name: string, patterns: string[]) {
    patterns.forEach((pattern, index) => this.excludeExpression(`${name}_${index}`, pattern));
    return this;
  }

  static expression(
    pattern: string,
    type: ExpressionType = ExpressionType.include,
    options?: GlobExpressionOptions
  ): TaggedExpression {
    return new TaggedExpression(new RegExp(pattern, 'g' + (options?.nocase ? 'i' : '')), type);
  }

  static glob(
    globPattern: string,
    type: ExpressionType = ExpressionType.include,
    options?: GlobExpressionOptions
  ): Glob {
    return new Glob(globPattern, minimatch.makeRe(globPattern, options) as RegExp, type);
  }

  build(): GlobMatches {
    if (this.#taggedEntries.size < 1) {
      throw new TypeError('Cannot build with no missing tagged expressions');
    }

    const matchers = [...this.#taggedEntries].map<[string, GlobMatcher]>(([name, glob]) => [
      name,
      new GlobMatcher(glob)
    ]);
    return new GlobMatches(matchers);
  }
}
