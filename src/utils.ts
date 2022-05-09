// import { PullRequestEvent } from '@octokit/webhooks-definitions/schema';

// https://docs.github.com/en/rest/reference/releases#get-the-latest-release
export async function getLatestRelease({octokit, owner, repo}): Promise<string> {
  const { tag_name, target_commitish } = (await octokit.rest.repos.getLatestRelease({ owner, repo })).data;
  console.debug('Lastest Release Tag', tag_name);
  console.debug('Target Commitish', target_commitish);
  return tag_name;
}

export async function compareCommitsWithBasehead(token: string): Promise<string> {
  const { owner, repo } = github.context.repo;
  const octokit = github.getOctokit(token);

  const { tag_name, target_commitish } = (await octokit.rest.repos.getLatestRelease({ owner, repo })).data;
  console.debug('Lastest Release Tag', tag_name);
  console.debug('Target Commitish', target_commitish);
  return tag_name;
}

export function removeAllLineEndings(json: string) {
  return json.replaceAll(/\r?\n|\r/g, '');
}
