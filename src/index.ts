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
      .filter(([, pattern]) => pattern.trim())
      .map(([name, pattern]) => Pattern.for(pattern, options, name)) ?? [];

  return expressionPattern.concat(unTypedPatterns).concat(typedPatternEntries);
}

function setOutputIfNameExists(name: string | undefined | null, hasChanges: boolean) {
  if (!name) return;
  core.setOutput(name, hasChanges);
}

async function run() {
  if (!expressionInput && patternsInput && typedPatternsInput)
    throw new TypeError('A pattern or experssion is required');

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

    for (const pattern of patterns) {
      pattern.identifyMatch(filenames);
      const { name, value, matchFound, matchedFilename } = pattern;

      if (matchFound) {
        core.info(
          `Changes identified for filename ${matchedFilename} ${
            name && `on ${name}`
          } with pattern {${value}}`
        );
      } else {
        core.info(`Changes not identified ${name && `on ${name}`} against pattern [${value}]`);
      }

      if (core.isDebug()) core.debug(JSON.stringify(pattern));

      setOutputIfNameExists(name, matchFound);
    }

    const patternMatchCount = patterns.filter(pattern => pattern.matchFound).length;
    const hasChanges = patternMatchCount > 0;

    if (!hasChanges) {
      console.warn(`No changes identified`);
      return hasChanges;
    }

    if (patternMatchCount < 2) {
      const pattern = patterns[0];
      core.notice(
        `Changes identified in filename [${pattern.matchedFilename}] using pattern [${pattern.value}]`
      );
      return hasChanges;
    }

    // https://github.com/actions/toolkit/tree/main/packages/core
    await core.summary
      .addHeading(`Identified Changes - ${github.context.action}`)
      .addList(
        patterns.map(
          ({ value, matchFound, matchedFilename }) =>
            `${value}: ${matchFound ? matchedFilename : 'no match'}`
        )
      )
      .write();

    return hasChanges;
  } catch (error) {
    core.setFailed(error.message);
    throw error;
  }
}

run();
