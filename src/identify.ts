import * as core from '@actions/core';
import * as github from '@actions/github';
import { OUTPUT_RESULT_NAME, Filename, GlobPattern } from './globals';
import GlobMatches from './Globs/GlobMatches';
import { GlobExpressionOptions, GlobBuilder } from './Globs/GlobsBuilder';

enum ReservedMatcherName {
  expression = '__non-glob-expression',
  untyped = '__untyped-expression'
}

const excludeNamesAsOutput = Object.values(ReservedMatcherName);

function removeAllLineEndings(json: string) {
  return json.replaceAll(/\r?\n|\r/g, '');
}

type PatternInputs = {
  expressionInput: string;
  patternInput: string[];
  typedPatternsInput: string;
  excludePatternInput: string[];
  excludeExpressionInput: string;
  optionsInput: string;
};

export function buildGlobsFromInputs({
  expressionInput,
  typedPatternsInput,
  patternInput,
  excludePatternInput,
  excludeExpressionInput,
  optionsInput
}: PatternInputs): GlobMatches {
  const globExpressionOptions: GlobExpressionOptions = optionsInput
    ? (JSON.parse(removeAllLineEndings(optionsInput)) as unknown as GlobExpressionOptions)
    : ({} as GlobExpressionOptions);

  const typedPatternEntries = Object.entries<GlobPattern>(
    typedPatternsInput
      ? (JSON.parse(removeAllLineEndings(typedPatternsInput)) as Record<string, string>)
      : ({} as Record<string, string>)
  ).filter(
    ([, globPattern]) => globPattern.trim() && globPattern.toLowerCase() !== OUTPUT_RESULT_NAME
  );

  const builder = new GlobBuilder({ globExpressionOptions });
  builder.includes(typedPatternEntries);

  const untypedPatterns = patternInput.filter(patternValue => patternValue?.trim()) ?? [];

  // TODO: joining like this does not work
  if (untypedPatterns.length)
    builder.includeByGlobPattern(
      ReservedMatcherName.untyped,
      untypedPatterns.length > 1 ? `{${untypedPatterns.join(',')}}` : untypedPatterns[0]
    );

  const excludePatterns = excludePatternInput.filter(patternValue => patternValue?.trim()) ?? [];

  if (excludePatterns.length)
    builder.excludeByGlobPattern(
      `negate-${ReservedMatcherName.untyped}`,
      excludePatterns.length > 1 ? `{${excludePatterns.join(',')}}` : excludePatterns[0]
    );

  if (expressionInput.trim())
    builder.includeByExpression(
      ReservedMatcherName.expression,
      expressionInput,
      new RegExp(expressionInput, 'g' + (globExpressionOptions.nocase ? 'i' : ''))
    );

  if (excludeExpressionInput.trim()) {
    builder.excludeByExpression(
      `negate-${ReservedMatcherName.expression}`,
      excludeExpressionInput,
      new RegExp(excludeExpressionInput, 'g' + (globExpressionOptions.nocase ? 'i' : ''))
    );
  }

  return builder.build();
}

export default async function identifyChanges(
  filenames: Filename[],
  matchers: GlobMatches
): Promise<boolean> {
  matchers.identify(filenames);

  for (const matcher of matchers) {
    const [name, { glob, isInclude, hasMatches, matchedFilenames }] = matcher;
    core.debug(`Glob [${name}]: ${JSON.stringify(matcher)}`);

    const sanitizedName = name.replace('__', '');

    if (hasMatches) {
      core.info(
        `Changes identified for [${sanitizedName}:${glob.type}] with glob [${
          glob.pattern
        }] for filename(s):\n${matchedFilenames.join('\n')}`
      );
    } else {
      core.info(
        `No changes identified for [${sanitizedName}:${glob.type}] with glob [${glob.pattern}]`
      );
    }

    if (!isInclude || excludeNamesAsOutput.includes(name as ReservedMatcherName)) continue;
    core.setOutput(name, hasMatches);
  }

  core.debug(
    `Glob expressions matched ${matchers.matches.map(pattern => pattern.glob.pattern).join(', ')}`
  );

  if (!matchers.hasMatches) {
    core.warning(`No changes identified`);
    return false;
  }

  if (matchers.matches.length == 1) {
    const matcher = matchers.firstMatch();
    core.notice(
      `Changes identified using [${matcher.glob.pattern}] with matching filename [${matcher.firstMatchedFilename}]`
    );
    return true;
  }

  // https://github.blog/2022-05-09-supercharging-github-actions-with-job-summaries/
  await core.summary
    .addHeading(
      github.context.action.toLowerCase() === '__self'
        ? 'Identified Changes'
        : github.context.action
    )
    .addRaw(`${matchers.totalMatches} out of ${matchers.count} expressions matched.`, true)
    .addDetails(
      `Result details`,
      matchers.matchers
        .map(
          ({ glob, hasMatches, firstMatchedFilename }) =>
            `${hasMatches ? '✔️' : '❌'} <strong>${glob.pattern}</strong> 🟰️ ${
              hasMatches ? firstMatchedFilename : 'no match'
            }`
        )
        .join('<br />')
    )
    .write();

  return true;
}
