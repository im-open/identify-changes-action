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

const patternInput = core.getMultilineInput('pattern');
const typedPatternsInput = core.getInput('patterns');
const expressionInput = core.getInput('expression');

const excludePatternInput = core.getMultilineInput('exclude-pattern');
const excludeExpressionInput = core.getInput('exclude-expression');

const optionsInput = core.getInput('options');

// ------------

async function run() {
  if (!expressionInput && !patternInput.length && !typedPatternsInput.length)
    throw new TypeError('A pattern or expression is required');

  core.setOutput(OUTPUT_RESULT_NAME, false);

  const octokit = getOctokit(token);

  const patterns = buildGlobsFromInputs({
    optionsInput,
    patternInput,
    excludePatternInput,
    typedPatternsInput,
    expressionInput,
    excludeExpressionInput
  });

  // console.info('Processed Inputs', {
  //   reference,
  //   baseReference,
  //   includes: patterns.includes,
  //   excludes: patterns.excludes
  // });

  const reference = referenceInput || (fallBackToWorkflowContext ? context.ref : undefined);
  const filenames = await getAllFiles(octokit, reference);

  if (!filenames.length) {
    core.info('No files changed!');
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
