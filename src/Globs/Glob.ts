import { GlobPattern } from '../globals';

export enum GlobType {
  include = 'include',
  exclude = 'exclude'
}

export default class Glob {
  readonly pattern: GlobPattern;
  readonly expression: RegExp;
  readonly type: GlobType;

  constructor(globPattern: GlobPattern, expression: RegExp, type: GlobType = GlobType.include) {
    if (!globPattern) throw new TypeError('glob pattern cannot be empty');
    if (!expression) throw new TypeError('expression cannot be empty');

    this.pattern = globPattern.trim();
    this.expression = expression;
    this.type = type;
  }

  get isInclude() {
    return this.type === GlobType.include;
  }

  toString() {
    return `${this.pattern} [${this.type}]`;
  }

  toJSON() {
    return {
      type: this.type,
      value: this.pattern,
      expression: this.expression
    };
  }
}
