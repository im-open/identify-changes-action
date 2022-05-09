// https://www.npmjs.com/package/@actions/core
import * as core from '@actions/core';
import { getLatestRelease, removeAllLineEndings } from './utils';
import * as github from '@actions/github';
import minimatch from 'minimatch';

const token = core.getInput('github-token', { required: true });
core.setSecret(token);

const referenceInput = core.getInput('reference', { required: true });
const baseReferenceInput = core.getInput('base-reference');
const ownerInput = core.getInput('owner');
const repoInput = core.getInput('repo');
const expressionInput = core.getInput('expression');
const patternsInput = core.getInput('patterns');
const typedPatternsInput = core.getInput('typed-patterns');
const optionsInput = core.getInput('options');

interface Pattern {
  value: string;
  expression: RegExp;
}

class Pattern {
  readonly value: string;
  readonly expression: RegExp;
  readonly name: string | undefined;

  constructor(value: string, expression: RegExp, name?: string) {
    if (value) throw new TypeError('value cannot be empty');
    if (expression) throw new TypeError('value cannot be empty');

    this.value = value.trim();
    this.expression = expression;
    this.name = name;
  }

  public static for(name: string, pattern: string, options?: any) {
    return new Pattern(pattern, minimatch.makeRe(pattern, options), name);
  }

  public static for(pattern: string, options?: any) {
    return new Pattern(pattern, minimatch.makeRe(pattern, options));
  }
}

function resolveExpression() {
  const options = typedPatternsInput ? JSON.parse(removeAllLineEndings(optionsInput)) : DEFAULT_OPTIONS;

  const expressionPattern = expressionInput.trim() ? [
     new Pattern(expressionInput, new RegExp(expressionInput, 'g' + (options.nocase ? 'i' : '')))
  ] : [];

  const unTypedPatterns = patternsInput?.split('\n')
    .filter(pattern => pattern?.trim())
    .map(pattern => Pattern.for(pattern, options)) ?? [];

  const typedPatternEntries = Object.entries(typedPatternsInput ? JSON.parse(removeAllLineEndings(typedPatternsInput)) : {})
    .filter(([, pattern]) => pattern.trim())
    .map(([name, pattern]) => [name, {
      expression: minimatch.makeRe(pattern, options),
      value: pattern
    }]) ?? [];

  return expressionPattern.concat(unTypedPatterns).concat(typedPatternEntries);
}

async function sanitizeInputs(gitHubRest) {
  if (!expressionInput && patternsInput && typedPatternsInput)
      throw new TypeError('A pattern or experssion is required');

  const baseReference = baseReferenceInput ? baseReferenceInput : await getLatestRelease(gitHubRest);

  return {
    expressionEntries: resolveExpression(),
    reference: referenceInput || github.context.ref,
    baseReference
  };
}

async function run() {
  try {

    const { owner: ownerContext, repo: repoContext } = github.context.repo;
    const octokit = github.getOctokit(token);
    const rest = {
      octokit,
      owner: ownerInput || ownerContext,
      repo: repoInput || repoContext
    };

    const sanitizedInputs = await sanitizeInputs(rest);
    console.debug('Processed Input', sanitizedInputs);

    const { expressionEntries, reference, baseReference, options } = sanitizeInputs;

    const files = await compareCommitsWithBasehead(reference, baseReference, rest);

    let hasChanges = false;
    let identifiedTypedPatterns = [];

    for (const { filename } of files) {
      console.debug(filename);

      const identifiedExpressionEntries = expressionEntries
        .filter(([name, pattern]) => identifiedTypedPatterns.indexOf(name) === -1 && filename.match(pattern.expression));

      if (!identifiedExpressionEntries.length) {
        core.debug(`No match for file [${filename}]`);
        continue;
      }

      core.info(`Found match for file [${filename}]`);
      hasChanges = true;

      if (core.isDebug())
        identifiedExpressionEntries.forEach(([name, pattern]) => core.debug(`File [${filename} matched on ${name} against expresssion [${pattern.value}]`));

      identifiedTypedPatterns = {
        ...identifiedTypedPatterns
        ...(identifiedExpressionEntries)
      };
    }

    for (const [name, pattern] of expressionEntries) {
      if (identifiedTypedPatterns.indexOf(name) > 0) {
        core.notice(`Changes identified ${name && `on ${name}`} with pattern {${pattern.value}}`);
        core.setOutput(name, true);
        continue;
      }

      if (core.isDebug())
        core.debug(`Changes not identified on ${name ? name : '...'} against pattern [${pattern.value}]`);

      core.setOutput(name, false);
    }

    if (hasChanges && !expressionEntries.length) {
      core.notice(`Changes identified`);
    }

    if (!hasChanges && !expressionEntries.length) {
      console.warn(`No changes identified`);
    }

    return hasChanges;

  } catch (error) {
    core.setFailed(error.message);
    throw error;
  }
}

run();
