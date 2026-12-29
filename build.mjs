import {copyFileSync, readFileSync, mkdirSync, writeFileSync, readdirSync, existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {homedir} from 'node:os'
import {join, delimiter} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = path => readFileSync(path, 'utf8')
// Offline npm can have the executable cached without the registry metadata.
const cache = join(process.env.npm_config_cache || join(homedir(), '.npm'), '_npx')
const bin = existsSync(cache) && readdirSync(cache).map(x => join(cache,x,'node_modules','.bin'))
  .find(dir => existsSync(join(dir,'esbuild')))
const args = 'src/main.js --bundle --minify --target=es2020 --alias:three=./vendor/package/build/three.module.js --legal-comments=none'
const js = execFileSync('npx', bin ? ['--offline','-c','esbuild '+args] : ['--yes','esbuild',...args.split(' ')], {
  encoding:'utf8', maxBuffer:4e6, env:{...process.env,PATH:bin ? bin+delimiter+process.env.PATH : process.env.PATH}
})
const css = read('src/styles.css').replace('FONT_DATA',readFileSync('vendor/archivo-latin.woff2').toString('base64'))
const html = read('src/index.src.html').replace('<head>',()=>'<head><!--'+read('vendor/package/LICENSE')+'-->').replace('/* CSS */',()=>css)
  .replace('/* BUNDLE */',()=>js.replace(/<\/script/gi,'<\\/script'))
const size = Buffer.byteLength(html)
if (size > 1300000) throw Error('Bundle exceeds 1.3 MB: '+size)
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html', html)
copyFileSync('cover.png','dist/cover.png')
console.log('Built dist/index.html (' + size.toLocaleString('en-US') + ' bytes)')
