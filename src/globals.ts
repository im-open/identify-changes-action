import { context } from '@actions/github';

export type Filename = string;
export type GlobExpression = string;

export const REFS_HEADS = `refs/heads/`;
export const REFS_TAGS = `refs/tags/`;
export const REFS_PULL = `refs/pull/`;
export const REFS_PREFIXES_EXPRESSION = /^refs\/(heads|tags|pull)\//gi;

export const DEFAULT_RESULT_PROP_NAME = 'result';
export const isPullRequest =
  context.eventName === 'pull_request' || context.eventName === 'pull_request_target';
