import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const SHELL_FILES = [
  'index.html', 'manifest.webmanifest', 'assets/tokens.css', 'assets/components.css',
  'assets/frontend.css', 'assets/icon-192.png', 'assets/icon-512.png', 'style.css',
  'ui/service.js', 'ui/assessment.js', 'ui/results.js', 'ui/pwa.js', 'ui/release.js', 'ui/user-edit.js', 'ui/admin.js',
  'app.js', 'sw.js', 'app-release.json', 'user-edit-capability.json'
];
export function buildShell(source, out) {
  const sourceDir=resolve(source), outDir=resolve(out);
  if (sourceDir===outDir || sourceDir.startsWith(outDir+'/')) throw Error('Output cannot replace source or an ancestor');
  const digest=createHash('sha256');
  for (const name of SHELL_FILES) {
    const bytes=readFileSync(resolve(sourceDir,name));
    digest.update(name).update('\0').update(String(bytes.length)).update('\0').update(bytes);
    const target=resolve(outDir,name);
    mkdirSync(dirname(target),{recursive:true});
    writeFileSync(target,bytes);
  }
  const stamp=digest.digest('hex').slice(0,40);
  writeFileSync(resolve(outDir,'shell-build.js'),"self.AVA_UNDERWRITING_SHELL_REVISION = '"+stamp+"';\n");
  return stamp;
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [, , out, root = fileURLToPath(new URL('../',import.meta.url))]=process.argv;
  if (!out) throw Error('Usage: node scripts/build_shell.mjs <output> [source]');
  process.stdout.write(buildShell(root,out)+'\n');
}
