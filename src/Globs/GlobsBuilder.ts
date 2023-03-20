import Glob, { GlobType } from './Glob';
import minimatch from 'minimatch';
import GlobMatches, { GlobMatcher } from './GlobMatches';
import { GlobPattern } from '../globals';

type GlobEntry = [name: string, glob: Glob];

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
  #globs: Map<string, Glob>;

  constructor(options: GlobBuilderOptions = {}) {
    const { globExpressionOptions } = options;
    this.globExpressionOptions = {
      ...DEFAULT_GLOB_EXPRESSION_OPTIONS,
      ...(globExpressionOptions ?? {})
    };
    this.#globs = new Map();
  }

  get entries() {
    return this.#globs.entries();
  }

  add(name: string, glob: Glob) {
    if (!name) throw new TypeError('id missing');
    if (!Glob) throw new TypeError('glob missing');
    if (this.#globs.has(name)) throw new TypeError(`name [${name}] already exists`);
    return this.#globs.set(name, glob);
  }

  includeByExpression(name: string, globPattern: GlobPattern, expression: RegExp) {
    return this.add(name, new Glob(globPattern, expression, GlobType.include));
  }

  includeByGlobPattern(name: string, globPattern: GlobPattern) {
    return this.add(name, GlobBuilder.for(globPattern, this.globExpressionOptions));
  }

  includes(entries: [name: string, globPattern: GlobPattern][]) {
    const resolvedEntries = entries.map<GlobEntry>(([name, globPattern]) => [
      name,
      GlobBuilder.for(globPattern, this.globExpressionOptions)
    ]);
    this.#globs = new Map([...this.#globs, ...resolvedEntries]);
  }

  excludeByExpression(name: string, globPattern: GlobPattern, expression: RegExp) {
    return this.add(name, new Glob(globPattern, expression, GlobType.exclude));
  }

  excludeByGlobPattern(name: string, globPattern: GlobPattern) {
    return this.add(
      name,
      GlobBuilder.for(globPattern, this.globExpressionOptions, GlobType.exclude)
    );
  }

  static for(
    globPattern: string,
    options?: GlobExpressionOptions,
    type: GlobType = GlobType.include
  ) {
    return new Glob(globPattern, minimatch.makeRe(globPattern, options) as RegExp, type);
  }

  build(): GlobMatches {
    if (this.#globs.size < 1) {
      throw new TypeError('Cannot build with no globs included or excluded');
    }

    const matchers = [...this.#globs].map<[string, GlobMatcher]>(([name, glob]) => [
      name,
      new GlobMatcher(glob)
    ]);
    return new GlobMatches(matchers);
  }
}
