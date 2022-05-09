[![.github/workflows/increment-version-on-merge.yml](https://github.com/im-enrollment/identify-changes-action/actions/workflows/increment-version-on-merge.yml/badge.svg)](https://github.com/im-enrollment/identify-changes-action/actions/workflows/increment-version-on-merge.yml)

# Identify Changes Action

Determines if there are changes based on patterns or expressions against file blobs within the repo.

Utilizes [minmatch](https://www.npmjs.com/package/minimatch) for glob comparisions.

## Index

- [Inputs](#inputs)
- [Outputs](#outputs)
- [Usage Examples](#usage-examples)
- [Contributing](#contributing)
  - [Recompiling](#recompiling)
  - [Incrementing the Version](#incrementing-the-version)
- [Code of Conduct](#code-of-conduct)
- [License](#license)

## Inputs

| Parameter        | Is Required | Default                                                                                                | Description                                                                                              |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `github-token`   | false       |                                                                                                        | Token required to compare and identify changes against GitHub repo.                                      |
| `reference`      | false       | Current context                                                                                        | Reference to evaluate for changes.                                                                       |
| `base-reference` | false       | Latest release                                                                                         | Base reference to compare against.                                                                       |
| `owner`          | false       | Current context                                                                                        | Owner of the repo to compare against.                                                                    |
| `repo`           | false       | Current context                                                                                        | Repository to compare against.                                                                           |
| `expression`     | false       |                                                                                                        | If there are any changes with this regular expression in any path                                        |
| `patterns`       | false       |                                                                                                        | Identify changes with these defined blob matching patterns                                               |
| `typed-patterns` | false       |                                                                                                        | Identify changes with these defined blob matching patterns outputing individual results                  |
| `options`        | false       | see [action definition](https://github.com/im-enrollment/identify-changes-action/blob/main/action.yml) | Options when comparing using blob patterns; see [minmatch](https://github.com/isaacs/minimatch#options). |

> Additional inputs can be found on the [action definition](https://github.com/im-enrollment/identify-changes-action/blob/main/action.yml)

## Outputs

| Output      | Description                                                     |
| ----------- | --------------------------------------------------------------- | --------------------------------------- |
| `result`    | `true` or `false` if any changes were identified                |
| patterns... | For each typed-pattern, an output will be produced with a `true | false` value if changes were identified |

> Additional outputs can be found on the [action definition](https://github.com/im-enrollment/identify-changes-action/blob/main/action.yml)

## Usage Examples

```yml
jobs:
  jobname:
    runs-on: ubuntu-latest
    steps:
      - name: Identify Changes
        uses: im-enrollment/identify-changes-actionn@latest
        with:
          token: ${{ secrets.GITHUB_TOKEN }}
          patterns: |
            src/ProjectName
            !src/ProjectName/**/*.tests.js

        # Step Output Vars
        outputs.result = 'true' // Are there any changes in any of the patterns provided

      - name: Identify Changes
        uses: im-enrollment/identify-changes-actionn@latest
        with:
          token: ${{ secrets.GITHUB_TOKEN }}
          reference: ${{ github.ref_name }}
          expression: *\d+\.tests.js$

        # Step Output Vars
        outputs.result = 'true' // Are there any changes in any of the patterns provided

      - name: Identify Multiple Changes
        uses: im-enrollment/identify-changes-actionn@latest
        id: identify-changes
        with:
          token: ${{ secrets.GITHUB_TOKEN }}
          reference: ${{ github.ref_name }}
          typed-patterns: |
            {
              "projectA": "src/ProjectA/**",
              "projectB:" "src/ProjectB/**",
              "frontEndTests": "src/ProjectA/FrontEnd/*.tests.js",
              "systemTests": "tests/**"
            }

        # Step Output Vars
        outputs.result = 'true' // Are there any changes in any of the patterns provided
        outputs.projectA = 'false'
        outputs.projectB = 'true'
        outputs.frontEndTests = 'false'
        outpus.systemTests = 'false'
```

> See workflow automated test for more examples

## Contributing

When creating new PRs please ensure:

1. The action has been recompiled. See the [Recompiling](#recompiling) section below for more details.
2. For major or minor changes, at least one of the commit messages contains the appropriate `+semver:` keywords listed under [Incrementing the Version](#incrementing-the-version).
3. The `README.md` example has been updated with the new version. See [Incrementing the Version](#incrementing-the-version).
4. The action code does not contain sensitive information.

### Recompiling

If changes are made to the action's code in this repository, or its dependencies, you will need to re-compile the action.

```sh
# Installs dependencies and bundles the code
npm start

# Bundle the code (if dependencies are already installed)
npm run build
```

These commands utilize [esbuild](https://esbuild.github.io/getting-started/#bundling-for-node) to bundle the action and
its dependencies into a single file located in the `dist` folder.

### Incrementing the Version

This action uses [git-version-lite] to examine commit messages to determine whether to perform a major, minor or patch increment on merge. The following table provides the fragment that should be included in a commit message to active different increment strategies.
| Increment Type | Commit Message Fragment |
| -------------- | ------------------------------------------- |
| major | +semver:breaking |
| major | +semver:major |
| minor | +semver:feature |
| minor | +semver:minor |
| patch | _default increment type, no comment needed_ |

## Code of Conduct

This project has adopted the [im-open's Code of Conduct](https://github.com/im-open/.github/blob/main/CODE_OF_CONDUCT.md).

## License

Copyright &copy; 2022, Extend Health, LLC. Code released under the [MIT license](LICENSE).

[git-version-lite]: https://github.com/im-open/git-version-lite
