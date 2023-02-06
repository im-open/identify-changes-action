import * as core from '@actions/core';
import * as github from '@actions/github';
import Patterns, { PatternOptions, PatternsBuilder } from './Patterns';

export const EXPRESSION_ID = '__expression';
export const UNTYPED_PATTERN_ID = '__untypedPattern';
const excludedIdsAsOutput = [EXPRESSION_ID, UNTYPED_PATTERN_ID];

const DEFAULT_RESULT_PROP_NAME = 'result';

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

export function buildPatternsFromInputs({
  expressionInput,
  typedPatternsInput,
  patternInput,
  excludePatternInput,
  excludeExpressionInput,
  optionsInput
}: PatternInputs): Patterns {
  const options: PatternOptions = optionsInput
    ? (JSON.parse(removeAllLineEndings(optionsInput)) as PatternOptions)
    : ({} as PatternOptions);

  const typedPatternEntries = Object.entries<string>(
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    typedPatternsInput ? JSON.parse(removeAllLineEndings(typedPatternsInput)) : {}
  ).filter(([, pattern]) => pattern.trim() && pattern.toLowerCase() !== DEFAULT_RESULT_PROP_NAME);

  const builder = new PatternsBuilder(options);
  builder.includes(typedPatternEntries);

  const untypedPatterns = patternInput.filter(patternValue => patternValue?.trim()) ?? [];

  if (untypedPatterns.length)
    builder.includeByValue(
      UNTYPED_PATTERN_ID,
      untypedPatterns.length > 1 ? `{${untypedPatterns.join(',')}}` : untypedPatterns[0]
    );

  const excludePatterns = excludePatternInput.filter(patternValue => patternValue?.trim()) ?? [];

  if (excludePatterns.length)
    builder.excludeByValue(
      `negate-${UNTYPED_PATTERN_ID}`,
      excludePatterns.length > 1 ? `{${excludePatterns.join(',')}}` : excludePatterns[0]
    );

  if (expressionInput.trim())
    builder.includeByExpression(
      EXPRESSION_ID,
      expressionInput,
      new RegExp(expressionInput, 'g' + (options.nocase ? 'i' : ''))
    );

  if (excludeExpressionInput.trim()) {
    builder.excludeByExpression(
      `negate${EXPRESSION_ID}`,
      excludeExpressionInput,
      new RegExp(excludeExpressionInput, 'g' + (options.nocase ? 'i' : ''))
    );
  }

  return builder.build();
}

export default async function identifyChanges(
  filenames: Array<string>,
  patterns: Patterns
): Promise<boolean> {
  patterns.identify(filenames);

  for (const pattern of patterns) {
    const [id, { value, type, isInclude, hasMatches, matchedFilenames }] = pattern;

    const resolvedId = id.replace('__', '');

    if (hasMatches) {
      core.info(
        `Changes identified for [${resolvedId}:${type}] with pattern [${value}] for filename(s):\n${matchedFilenames.join(
          '\n'
        )}`
      );
    } else {
      core.info(`No changes identified for [${resolvedId}:${type}] with pattern [${value}]`);
    }

    core.debug(`Pattern executed [${id}]: ${JSON.stringify(pattern)}`);

    if (!isInclude || excludedIdsAsOutput.includes(id)) continue;
    core.setOutput(id, hasMatches);
  }

  core.debug(`Patterns Matched ${patterns.matches.map(pattern => pattern.value).join(', ')}`);

  if (!patterns.hasMatches) {
    core.warning(`No changes identified`);
    return false;
  }

  if (patterns.matches.length == 1) {
    const pattern = patterns.firstMatch();
    core.notice(
      `Changes identified using pattern [${pattern.value}] with matching filename [${pattern.firstMatchedFilename}]`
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
    .addList(
      patterns.matches.map(
        ({ value, hasMatches, firstMatchedFilename }) =>
          `${value}: ${hasMatches ? firstMatchedFilename : 'no match'}`
      )
    )
    .write();

  return true;
}
