import ensureGitUpToDate from './ensureGitUpToDate'
import execFile from './execFile'

// git's own abbreviation lengthens with the clone's history, so would name the same commit differently in CI and
// on each machine
const hashLength = 7

export const gitHashTag = (commit: string) =>
  `git-${commit.slice(0, hashLength)}`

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
  const { stdOut: commit } = await execFile('git', ['rev-parse', 'HEAD'], {
    cwd: repoPath,
    captureOutput: true,
  })
  return gitHashTag(commit)
}
