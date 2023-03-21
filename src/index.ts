import * as core from '@actions/core';
import { context, getOctokit } from '@actions/github';
import { OUTPUT_RESULT_NAME } from './globals';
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
const includeGlobPatternInputs = core.getMultilineInput('patterns');
const includePatternInputs = core.getMultilineInput('expressions');

const excludeGlobPatternInputs = core.getMultilineInput('exclude-patterns');
const excludePatternInputs = core.getMultilineInput('exclude-expressions');

const globExpressionOptionsInput = core.getInput('options');

// ------------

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

  core.setOutput(OUTPUT_RESULT_NAME, false);

  const octokit = getOctokit(token);

  const patterns = buildGlobsFromInputs({
    globExpressionOptionsInput,
    includeGlobPatternInputs,
    excludeGlobPatternInputs,
    namedGlobPatternsInput,
    includePatternInputs,
    excludePatternInputs
  });

  const reference = referenceInput || (fallBackToWorkflowContext ? context.ref : undefined);
  const filenames = await getAllFiles(octokit, reference);

  if (!filenames.length) {
    core.warning('No files changed!', { title: context.action });
    return;
  }
  console.info('Filenames changed', JSON.stringify(filenames, undefined, 2));

  const foundChanges = await identifyChanges(filenames, patterns);
  core.setOutput(OUTPUT_RESULT_NAME, foundChanges);
}

run().catch((error: Error) => {
  core.setOutput(OUTPUT_RESULT_NAME, false);
  core.setFailed(error.message);
  throw error;
});
