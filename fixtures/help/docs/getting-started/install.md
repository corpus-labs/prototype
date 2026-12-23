---
title: Install a theme
description: Get a theme from Acme, Inc running on Drupal or WordPress.
---

Download the theme from **Account**, then **Downloads**. It comes as a zip file.

## Drupal

Unzip the theme into `themes/custom`, then turn it on under **Appearance**. Themes from Acme, Inc need Drupal 10.3 or newer, and they work on Drupal 11.

If you use Drush, these two lines turn it on for you:

```bash
drush theme:enable acme_theme
drush config:set system.theme default acme_theme
```

## WordPress

Upload the zip under **Appearance**, then **Themes**, then **Add new**. Activate it once the upload finishes.

> [!WARNING]
> Upload the zip as it is. If your browser unzipped it for you, download it again with that setting off.
