import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const OVERVIEW = 'src/obsidian-folder-overview';

export default defineConfig({
	resolve: {
		// The obsidian package only contains types, so there is nothing to load at run time.
		alias: { obsidian: 'obsidian-test-mocks/obsidian' },
	},
	// The plugin uses code of Folder notes, so the tests run only inside that repository, like the build.
	root: fileURLToPath(new URL('../..', import.meta.url)),
	test: {
		coverage: {
			include: [`${OVERVIEW}/src/**/*.ts`],
			reporter: ['text', 'html'],
			reportsDirectory: `${OVERVIEW}/coverage`,
		},
		environment: 'jsdom',
		include: [`${OVERVIEW}/test/unit/**/*.test.ts`],
		setupFiles: ['obsidian-test-mocks/vitest-setup', 'test/unit/clearTimersAtEnd.ts'],
	},
});
