import { PullRequest } from '@octokit/webhooks-definitions/schema';
import * as core from '@actions/core';
import { context } from '@actions/github';
import { Filename, isPullRequest } from './globals';
import { resolveLatestReleaseReference, validateReference } from './References/reference-utils';
import {
  getFilesFromBasehead,
  getPRFiles,
  getPullRequest,
  getPullRequestFromSha,
  IFile,
  Octokit
} from './github-api';
import GitReference, { PullRequestReference } from './References/Reference';

// Reference specific inputs
// ------------

const failOnUnknownReferenceType = core.getBooleanInput('fail-on-unknown-reference');

const baseReferenceInput = core.getInput('base-reference');
const defaultBranchInput = core.getInput('default-branch', { required: true });

const fallbackToLatest = core.getBooleanInput('fallback-base-reference');
const fallbackToLatestIfDefault = core.getBooleanInput('fallback-base-reference-if-default');

// ------------

function reduceFiles(files: IFile[]) {
  return files.filter(file => file.status != 'unchanged').map(({ filename }) => filename);
}

// https://docs.github.com/en/webhooks-and-events/webhooks/webhook-events-and-payloads#pull_request
async function getFilesFromPullRequest(
  octokit: Octokit,
  pullRequest: PullRequest
): Promise<Filename[]> {
  if (!pullRequest) throw new TypeError('Missing pull request payload');

  const { title, number, changed_files } = pullRequest;
  core.debug(`PR #${number} changed files [${changed_files}]`);

  const files = await getPRFiles(octokit, number);
  console.info(`Found ${files.length} files in PR #${number} [${title}]`);
  core.debug(JSON.stringify(files, undefined, 2));

  return reduceFiles(files);
}

async function getFilesFromCommits(octokit: Octokit, reference: GitReference): Promise<Filename[]> {
  let baseReference = GitReference.parse(baseReferenceInput);

  if (!fallbackToLatest && !fallbackToLatestIfDefault && !failOnUnknownReferenceType) {
    core.debug(`Parsed base reference ${JSON.stringify(baseReference, undefined, 2)}`);
  }

  if (!fallbackToLatest) {
    baseReference = await validateReference(
      octokit,
      baseReference,
      fallbackToLatestIfDefault || failOnUnknownReferenceType
    );
    core.debug(`Validated [base] reference ${JSON.stringify(baseReference, undefined, 2)}`);
  }

  if (fallbackToLatest || fallbackToLatestIfDefault) {
    baseReference = await resolveLatestReleaseReference(
      octokit,
      baseReference,
      fallbackToLatest,
      defaultBranchInput
    );
  }

  if (baseReference.isEmptyOrUnknown) {
    throw new Error(`Base reference is unknown [${baseReference}]`);
  }

  const baseLog = baseReference.sha || baseReference.value;
  if (!baseLog) {
    console.warn(`Base log is empty, unable to find commits`);
    return [];
  }

  const headLog = reference.sha || reference.value;
  if (!headLog) {
    console.warn(`Head log is empty, unable to find commits`);
    return [];
  }

  const files = await getFilesFromBasehead(octokit, headLog, baseLog);
  console.info(
    `Found ${files.length} files in using base log [${baseLog}] and head log[${headLog}]`
  );
  core.debug(JSON.stringify(files, undefined, 2));

  return reduceFiles(files);
}

export async function getAllFiles(octokit: Octokit, referenceRaw?: string): Promise<Filename[]> {
  if (!referenceRaw?.trim() && isPullRequest) {
    return await getFilesFromPullRequest(octokit, context.payload.pull_request as PullRequest);
  }

  if (!referenceRaw) {
    console.warn('No reference of which to identify changed files');
    return [];
  }
  const reference = await validateReference(octokit, referenceRaw, failOnUnknownReferenceType);

  if (reference.isEmptyOrUnknown && failOnUnknownReferenceType) {
    throw new Error(`Reference is unknown [${reference}]`);
  }
  if (reference.isEmpty) return [];
  core.debug(`Validated reference ${JSON.stringify(reference, undefined, 2)}`);

  if (reference instanceof PullRequestReference) {
    const pullRequest = await getPullRequest(octokit, reference.pullNumber);
    return await getFilesFromPullRequest(octokit, pullRequest as NonNullable<PullRequest>);
  }

  const pullRequest = reference.isValidated
    ? await getPullRequestFromSha(octokit, reference)
    : undefined;

  if (pullRequest) {
    console.info('Associated PR found!');
    return await getFilesFromPullRequest(octokit, pullRequest);
  }

  console.info('No associated PR found!');
  if (!baseReferenceInput) return [];

  console.info('Attempting to identify files using base reference...');
  return await getFilesFromCommits(octokit, reference);
}
