import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
if (!existsSync('public/green.webp') || process.argv.includes('--art'))
  await import('./src/art.js')
for (const font of ['inter', 'manrope'])
  copyFileSync(
    'node_modules/@fontsource-variable/' +
      font +
      '/files/' +
      font +
      '-latin-wght-normal.woff2',
    'public/' + font + '.woff2',
  )
await build({
  entryPoints: ['src/app.jsx'],
  bundle: true,
  minify: true,
  jsx: 'automatic',
  outfile: 'public/app.js',
  define: { 'process.env.NODE_ENV': '"production"' },
})
execFileSync(
  process.execPath,
  [
    'node_modules/@tailwindcss/cli/dist/index.mjs',
    '-i',
    'src/style.css',
    '-o',
    'public/style.css',
    '--minify',
  ],
  { stdio: 'inherit' },
)
