// # TODO: add ability to filter by a req expression
// # TODO: add ability to suppress notices
// # TODO: add ability to enable notices when matches are not found

//   const reference = '${{ inputs.reference || inputs.default-branch }}';
//         const pattern = '${{ inputs.path }}'.trim().toLowerCase();

//         const { tag_name, target_commitish } = (await github.rest.repos.getLatestRelease({
//           owner: context.repo.owner,
//           repo: context.repo.repo
//         })).data;
//         console.info('Lastest Release Tag', tag_name);
//         console.info('Target Commit', target_commitish);

//         const { files } = (await github.rest.repos.compareCommitsWithBasehead({
//           owner: context.repo.owner,
//           repo: context.repo.repo,
//           basehead: `${tag_name}...${reference}`
//         })).data;

//         let hasChanges = false;

//         for (const { filename } of files) {
//           console.info(filename);
//           if (filename.toLowerCase().startsWith(pattern)) {
//             core.info(`File [${filename}] identified - breaking`)
//             hasChanges = true;
//             break;
//           }
//         }

//         if (hasChanges) {
//           core.notice(`Changes identified with pattern {${pattern}}`);
//           return true;
//         }

//         console.warn(`No changes identified with pattern {${pattern}}`);
//         return false;
// }

export default function processCaller(callerName, scopeGroupTypes, config = {}) {
  if (!callerName) throw new TypeError('callerName cannot be undefined');
  if (!scopeGroupTypes) throw new TypeError('scopeGroupTypes cannot be undefined');

  const { scopeInputDelimiter = '.', scopeOutputDelimiter = '.' } = config;

  const parsedScopes = callerName
    .split(scopeInputDelimiter)
    .filter(scope => scope)
    .map(scope => scope.trim().toLowerCase());

  const [envScope, ...remainingScopes] = parsedScopes;

  if (envScope?.length < 2 ?? true)
    throw new TypeError(
      'callerName [${envScope}] must have atleast expected environments with atleast 2 characters'
    );

  const allScopes = Object.values(scopeGroupTypes).flatMap(({ scopes }) => scopes);
  const defaultScopes = Object.values(scopeGroupTypes).map(
    ({ default: defaultScope }) => defaultScope
  );
  const invalidScopes = remainingScopes.filter(scope => allScopes.indexOf(scope) === -1);

  if (invalidScopes.length)
    throw new TypeError(`Scopes [${invalidScopes.join(',')}] are not defined in scope group types`);

  const canonicalScopeEntries = [['env', envScope]].concat(
    Object.entries(scopeGroupTypes).map(([key, value]) => [
      key,
      resolveCanonicalScope(remainingScopes, { name: key, ...value })
    ])
  );

  const canonicalScopes = canonicalScopeEntries.map(([, scope]) => scope);

  const scopesWithEmptyDefaults = canonicalScopes.map(scope =>
    defaultScopes.indexOf(scope) === -1 ? scope : null
  );
  const scopesWithNoDefaults = scopesWithEmptyDefaults.filter(scope => scope);

  return {
    name: scopesWithNoDefaults.join(scopeOutputDelimiter),
    identifier: scopesWithEmptyDefaults
      .slice(0, 2)
      .filter(scope => scope)
      .join(scopeOutputDelimiter),
    canonicalName: canonicalScopes.join(scopeOutputDelimiter),
    canonicalIdentifier: canonicalScopes.slice(0, 2).join(scopeOutputDelimiter),
    scopes: scopesWithNoDefaults,
    canonicalScopes,
    canonicalScopesByKey: Object.fromEntries(canonicalScopeEntries)
  };
}
