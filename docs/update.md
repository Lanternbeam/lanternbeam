# Get new versions

Your copy is yours. Nothing changes in it until you accept a new version, and everything you changed is kept.

![The public project offers a new version once a week. You accept it into your private copy, which then goes online by itself.](images/guide/copies.png)

## With GitHub (the Cloudflare way)

Once a week your copy looks for a new version. When there is one, GitHub sends you a message: **Lanternbeam 1.1.0 is available**.

1. Open it and read what is new.
2. Press **Merge**. If it says **Open the update** instead, press that, then **Create pull request**, then **Merge**.
3. Cloudflare puts it online in a minute or two.

![Drawing. 1: Merge pull request. 2: Confirm merge.](images/guide/gh-merge.png)

To look right now: open your copy on GitHub, **Actions, Offer updates, Run workflow**.

**The first time:** if you don't see **Offer updates** under Actions, turn on workflows there. If the file `.github/workflows/update.yml` is missing in your copy, add it from [this project](../.github/workflows/update.yml). To skip the extra press in step 2, turn on **Settings, Actions, General, Allow GitHub Actions to create and approve pull requests**.

## On your own computer

```sh
npm run update            # the newest release
npm run update -- --check # only look
docker compose up -d --build   # if you use Docker
```

## What happens to your changes

The updater compares three things: the version you started from, the new version, and your copy. It adds only what is new.

- Your **Settings** are not in the code, so they are not involved.
- The folder **`public/custom`** and your workflows are never touched.
- Changes you made in other files are combined with the new version.
- If you and the new version changed **the same lines**, nothing is changed at all, and you are told which files.

## Choose a version

Every release stays on GitHub, so you can also take an update that isn't the newest, or go back to an older version. In **Settings**, pick one under **Choose a version** and press **Show how**. By hand:

- **On GitHub:** **Actions, Offer updates, Run workflow**, type the number under **Version**, such as 1.5.0, and run it. Then merge what it offers.
- **On your own computer:** `npm run update -- --to 1.5.0`

Going back takes out what Lanternbeam added after that version. Your settings, `public/custom` and your own changes stay. Versions before 1.5.2 don't have the list in Settings. To come back from one, run the workflow with **Version** empty, or run `npm run update`.

**If there is no box for Version:** your copy was made before 1.5.2, and updates never touch your workflows. Open `.github/workflows/update.yml` in your copy, press the pencil, replace everything with [the new file](../.github/workflows/update.yml), and commit. You do this once.

## Undo an update

On GitHub, open the merged pull request and press **Revert**. On your computer, run `git revert HEAD`. Your settings stay.

## When the same lines were changed

Pick one:

1. **Let Claude do it.** Open your copy in [Claude Code](https://claude.ai/code) and ask: "Run `npm run update`. It will name files that clash. Combine my changes in those files with the new version, keep what mine does, run the tests, and show me the result before you save it."
2. **Move your change.** Put it in `public/custom`, undo it in the other file, and run the update again. Then it never happens again for that change.
3. **Let it go.** Undo your change in that file and run the update again.

When a newer version is out, administrators see it next to the version number. In **Settings**, press the **i** for what is new, these steps, and a text you can give to an AI assistant that works on your copy.

The dashboard and Settings show the version the page runs. If it is still the old one after an update, refresh the page.

The file `.lanternbeam-version` holds the version your copy is on. Don't edit it.
