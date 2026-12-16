import { defineConfig } from 'vite'

// We only use named, static icons. Optimizing the full dynamic entry in
// development creates thousands of chunks, exhausting smaller file limits.
export default defineConfig(({ command }) => ({
  resolve: {
    alias:
      command === 'serve'
        ? [
            {
              find: /^@tabler\/icons-react$/,
              replacement: '@tabler/icons-react/dist/esm/icons/index.mjs',
            },
          ]
        : [],
  },
}))
