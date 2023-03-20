import * as core from '@actions/core';
import { context } from '@actions/github';
import { RequestError } from '@octokit/types';
import { GitHub } from '@actions/github/lib/utils';
import { PullRequest } from '@octokit/webhooks-definitions/schema';
import { REFS_TAGS } from './globals';
import GitReference from './References/Reference';

export type Octokit = InstanceType<typeof GitHub>;

type Filename = string;
export interface IFile {
  filename: Filename;
  sha: string;
  status: 'added' | 'removed' | 'modified' | 'renamed' | 'copied' | 'changed' | 'unchanged';
}

// https://docs.github.com/en/rest/issues/labels#create-a-label
export async function createLabels(octokit: Octokit, labels: string[]) {
  if (!labels || !labels.length) throw new TypeError('Labels is empty');
  try {
    for (const label of labels.map(x => x?.trim()).filter(Boolean)) {
      await octokit.rest.issues.createLabel({
        ...context.repo,
        name: label
      });
    }
  } catch (e) {
    throw new Error(`Creating labels [${labels.join(', ')}] failed with the following error: ${e}`);
  }
}

// https://docs.github.com/en/rest/issues/labels#add-labels-to-an-issue
export async function addLabelsToIssue(octokit: Octokit, issueNumber: number, labels: string[]) {
  if (!issueNumber) throw new TypeError('Issue number is empty');
  if (!labels || !labels.length) throw new TypeError('Labels is empty');
  try {
    await octokit.rest.issues.addLabels({
      ...context.repo,
      issue_number: issueNumber,
      labels: labels.map(x => x?.trim()).filter(Boolean)
    });
  } catch (e) {
    if ((e as RequestError).status === 404) {
      core.debug(`Labels [${labels.join(', ')}] not found to add to PR`);
      return null;
    }
    throw new Error(
      `Adding labels [${labels.join(', ')}] to PR failed with the following error: ${e}`
    );
  }
}

export async function getTagReference(octokit: Octokit, tag: string): Promise<GitReference | null> {
  const result = await getRef(octokit, `tags/${tag}`);
  return result ? GitReference.Tag(result.ref).validate(result.object.sha) : null;
}

export async function getBranchReference(
  octokit: Octokit,
  branch: string
): Promise<GitReference | null> {
  const result = await getRef(octokit, `heads/${branch}`);
  return result ? GitReference.Branch(result.ref).validate(result.object.sha) : null;
}

// https://octokit.github.io/rest.js/#git-get-ref
// https://docs.github.com/en/rest/reference/git#get-a-reference
export async function getRef(octokit: Octokit, ref: string) {
  if (!ref) throw new TypeError('Reference is empty');
  try {
    const { data: foundRef } = await octokit.rest.git.getRef({
      ...context.repo,
      ref
    });

    return foundRef;
  } catch (e) {
    if ((e as RequestError).status === 404) {
      core.debug(`Reference not found [${ref}]`);
      return null;
    }
    throw new Error(`Retrieving reference [${ref}] failed with the following error: ${e}`);
  }
}

// https://docs.github.com/en/rest/releases/releases#get-the-latest-release
export async function getLatestReleaseReference(octokit: Octokit): Promise<GitReference | null> {
  const repoFullName = `${context.repo.owner}/${context.repo.repo}`;

  try {
    const { data: release } = await octokit.rest.repos.getLatestRelease(context.repo);
    return GitReference.Tag(`${REFS_TAGS}${release.tag_name}`);
  } catch (e) {
    if ((e as RequestError).status === 404) {
      core.debug(`No latest release found from [${repoFullName}]`);
      return null;
    }
    throw new Error(
      `Retrieving latest release from [${repoFullName}] failed with the following error: ${e}`
    );
  }
}

// https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request
export async function getPullRequest(
  octokit: Octokit,
  pullNumber: number
): Promise<PullRequest | null> {
  if (!pullNumber) throw new TypeError('Missing pull number');
  try {
    const { data: foundPR } = await octokit.rest.pulls.get({
      ...context.repo,
      pull_number: pullNumber
    });

    return foundPR as PullRequest;
  } catch (e) {
    if ((e as RequestError).status === 404) {
      core.debug(`PR not found [${pullNumber}]`);
      return null;
    }
    throw new Error(
      `Retrieving PR by number [${pullNumber}] failed with the following error: ${e}`
    );
  }
}

// https://docs.github.com/en/rest/commits/commits#list-pull-requests-associated-with-a-commit
export async function getPullRequestFromSha(
  octokit: Octokit,
  reference: GitReference
): Promise<PullRequest | null> {
  if (!reference?.sha) throw new TypeError('sha is empty');
  try {
    const { data } = await octokit.rest.repos.listPullRequestsAssociatedWithCommit({
      ...context.repo,
      commit_sha: reference.sha
    });

    core.debug(
      `Pull requests found by sha [${reference.sha}]: ${JSON.stringify(data, undefined, 2)}`
    );

    if (data.length === 1) {
      return data[0] as PullRequest;
    }

    const pullRequestsOpen = data.filter(x => x.state.toLowerCase() === 'open');
    if (pullRequestsOpen?.length > 1) {
      core.warning(`Multiple PRs found by sha [${reference.sha}]. Unable to identify commits`);
      return null;
    }

    return pullRequestsOpen[0] as PullRequest;
  } catch (e) {
    if ((e as RequestError).status === 404) {
      core.debug(`Pull Requests not found using sha [${reference.sha}]`);
      return null;
    }
    throw new Error(
      `Retrieving pull requests using sha [${reference.sha}] failed with the following error: ${e}`
    );
  }
}

// https://octokit.github.io/rest.js/#git-get-commit
export async function hasCommit(octokit: Octokit, sha: string): Promise<boolean> {
  if (!sha) throw new TypeError('Missing sha');
  try {
    const { data: found } = await octokit.rest.git.getCommit({
      ...context.repo,
      commit_sha: sha
    });
    return !!found;
  } catch (e) {
    if ((e as RequestError).status === 404) {
      core.debug(`Commit not found with sha [${sha}]`);
      return false;
    }
    throw new Error(`Retrieving sha [${sha}] failed with the following error: ${e}`);
  }
}

// https://docs.github.com/en/rest/pulls/pulls#ist-pull-requests-files
export async function getPRFiles(octokit: Octokit, pullNumber: number): Promise<IFile[]> {
  if (!pullNumber) throw new TypeError('Missing pull number');

  const files: IFile[] = [];

  try {
    // https://github.com/octokit/octokit.js#pagination
    const iterator = octokit.paginate.iterator(octokit.rest.pulls.listFiles, {
      ...context.repo,
      pull_number: pullNumber
    });

    for await (const { data } of iterator) {
      for (const { filename, status, sha } of data) {
        files.push({ filename, status, sha });
      }
    }

    return files;
  } catch (e) {
    if ((e as RequestError).status === 404) {
      core.debug(`PR not found [${pullNumber}]`);
      return [];
    }
    throw new Error(
      `Retrieving files from PR [${pullNumber}] failed with the following error: ${e}`
    );
  }
}

// https://docs.github.com/en/rest/commits/commits#compare-two-commits
export async function getFilesFromBasehead(
  octokit: Octokit,
  headLog: string,
  baseLog: string
): Promise<IFile[]> {
  if (!headLog) throw new TypeError('Missing head log');
  if (!baseLog) throw new TypeError('Missing base log');

  const basehead = `${baseLog}...${headLog}`;
  const files: IFile[] = [];

  try {
    // https://github.com/octokit/octokit.js#pagination
    const iterator = octokit.paginate.iterator(octokit.rest.repos.compareCommitsWithBasehead, {
      ...context.repo,
      basehead
    });

    for await (const { data } of iterator) {
      for (const { filename, status, sha } of data.files ?? []) {
        files.push({ filename, status, sha });
      }
    }

    return files;
  } catch (e) {
    if ((e as RequestError).status === 404) {
      console.warn(`No commits found with basehead [${basehead}]`);
      return [];
    }
    throw new Error(`Retrieving commits [${basehead}] failed with the following error: ${e}`);
  }
}
