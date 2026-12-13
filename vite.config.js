import { defineConfig } from 'vite';

export default defineConfig({
	base: './',
	build: {
		target: 'es2022',
		chunkSizeWarningLimit: 4000,
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (id.includes('node_modules/three')) return 'three';
					if (id.includes('rapier3d')) return 'rapier';
				},
			},
		},
	},
	server: { host: true },
});
