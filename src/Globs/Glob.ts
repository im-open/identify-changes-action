import { GlobExpression } from '../globals';

export enum GlobType {
  include = 'include',
  exclude = 'exclude'
}

export default class Glob {
  readonly value: GlobExpression;
  readonly expression: RegExp;
  readonly type: GlobType;

  constructor(glob: GlobExpression, expression: RegExp, type: GlobType = GlobType.include) {
    if (!glob) throw new TypeError('glob cannot be empty');
    if (!expression) throw new TypeError('expression cannot be empty');

    this.value = glob.trim();
    this.expression = expression;
    this.type = type;
  }

  get isInclude() {
    return this.type === GlobType.include;
  }

  toString() {
    return `${this.value} [${this.type}]`;
  }

  toJSON() {
    return {
      type: this.type,
      value: this.value,
      expression: this.expression
    };
  }
}
