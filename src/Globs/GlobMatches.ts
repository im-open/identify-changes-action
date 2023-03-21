import TaggedExpression from './TaggedExpression';
import { Filename } from '../globals';

export type GlobMatcherEntry = [name: string, matcher: GlobMatcher];

export class GlobMatcher {
  readonly tagged: TaggedExpression;
  readonly #matchedFilenames: string[];

  #hasIdentified = false;
  #hasMatches = false;

  constructor(expression: TaggedExpression) {
    if (!expression) throw new TypeError('tagged expression cannot be empty');
    this.tagged = expression;
    this.#matchedFilenames = [];
  }

  protected isMatch(filename?: Filename): boolean {
    const resolvedFilename = filename?.trim();
    if (!resolvedFilename) return false;
    return resolvedFilename.match(this.tagged.expression) !== null;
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
    return this.tagged.isInclude;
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
    return `${this.tagged.toString()} ${this.#matchedFilenames.length}`;
  }

  toJSON() {
    return {
      ...this.tagged.toJSON(),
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
    if (!matchers?.every(([name, matcher]) => name && matcher instanceof GlobMatcher))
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
      const { tagged, hasMatches, firstMatchedFilename } = matcher;
      return { tagged, hasMatches, firstMatchedFilename };
    });
  }

  firstMatch(): GlobMatcher {
    if (!this.#hasIdentified) throw new TypeError('Must first identify matches');
    const [matcher] = this.matches;
    return matcher;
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
