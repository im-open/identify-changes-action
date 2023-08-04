// https://www.npmjs.com/package/@actions/core
import * as core from '@actions/core';
import * as github from '@actions/github';
import identifyChanges, { buildPatternsFromInputs } from './identify';

const token = core.getInput('github-token', { required: true });
core.setSecret(token);

const referenceInput = core.getInput('reference');
const baseReferenceInput = core.getInput('base-reference');
const ownerInput = core.getInput('owner');
const repoInput = core.getInput('repo');

const patternInput = core.getMultilineInput('pattern');
const typedPatternsInput = core.getInput('patterns');
const expressionInput = core.getInput('expression');

const excludePatternInput = core.getMultilineInput('exclude-pattern');
const excludeExpressionInput = core.getInput('exclude-expression');

const optionsInput = core.getInput('options');

console.log(`ref input: ${referenceInput}`);
console.log(`base ref input: ${baseReferenceInput}`);

async function run() {
  if (!expressionInput && !patternInput.length && !typedPatternsInput.length)
    throw new TypeError('A pattern or expression is required');

  let foundChanges = false;

  try {
    const octokit = github.getOctokit(token);

    const { owner: ownerContext, repo: repoContext } = github.context.repo;
    const owner = ownerInput || ownerContext;
    const repo = repoInput || repoContext;

    const baseReference = baseReferenceInput
      ? baseReferenceInput
      : (await octokit.rest.repos.getLatestRelease({ owner, repo })).data.tag_name;
    const reference = referenceInput || github.context.ref;

    const patterns = buildPatternsFromInputs({
      optionsInput,
      patternInput,
      excludePatternInput,
      typedPatternsInput,
      expressionInput,
      excludeExpressionInput
    });

    console.info('Processed Inputs', {
      reference,
      baseReference,
      includes: patterns.includes,
      excludes: patterns.excludes
    });

    const { files } = (
      await octokit.rest.repos.compareCommitsWithBasehead({
        owner: owner,
        repo: repo,
        basehead: `${baseReference}...${reference}`
      })
    ).data;

    const filenames =
      files?.filter(file => file.status != 'unchanged').map(({ filename }) => filename) ?? [];

    console.debug('Filenames that have changed', filenames);

    foundChanges = await identifyChanges(filenames, patterns);
  } finally {
    core.setOutput('result', foundChanges);
  }
}

run().catch((error: Error) => {
  core.setFailed(error.message);
  throw error;
});
