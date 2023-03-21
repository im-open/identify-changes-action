[![🛠️ Increment Version on Merge](https://github.com/im-open/identify-changes-action/actions/workflows/increment-version-on-merge.yml/badge.svg)](https://github.com/im-open/identify-changes-action/actions/workflows/increment-version-on-merge.yml)

# Identify Changes Action

Determines changes based on glob or regular expressions against changes files.

Utilizes [minmatch](https://www.npmjs.com/package/minimatch) for glob comparisons.

> See https://globster.xyz/ and https://datacadamia.com/lang/regexp/glob for help in pattern syntax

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

| Parameter          | Is Required | Default                                                                                          | Description                                                                                              |
| ------------------ | ----------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `github-token`     | true        |                                                                                                  | Token required to compare and identify changes against GitHub repo.                                      |
| `reference`        | false       | Current context                                                                                  | Reference to evaluate for changes.                                                                       |
| `base-reference`   | false       | Latest release                                                                                   | Base reference to compare against.                                                                       |
| `patterns`         | false       |                                                                                                  | Identify changes with defined glob expressions. Can supply multiple on separate lines.                   |
| `named-patterns`   | false       |                                                                                                  | Identify changes with named glob expressions, outputting named results.                                  |
| `exclude-patterns` | false       |                                                                                                  | Excludes identified changes. Can supply multiple on separate lines.                                      |
| `options`          | false       | see [action definition](https://github.com/im-open/identify-changes-action/glob/main/action.yml) | Options when comparing using glob patterns; see [minmatch](https://github.com/isaacs/minimatch#options). |

> Additional inputs can be found on the [action definition](https://github.com/im-open/identify-changes-action/blob/main/action.yml)

## Outputs

| Output            | Description                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| `result`          | `true` or `false` if any changes were identified                                                     |
| named-patterns... | For each named pattern, an output will be produced with a `true / false` value if changes identified |

## Usage Examples

```yml
jobs:
  jobname:
    runs-on: ubuntu-latest
    steps:
      - name: Identify Changes
        uses: im-open/identify-changes-actionn@latest
        with:
          # Notice you don't have to supply a reference
          github-token: ${{ secrets.GITHUB_TOKEN }}
          patterns: |
            src/ProjectName/**{.js,.ts}
            src/ProjectName2/**
          exclude-patterns: |
            src/ProjectName/**/*.jsx

        # Step Output Vars
        outputs.result = 'true'

      # ----------------------------------

      - name: Identify Multiple Changes
        uses: im-open/identify-changes-actionn@latest
        id: identify-changes
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          reference: ${{ github.ref_name }}
          named-patterns: |
            {
              "projectAOrC": "src/ProjectA/**, src/ProjectC/**",
              "projectB:" "src/ProjectB/**",
              "frontEndTests": "src/ProjectA/FrontEnd/*.tests.js",
              "systemTests": "tests/**"
            }

        # Step Output Vars
        outputs.result = 'true' // Are there any changes in any of the patterns provided
        outputs.projectAOrC = 'false'
        outputs.projectB = 'true'
        outputs.frontEndTests = 'false'
        outputs.systemTests = 'false'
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
