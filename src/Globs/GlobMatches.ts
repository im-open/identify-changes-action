import Glob from './Glob';
import { Filename } from '../globals';

export type GlobMatcherEntry = [name: string, matcher: GlobMatcher];

export class GlobMatcher {
  readonly glob: Glob;
  readonly #matchedFilenames: string[];

  #hasIdentified = false;
  #hasMatches = false;

  constructor(glob: Glob) {
    if (!glob) throw new TypeError('glob cannot be empty');
    this.glob = glob;
    this.#matchedFilenames = [];
  }

  protected isMatch(filename?: Filename): boolean {
    const resolvedFilename = filename?.trim();
    if (!resolvedFilename) return false;
    return resolvedFilename.match(this.glob.expression) !== null;
  }

  identify(filenames: Filename[]): boolean {
    for (const filename of filenames.filter(Boolean)) {
      if (!this.isMatch(filename)) continue;
      this.#matchedFilenames.push(filename.trim());
    }

    this.#hasIdentified = true;

    this.#hasMatches = this.#matchedFilenames.length > 0;
    return this.#hasMatches;
  }

  get isInclude() {
    return this.glob.isInclude;
  }

  get hasMatches() {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.#hasMatches;
  }

  get matchedFilenames() {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.#matchedFilenames;
  }

  get firstMatchedFilename(): string {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.matchedFilenames[0];
  }

  toString() {
    return `${this.glob.toString()} ${this.#matchedFilenames.length}`;
  }

  toJSON() {
    return {
      ...this.glob.toJSON(),
      matchFound: this.hasMatches,
      matchedFilenames: this.#matchedFilenames
    };
  }
}

export default class GlobMatches implements Iterable<GlobMatcherEntry> {
  readonly #matcherEntries: GlobMatcherEntry[];
  #hasIdentified = false;
  #hasMatches = false;

  constructor(matchers: GlobMatcherEntry[]) {
    if (!matchers?.every(([name, glob]) => name && glob instanceof GlobMatcher))
      throw new TypeError('matchers cannot be empty or have empty values');

    this.#matcherEntries = matchers;
  }

  get count() {
    return this.#matcherEntries.length;
  }

  get totalMatches() {
    return this.matches.length;
  }

  get matchers() {
    return this.#matcherEntries.map(([, matcher]) => {
      const { glob, hasMatches, firstMatchedFilename } = matcher;
      return { glob, hasMatches, firstMatchedFilename };
    });
  }

  firstMatch(): GlobMatcher {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    const [glob] = this.matches;
    return glob;
  }

  get includes(): GlobMatcher[] {
    return this.#matcherEntries
      .filter(([, matcher]) => matcher.isInclude)
      .map(([, matcher]) => matcher);
  }

  get excludes(): GlobMatcher[] {
    return this.#matcherEntries
      .filter(([, matcher]) => !matcher.isInclude)
      .map(([, matcher]) => matcher);
  }

  get matches(): GlobMatcher[] {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.includes.filter(matcher => matcher.hasMatches);
  }

  get matchedFilenames(): Filename[] {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.includes
      .filter(matcher => matcher.hasMatches)
      .flatMap(matcher => matcher.matchedFilenames);
  }

  get hasMatches() {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    return this.#hasMatches;
  }

  identify(filenames: string[]): boolean {
    for (const matcher of this.excludes) matcher.identify(filenames);

    const excludedFilenames = this.excludes.flatMap(matcher => matcher.matchedFilenames);
    const includedFilenames = filenames.filter(filename => !excludedFilenames.includes(filename));

    for (const matcher of this.includes) matcher.identify(includedFilenames);

    this.#hasIdentified = true;
    this.#hasMatches = this.matches.length > 0;
    return this.#hasMatches;
  }

  [Symbol.iterator]() {
    return this.#matcherEntries[Symbol.iterator]();
  }

  toJSON() {
    return {
      hasMatches: this.#hasMatches,
      hasIdentified: this.#hasIdentified,
      matchers: Object.fromEntries(this.#matcherEntries)
    };
  }

  toString() {
    return this.#matcherEntries.map(([, matcher]) => matcher.toString()).join(', ');
  }
}
