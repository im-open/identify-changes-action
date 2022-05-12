export enum PatternType {
  INCLUDE = 'include',
  EXCLUDE = 'exclude'
}

export default class Pattern {
  readonly value: string;
  readonly expression: RegExp;
  readonly type: PatternType;
  readonly #matchedFilenames: string[];

  #hasIdentified = false;
  #hasMatches = false;

  constructor(value: string, expression: RegExp, type: PatternType = PatternType.INCLUDE) {
    if (!value) throw new TypeError('value cannot be empty');
    if (!expression) throw new TypeError('value cannot be empty');

    this.value = value.trim();
    this.expression = expression;
    this.type = type;
    this.#matchedFilenames = [];
  }

  isMatch(filename: string | undefined | null): boolean {
    const resolvedFilename = filename?.trim();
    if (!resolvedFilename) return false;
    return resolvedFilename.match(this.expression) !== null;
  }

  identify(filenames: string[]): boolean {
    for (const filename of filenames.filter(filename => filename)) {
      if (!this.isMatch(filename)) continue;
      this.#matchedFilenames.push(filename.trim());
    }

    this.#hasIdentified = true;

    this.#hasMatches = this.#matchedFilenames.length > 0;
    return this.#hasMatches;
  }

  get isInclude() {
    return this.type === PatternType.INCLUDE;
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

  toJSON() {
    return {
      type: this.type,
      value: this.value,
      matchFound: this.hasMatches,
      matchedFilenames: this.#matchedFilenames
    };
  }
}
