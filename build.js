import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
if (!existsSync('public/green.webp') || process.argv.includes('--art'))
  await import('./src/art.js')
// Latin plus the Vietnamese subset (Đ, ơ, ư and the tone marks); without it
// the browser borrows those letters from another font mid-word.
for (const font of ['inter', 'manrope'])
  for (const [subset, suffix] of [['latin', ''], ['vietnamese', '-vi']])
    copyFileSync(
      'node_modules/@fontsource-variable/' +
        font +
        '/files/' +
        font +
        '-' +
        subset +
        '-wght-normal.woff2',
      'public/' + font + suffix + '.woff2',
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
