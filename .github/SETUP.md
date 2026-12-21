# MAK Raiaan profile

## Publish the profile

1. Extract the ZIP into a local copy of [mak-raiaan/mak-raiaan](https://github.com/mak-raiaan/mak-raiaan). Place `README.md`, `assets/` and `.github/` at the repository root. Merge the folders to keep unrelated files.
2. Commit and push the changes to the default branch with Git or GitHub Desktop. The `.github` folder may be hidden in a file picker.
3. Open the [Actions tab](https://github.com/mak-raiaan/mak-raiaan/actions) and look for **Refresh GitHub stats**. To refresh on demand, choose that workflow and select **Run workflow**.

The included charts display immediately. If you prefer a fixed snapshot, copy only `README.md` and `assets/`.

## Automatic updates

The workflow runs when its code is first pushed to the default branch and at 06:17 UTC daily. It needs GitHub Actions enabled and permission to push the two updated charts to the default branch. It uses the built-in GitHub token. No personal token, package installation or external card server is needed.

Only `assets/github.svg` and `assets/github-small.svg` are regenerated. A failed fetch leaves the last published cards in place. The workflow compares snapshots and skips commits when only the date changes. The date on the card marks the last saved refresh. If branch rules prevent a push, the bundled charts continue to work.

## How the numbers are counted

- **Public repos** includes all public repositories owned by the account. **Stars earned** and **forks** count the totals on original public repositories, excluding copies forked from other accounts.
- **Top languages** counts one primary language for each original public repository where GitHub identifies one. The record shows repository counts, independent of file sizes.
- **Contributions** covers the current month through the date on the card and the previous eleven calendar months. The total adds the individual daily counts. GitHub uses a different rolling period for the headline on the profile.
- **Active days** counts dates with at least one contribution. **Best streak** counts consecutive active days within the plotted period.
- **Commits** come from GitHub commit search for the author on indexed default branches. Pull requests and followers come from the profile API. Data visibility and indexing can cause small differences between services.
- **Profile views** keeps the original Komarev counter. This is the only remotely hosted image.

The starting snapshot was compiled on 20 December 2026 from the [public activity calendar](https://github.com/mak-raiaan), the [public repository list](https://github.com/mak-raiaan?tab=repositories) and the existing profile card for commits and pull requests.

## Scholar snapshot

The Scholar ticket links to [Google Scholar](https://scholar.google.com/citations?user=Gg4yXLoAAAAJ&hl=en). Its December 2026 figures come from the [research portfolio](https://mak-raiaan.github.io/). The ticket is a dated snapshot. To update it, replace the date and counts in both `assets/scholar-ticket.svg` and `assets/scholar-small.svg`, including their accessible labels. Update the corresponding image description in `README.md` too.
