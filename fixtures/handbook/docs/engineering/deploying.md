---
title: Deploying a site
description: From merged pull request to live site.
---

Every campus site deploys from its main branch. Merging a pull request starts the build, and the site goes live when the checks pass.

## Before you merge

- Run the [accessibility review](../quality/accessibility-review.md) on any page you changed.
- Ask for review from someone who didn’t write the change.
- Open the preview link on a phone.

## Rolling out

Deploys go to staging first. Promote to production from the deploy dashboard once staging looks right.

| Site       | What it’s for                  | Who sees it          |
| ---------- | ------------------------------ | -------------------- |
| Preview    | One change, before it’s merged | Anyone with the link |
| Staging    | Everything merged so far       | The web team         |
| Production | The live site                  | Everyone             |

> [!NOTE]
> Staging resets every Monday at 6 a.m., so don’t leave test content there.

## Check staging

The build runs database updates and imports configuration for you. Ask the site what it thinks of the result before you promote it:

```bash
# Only what needs fixing. An empty list means go.
drush @staging core:requirements --severity=2
```

If something is red, fix it in a new pull request. Don’t change staging by hand.
