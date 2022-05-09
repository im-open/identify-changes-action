import minimatch from 'minimatch';

export type PatternOptions = {
  debug: boolean;
  dot: boolean;
  nocase: boolean;
  matchBase: boolean;
  patrial: boolean;
};

export const DEFAULT_OPTIONS: PatternOptions = {
  debug: false,
  dot: true,
  nocase: true,
  matchBase: true,
  patrial: true
};

export default class Pattern {
  public readonly value: string;
  public readonly expression: RegExp;
  public readonly name: string | undefined;

  #matchedFilename: string | undefined = undefined;

  constructor(value: string, expression: RegExp, name?: string) {
    if (!value) throw new TypeError('value cannot be empty');
    if (!expression) throw new TypeError('value cannot be empty');

    this.value = value.trim();
    this.expression = expression;
    this.name = name;
  }

  public isMatch(filename: string | undefined | null): boolean {
    const resolvedFilename = filename?.trim();
    if (!resolvedFilename) return false;
    if (resolvedFilename.match(this.expression) === null) return false;

    this.#matchedFilename = resolvedFilename;
    return true;
  }

  public identifyMatch(files: Array<string>) {
    if (this.matchFound) return true;

    for (const filename of files) {
      if (this.isMatch(filename)) return true;
    }

    return this.matchFound;
  }

  public get matchedFilename() {
    return this.#matchedFilename;
  }

  public get matchFound() {
    return this.matchedFilename !== undefined;
  }

  toJSON() {
    return {
      name: this.name,
      value: this.value,
      matchFound: this.matchFound,
      matchedFilename: this.matchedFilename
    };
  }

  public static for(pattern: string, options?: PatternOptions, name?: string) {
    return new Pattern(
      pattern,
      minimatch.makeRe(pattern, {
        ...DEFAULT_OPTIONS,
        ...options
      }),
      name
    );
  }
}
