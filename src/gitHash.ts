import ensureGitUpToDate from './ensureGitUpToDate'
import execFile from './execFile'

// git's own abbreviation lengthens with the clone's history, so would name the same commit differently in CI and
// on each machine
const hashLength = 7

interface IOptions {
  gitUpToDate?: boolean
}

export default async (
  repoPath?: string,
  { gitUpToDate = false }: IOptions = {},
): Promise<string> => {
  if (gitUpToDate) {
    await ensureGitUpToDate(repoPath, {
      pluginName: '@mindhivenz/deploy/gitHash',
    })
  }
  const { stdOut: hash } = await execFile('git', ['rev-parse', 'HEAD'], {
    cwd: repoPath,
    captureOutput: true,
  })
  return `git-${hash.slice(0, hashLength)}`
}
