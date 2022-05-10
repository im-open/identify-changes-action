// https://www.npmjs.com/package/@actions/core
import * as core from '@actions/core';
import * as github from '@actions/github';
import Pattern, { PatternOptions } from './Pattern';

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

function removeAllLineEndings(json: string) {
  return json.replaceAll(/\r?\n|\r/g, '');
}

function computePatterns(options: PatternOptions): Array<Pattern> {
  const expressionPattern = expressionInput.trim()
    ? [new Pattern(expressionInput, new RegExp(expressionInput, 'g' + (options.nocase ? 'i' : '')))]
    : [];

  const unTypedPatterns =
    patternsInput
      ?.split('\n')
      .filter(pattern => pattern?.trim())
      .map(pattern => Pattern.for(pattern, options)) ?? [];

  const typedPatternEntries =
    Object.entries<string>(
      typedPatternsInput ? JSON.parse(removeAllLineEndings(typedPatternsInput)) : {}
    )
      .filter(([, pattern]) => pattern.trim() && pattern.toLowerCase() !== 'result')
      .map(([name, pattern]) => Pattern.for(pattern, options, name)) ?? [];

  return expressionPattern.concat(unTypedPatterns).concat(typedPatternEntries);
}

async function processChanges(filenames: Array<string>, patterns: Array<Pattern>) {
  for (const pattern of patterns) {
    pattern.identifyMatch(filenames);
    const { name, value, matchFound, matchedFilename } = pattern;

    if (matchFound) {
      core.info(
        `Changes identified for filename ${matchedFilename} ${
          name ? `on ${name} ` : ''
        }with pattern [${value}]`
      );
    } else {
      core.info(`No changes identified ${name ? `on ${name} ` : ''}against pattern [${value}]`);
    }

    core.debug(`Pattern: ${JSON.stringify(pattern)}`);

    if (!name) continue;
    core.setOutput(name, matchFound);
  }

  const patternMatchCount = patterns.filter(pattern => pattern.matchFound).length;
  const hasChanges = patternMatchCount > 0;

  core.debug(`Patterns Matched ${JSON.stringify(patterns.filter(pattern => pattern.matchFound))}`);

  if (!hasChanges) {
    console.warn(`No changes identified`);
    return false;
  }

  if (patternMatchCount == 1) {
    const pattern = patterns[0];
    core.notice(
      `Changes identified using pattern [${pattern.value}] with matching filename [${pattern.matchedFilename}]`
    );
    return true;
  }

  // https://github.blog/2022-05-09-supercharging-github-actions-with-job-summaries/
  await core.summary
    .addHeading(
      `Identified Changes${
        github.context.action.toLowerCase() === '__self' ? '' : `: ${github.context.action}`
      }`
    )
    .addList(
      patterns.map(
        ({ value, matchFound, matchedFilename }) =>
          `${value}: ${matchFound ? matchedFilename : 'no match'}`
      )
    )
    .write();

  return true;
}

async function run() {
  if (!expressionInput && patternsInput && typedPatternsInput)
    throw new TypeError('A pattern or experssion is required');

  let hasChanges = false;

  try {
    const octokit = github.getOctokit(token);

    const { owner: ownerContext, repo: repoContext } = github.context.repo;
    const owner = ownerInput || ownerContext;
    const repo = repoInput || repoContext;

    const baseReference = baseReferenceInput
      ? baseReferenceInput
      : (await octokit.rest.repos.getLatestRelease({ owner, repo })).data.tag_name;
    const reference = referenceInput || github.context.ref;
    const options = typedPatternsInput
      ? JSON.parse(removeAllLineEndings(optionsInput))
      : ({} as PatternOptions);

    const patterns = computePatterns(options);
    console.info('Processed Inputs', {
      reference,
      baseReference,
      options,
      patterns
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

    console.debug('Filenames changed', filenames);

    hasChanges = await processChanges(filenames, patterns);
  } catch (error) {
    core.setFailed(error.message);
    throw error;
  }

  core.setOutput('result', hasChanges);
}

run();
