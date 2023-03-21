import * as core from '@actions/core';
import { context } from '@actions/github';
import { OUTPUT_RESULT_NAME, Filename, GlobPattern } from './globals';
import GlobMatches from './Globs/GlobMatches';
import { GlobExpressionOptions, GlobBuilder } from './Globs/GlobsBuilder';

enum ReservedMatcherName {
  expression = 'unnamed-expression',
  unnamed = 'unnamed-glob',
  negatedExpression = 'negated-unnamed-expression',
  negatedUnnamed = 'negated-unnamed-glob'
}
const reservedMatcherNames = Object.values(ReservedMatcherName);

function removeAllLineEndings(json: string) {
  return json.replaceAll(/\r?\n|\r/g, '');
}

type PatternInputs = {
  namedGlobPatternsInput: string;
  includeGlobPatternInputs: string[];
  excludeGlobPatternInputs: string[];
  globExpressionOptionsInput: string;
  includePatternInputs: string[];
  excludePatternInputs: string[];
};

// TODO:Move into index
export function buildGlobsFromInputs({
  globExpressionOptionsInput,
  namedGlobPatternsInput,
  includeGlobPatternInputs,
  excludeGlobPatternInputs,
  includePatternInputs,
  excludePatternInputs
}: PatternInputs): GlobMatches {
  const globExpressionOptions: GlobExpressionOptions = globExpressionOptionsInput
    ? (JSON.parse(
        removeAllLineEndings(globExpressionOptionsInput)
      ) as unknown as GlobExpressionOptions)
    : ({} as GlobExpressionOptions);

  const namedGlobPatternEntries = Object.entries<GlobPattern>(
    namedGlobPatternsInput
      ? (JSON.parse(removeAllLineEndings(namedGlobPatternsInput)) as Record<string, string>)
      : ({} as Record<string, string>)
  ).filter(
    ([, globPattern]) =>
      globPattern.trim() &&
      ![...reservedMatcherNames, OUTPUT_RESULT_NAME].includes(globPattern.toLowerCase())
  );

  const builder = new GlobBuilder({ globExpressionOptions })
    .includeGlobPatternByEntries(namedGlobPatternEntries)
    .includeGlobPatterns(ReservedMatcherName.unnamed, includeGlobPatternInputs.filter(Boolean))
    .excludeGlobPatterns(
      ReservedMatcherName.negatedUnnamed,
      excludeGlobPatternInputs.filter(Boolean)
    )
    .includePatterns(ReservedMatcherName.expression, includePatternInputs.filter(Boolean))
    .excludeExpressions(
      ReservedMatcherName.negatedExpression,
      excludePatternInputs.filter(Boolean)
    );

  return builder.build();
}

export default async function identifyChanges(
  filenames: Filename[],
  matchers: GlobMatches
): Promise<boolean> {
  matchers.identify(filenames);

  for (const matcher of matchers) {
    const [name, { tagged: taggedExp, isInclude, hasMatches, matchedFilenames }] = matcher;
    core.debug(`Glob [${name}]: ${JSON.stringify(matcher)}`);

    if (hasMatches) {
      console.info(
        `Changes identified for [${name}:${taggedExp.type}] with glob [${
          taggedExp.value
        }] for filename(s):\n${matchedFilenames.join('\n')}`
      );
    } else {
      console.info(
        `No changes identified for [${name}:${taggedExp.type}] with glob [${taggedExp.value}]`
      );
    }

    if (!isInclude || reservedMatcherNames.some(x => name.toLowerCase().startsWith(x))) continue;
    core.setOutput(name, hasMatches);
  }

  core.debug(
    `Glob expressions matched ${matchers.matches.map(pattern => pattern.tagged.value).join(', ')}`
  );

  if (!matchers.hasMatches) {
    core.warning(`No changes identified`);
    return false;
  }

  if (matchers.matches.length == 1) {
    const matcher = matchers.firstMatch();
    core.notice(
      `Changes identified using [${matcher.tagged.value}] with matching filename [${matcher.firstMatchedFilename}]`
    );
    return true;
  }

  // https://github.blog/2022-05-09-supercharging-github-actions-with-job-summaries/
  await core.summary
    .addHeading(context.action.toLowerCase() === '__self' ? 'Identified Changes' : context.action)
    .addRaw(`${matchers.totalMatches} out of ${matchers.count} expressions matched.`, true)
    .addDetails(
      `Result details`,
      matchers.matchers
        // TODO: add named pattern
        .map(
          ({ tagged, hasMatches, firstMatchedFilename }) =>
            `${hasMatches ? '✔️' : '❌'} <strong>${tagged.value}</strong> 🟰️ ${
              hasMatches ? firstMatchedFilename : 'no match'
            }`
        )
        .join('<br />')
    )
    .write();

  return true;
}
