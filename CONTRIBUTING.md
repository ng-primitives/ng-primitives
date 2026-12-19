# Contributing

We welcome contributions from the community! Whether you're a seasoned developer or just getting started, there are many ways to get involved. Here are a few ideas to get you started:

- **Report a bug**: If you find a bug in the library, please open an issue on GitHub. Be sure to include a detailed description of the bug, steps to reproduce, and any relevant code snippets.
- **Request a feature**: If you have an idea for a new feature or enhancement, please open an issue on GitHub. Be sure to include a detailed description of the feature, use cases, and any relevant code snippets.
- **Submit a pull request**: If you'd like to contribute code to the library, please open a pull request on GitHub. Be sure to include a detailed description of the changes, any relevant issue numbers, and any relevant code snippets.
- **Improve the documentation**: Documentation is a critical part of any library. If you'd like to help improve the library's documentation, please open a pull request on GitHub.
- **Spread the word**: If you enjoy using the library, please consider sharing it with others. The more people who use the library, the more feedback we'll receive, and the better the library will become.

## Requesting a new feature

While we draw inspiration from libraries like Radix UI, Headless UI, and React Aria, we are not looking to port their features as-is.
We want to develop a feature in whatever way is best for Angular.

If you wish to develop a feature, please raise an issue or discussion first to discuss the feature and how it fits into the library.
We don't want you to spend time developing a feature that we may not be able to accept.

## Submitting a pull request

Before submitting a pull request, please make sure the following steps are completed:

1. Fork the repository, branch from `next`, and open the pull request against `next`.
2. Make your changes and ensure the tests pass.
3. Update the documentation if necessary.
4. Submit a pull request with a detailed description of the changes.

## Commit message guidelines

We follow the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) specification for commit messages. This allows us to automatically generate a changelog and version the library.

Here are a few examples of valid commit messages:

- `feat(accordion): add new accordion component`
- `fix(select): resolve issue with select panel z-index`
- `docs(accordion): adding documentation for accordion data attributes`

## Setting up the development environment

To set up the development environment, follow these steps:

1. Clone the repository: `git clone https://github.com/ng-primitives/ng-primitives.git`
2. Install the dependencies: `pnpm install`
3. Start the documentation server: `pnpm start`

## Adding a new feature

Angular Primitives is built with Nx, which comes with support for generators. We have created several generators to help you quickly scaffold new features.

The following generators are available:

- `nx g @ng-primitives/tools:primitive <name>`: Generates a new secondary entry point for the library.
- `nx g @ng-primitives/tools:directive <name> --primitive <primitive>`: Generates a new directive in the library.
- `nx g @ng-primitives/tools:documentation <name> --description <description> --primitive <primitive>`: Generates a new documentation page for a primitive.
- `nx g @ng-primitives/tools:example <name> --primitive <primitive>`: Generates a new example for a primitive.
- `nx g @ng-primitives/tools:reusable-component button`: Generates a new reusable component.

It is recommended to use the [Nx Console](https://nx.dev/getting-started/editor-setup) to run these generators, as it provides a user-friendly interface right in your IDE.

## Running the linting

To run the linting, use the following command:

```bash
pnpm lint
```

## Running the tests

To run the tests, use the following command:

```bash
pnpm test
```

## Building the library

To build the library and documentation, use the following command:

```bash
pnpm build
```

## Running the documentation

To run the documentation locally, use the following command:

```bash
pnpm start
```

## Creating reusable components

We provide example reusable components for consumers to easily build their own components using our primitives.

We can generate the boilerplate by running:

```bash
nx g @ng-primitives/tools:reusable-component button
```

That will create all the files you need. They will be under `apps/components/src/app/button`.

A preview site is available to build and test these components, which can be run using the following command:

```bash
nx serve components
```

This can be added as an example in the documentation site, like so:

```html
<docs-snippet name="button"></docs-snippet>
```

## Releasing

Releases run from the **Release** workflow in GitHub Actions - never locally. npm's trusted
publisher is bound to that one workflow file, so a publish from anywhere else has no OIDC
credentials and produces a package without provenance.

Two different refs are involved, and it is worth keeping them apart:

- **Where the workflow is dispatched from** - always `next`. `workflow_dispatch` loads the
  workflow file from the ref it runs against, so dispatching against a hotfix branch would run
  whatever `release.yml` that branch's release tag was cut from: an older file, without the
  current guards. Every path, releases and recoveries alike, refuses to run when dispatched
  from anywhere else.
- **What gets released** - the `ref` input. `next` for an ordinary release, a `hotfix/v<version>`
  branch for a hotfix, a `release/<line>.x` branch for a backport, and for a `publish_only`
  recovery a `v<version>` tag as well, since a failed release can leave no branch pointing at
  the commit.

An ordinary release ships everything merged into `next`: run the workflow from `next`, leave
`ref` as `next`, and pick `patch`, `minor` or `major`.

### Hotfixes

To ship some of what is on `next` without the rest - an urgent fix while other work is still
settling - prepare a branch first:

```bash
pnpm release:hotfix
```

It lists what is unreleased, cherry-picks the commits you tick onto the last release tag, runs
lint, build and test against that tree, shows you the changelog it would generate, then pushes
`hotfix/v<version>` and dispatches the Release workflow from `next`, passing that branch as the
`ref` input - never from the hotfix branch itself, which the preflight refuses. Pass `--commits 934,#927` to
name them by pull request or sha instead of picking, `--dry-run` to stop before anything is
pushed, and `--resume` to carry on after resolving a cherry-pick conflict. A scripted run needs
`--yes` alongside `--commits`, since there is no terminal to confirm on.

A hotfix reaches `main` without passing through `next`, so the workflow merges `main` back into
`next` afterwards and deletes the branch. If that merge conflicts it opens a pull request
instead - **merge it before the next release**, which is blocked until `main` is an ancestor of
`next` again.

### Backports

A hotfix ships the newest line. To patch an older one - a consumer pinned to `0.130.x` who
cannot take `0.131.0` - give it its own dist-tag so `latest` stays on the newest version:

```bash
git switch -c release/0.130.x v0.130.2
git cherry-pick <sha>
git push -u origin release/0.130.x
```

Then run the workflow from `next` with `ref` `release/0.130.x`, `version` `patch`, and
`dist_tag` `release-0-130`. Consumers install it as `npm i ng-primitives@release-0-130`, and the
branch stays for the next backport on that line.

Any `dist_tag` but `latest` marks the run a backport: an older base is allowed, `main` is left
alone, and there is no back-merge, so the older line's bump and changelog stay off `next`.
Backports are patch-only - a minor would land on a version the newer line already shipped.

Two npm constraints shape the tag. It cannot parse as a semver range, so `v0.130` and `0.130.3`
are refused; start it with a letter. And the trusted publisher's credential is good only for
`npm publish`, so whatever a backport publishes under is what it keeps.

The tag is passed as `nx release publish --tag`, never read from the branch, because a branch
cut from an old tag carries that tag's `project.json`. Everything else the workflow runs has to
survive an old tree the same way, so backports are capped at `v0.130.2` - the oldest release the
steps have been checked against. To go further back, walk the release job against that tree
first and move the floor in `release.yml`.

If a release fails after it has tagged - the job summary tells you which side of that line it
fell on - do **not** rerun the workflow normally, or it will version again and bump past the
version missing from npm. Rerun it from the same ref with **`publish_only`** ticked, and the same
`dist_tag`: that publishes the version the ref already carries and versions nothing. A `latest`
recovery also catches `main` up to it; a backport recovery leaves `main` alone, as its release
did.

## Coding standards

### Naming conventions

We name our primitives using the following conventions:

- Selectors should have the `ngp` prefix.
- Class names should have the `Ngp` prefix and be in PascalCase. We do not add suffixes to the class names like `NgpButtonDirective`. Instead, we use `NgpButton`.
- File names should be in kebab-case, but for directives we omit `.directive` from the file name. For example, `button.directive.ts` should be named `button.ts`.

### Inputs and outputs

We use the following conventions for inputs and outputs:

- All inputs should be signal inputs.
- All outputs should use the `output` function.
- We do not use `model`. Instead, we prefer a dedicated input and output for each property. The reason for this is that outputs should only emit on user interaction, not necessarily on every change. This gives us more control over the events we emit.

## Troubleshooting

The documentation site is built using Analog, which may exhibit instability based on reports on Windows systems. For a smoother experience, we recommend running the site using Ubuntu inside WSL2 (Windows Subsystem for Linux). This should provide a more stable environment for running the documentation site.

For more details, please refer to the following issues and pull requests:

- https://github.com/analogjs/analog/issues/688
- https://github.com/analogjs/analog/pull/915

Thank you for your understanding and contributions!
