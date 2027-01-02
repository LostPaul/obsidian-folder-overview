# Folder overview for [Obsidian](https://obsidian.md/)

This plugin provides a dynamic overview of your vault or folders in the format of a code block.

Support the development of the plugin

<a href='https://ko-fi.com/D1D1GHGSI' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi2.png?v=3' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a>

## Documentation
The documentation of the plugin can be found here: https://lostpaul.github.io/obsidian-folder-notes/Folder%20overview/

## Folder notes plugin relation
**It can't be used when the folder notes plugin is also enabled. If you already have the folder notes plugin installed you don't need to also install the folder overview plugin.**

This plugin offers the same functionality as the folder overview feature in the Folder Notes plugin. However, it is not intended to replace that feature. Instead, it serves as a standalone alternative for users who only need the folder overview functionality without the additional features of the Folder Notes plugin.

## Showcase
![nJniGLbrXrM49IeChreq](https://github.com/user-attachments/assets/f86b9f92-8a72-41b6-8936-266527b94971)

## Discord server
[For regular updates on Folder overview and my other plugins, join the Discord server to get notified and participate in discussions.](https://discord.gg/4UQEDfQmuH)

## Development

This plugin uses code of [Folder notes](https://github.com/LostPaul/obsidian-folder-notes), so it is built and tested
inside that repository, which has it as a submodule in `src/obsidian-folder-overview`. It has no dependencies of its own.

1. Clone Folder notes with `--recurse-submodules` and run `npm ci` there.
2. To build, run `npm run fn-build` (Folder notes) or `npm run fv-build` (this plugin) there.
3. To run the unit tests, run `npm test` in `src/obsidian-folder-overview`. `npm run test:coverage` also shows which
   lines they run.

The tests are in `test/unit` and run the plugin on an in-memory vault (`obsidian-test-mocks`).
