import { GlobPattern } from '../globals';

export enum ExpressionType {
  include = 'include',
  exclude = 'exclude'
}

export default class TaggedExpression {
  readonly expression: RegExp;
  readonly type: ExpressionType;

  constructor(expression: RegExp, type: ExpressionType = ExpressionType.include) {
    if (!expression) throw new TypeError('expression cannot be empty');
    if (!type) throw new TypeError('type cannot be empty');

    this.expression = expression;
    this.type = type;
  }

  get value() {
    return this.expression.toString();
  }

  get isInclude() {
    return this.type === ExpressionType.include;
  }

  toString() {
    return `${this.expression} [${this.type}]`;
  }

  toJSON() {
    return {
      type: this.type,
      expression: this.expression
    };
  }
}

export class Glob extends TaggedExpression {
  readonly pattern: GlobPattern;

  constructor(
    globPattern: GlobPattern,
    expression: RegExp,
    type: ExpressionType = ExpressionType.include
  ) {
    if (!globPattern?.trim()) throw new TypeError('glob pattern cannot be empty');
    super(expression, type);
    this.pattern = globPattern?.trim();
  }

  get value() {
    return this.pattern;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      pattern: this.pattern
    };
  }
}
