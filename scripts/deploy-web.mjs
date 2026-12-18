import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
const deploymentOutputs = JSON.parse(
  readFileSync(process.env.OUTPUTS_FILE || 'outputs.json', 'utf8'),
);
const outputs = deploymentOutputs.RiderWarm || deploymentOutputs.RiderWarmBackend;
const args = [
  '--region',
  process.env.AWS_REGION || 'ap-south-1',
  '--no-cli-pager',
  ...(process.env.AWS_PROFILE ? ['--profile', process.env.AWS_PROFILE] : []),
];
function aws(command) {
  const result = spawnSync('aws', [...command, ...args], { encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error(result.stderr);
  return JSON.parse(result.stdout);
}
const windows = process.platform === 'win32';
const npmCli =
  process.env.npm_execpath ||
  join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
if (!process.argv.includes('--skip-build')) {
  const build = spawnSync(
    windows ? process.execPath : 'npm',
    windows ? [npmCli, 'run', 'build'] : ['run', 'build'],
    {
      stdio: 'inherit',
      env: { ...process.env, NEXT_PUBLIC_API_URL: outputs.ApiUrl },
    },
  );
  if (build.status !== 0) process.exit(build.status || 1);
} else if (!existsSync('apps/web/out/index.html'))
  throw new Error('Build the web artifact before reusing it');
const python =
  process.env.PYTHON ||
  (existsSync('.tools/python/python.exe') ? '.tools/python/python.exe' : 'python3');
const zip = spawnSync(
  python,
  [
    '-c',
    "import pathlib,zipfile;root=pathlib.Path('apps/web/out');z=zipfile.ZipFile('riderwarm-web.zip','w',zipfile.ZIP_DEFLATED);[z.write(p,p.relative_to(root).as_posix()) for p in root.rglob('*') if p.is_file()];z.close()",
  ],
  { stdio: 'inherit' },
);
if (zip.status !== 0) throw new Error('Artifact packaging failed');
const deployment = aws([
  'amplify',
  'create-deployment',
  '--app-id',
  outputs.AmplifyAppId,
  '--branch-name',
  'main',
]);
let uploaded = false;
for (let attempt = 0; attempt < 4; attempt++) {
  try {
    const upload = await fetch(deployment.zipUploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/zip' },
      body: readFileSync('riderwarm-web.zip'),
      signal: AbortSignal.timeout(120000),
    });
    if (!upload.ok) throw new Error('Amplify artifact upload failed: ' + upload.status);
    uploaded = true;
    break;
  } catch (error) {
    if (attempt === 3) throw error;
    console.log('Artifact upload interrupted; retrying safely.');
    await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
  }
}
if (!uploaded) throw new Error('Amplify artifact upload did not complete');
const started = aws([
  'amplify',
  'start-deployment',
  '--app-id',
  outputs.AmplifyAppId,
  '--branch-name',
  'main',
  '--job-id',
  deployment.jobId,
]);
console.log(
  JSON.stringify({
    jobId: started.jobSummary.jobId,
    status: started.jobSummary.status,
    url: outputs.WebUrl,
  }),
);
