import * as core from '@actions/core';
import { context, getOctokit } from '@actions/github';
import { isPullRequest, OUTPUT_RESULT_NAME } from './globals';
import { getAllFiles } from './files';
import identifyChanges, { buildGlobsFromInputs } from './identify';

const token = core.getInput('github-token', { required: true });
core.setSecret(token);

// Global inputs
// ------------
// Reference specific inputs initialized in files.ts

const referenceInput = core.getInput('reference');
const fallBackToWorkflowContext = core.getBooleanInput('fallback-to-workflow-context');

const namedGlobPatternsInput = core.getInput('named-patterns');
const globExpressionOptionsInput = core.getInput('options');

// Note multiline input filters out empty strings and then performs a trim, in that order.
// https://github.com/actions/toolkit/blob/457303960f03375db6f033e214b9f90d79c3fe5c/packages/core/src/core.ts#L148
const includeGlobPatternInputs = core.getMultilineInput('patterns', { trimWhitespace: true });
const includePatternInputs = core.getMultilineInput('expressions', { trimWhitespace: true });
const excludeGlobPatternInputs = core.getMultilineInput('exclude-patterns', {
  trimWhitespace: true
});
const excludePatternInputs = core.getMultilineInput('exclude-expressions', {
  trimWhitespace: true
});

// ------------

let foundChanges = false;
async function run() {
  if (
    !includePatternInputs.length &&
    !includeGlobPatternInputs.length &&
    !namedGlobPatternsInput.length &&
    !excludeGlobPatternInputs.length &&
    !excludePatternInputs.length
  ) {
    core.setFailed('A glob expression or regular expression is required');
    return;
  }

  const reference = referenceInput || (fallBackToWorkflowContext ? context.ref : undefined);
  if (!reference && !isPullRequest) {
    core.setFailed(
      "Reference [release, tag, branch or sha] is required when parsing work items not from a PR or when 'fallback-to-workflow-context' is disabled"
    );
    return;
  }

  core.setOutput(OUTPUT_RESULT_NAME, false);

  const octokit = getOctokit(token);

  const patterns = buildGlobsFromInputs({
    globExpressionOptionsInput,
    namedGlobPatternsInput,
    includeGlobPatternInputs: includeGlobPatternInputs.filter(Boolean),
    excludeGlobPatternInputs: excludeGlobPatternInputs.filter(Boolean),
    includePatternInputs: includePatternInputs.filter(Boolean),
    excludePatternInputs: excludePatternInputs.filter(Boolean)
  });

  const filenames = await getAllFiles(octokit, reference);
  if (!filenames.length) {
    core.warning('No files changed!', { title: context.action });
    return;
  }
  console.info('Files changed', JSON.stringify(filenames, undefined, 2));
  foundChanges = await identifyChanges(filenames, patterns);
}

run()
  .catch((error: Error) => {
    core.setFailed(error.message);
    throw error;
  })
  .finally(() => {
    core.setOutput(OUTPUT_RESULT_NAME, foundChanges);
  });
