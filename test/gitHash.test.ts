import { strictEqual } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import gitHash, { gitHashTag } from '../src/gitHash'

test("A commit's tag is git- and its first 7 characters", () => {
  strictEqual(
    gitHashTag('0123456789abcdef0123456789abcdef01234567'),
    'git-0123456',
  )
})

test("The hash is 7 characters whatever the clone's own abbreviation", async (t) => {
  const repo = mkdtempSync(path.join(tmpdir(), 'git-hash-'))
  t.after(() => rmSync(repo, { recursive: true }))
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
  git('init', '--quiet')
  git('config', 'core.abbrev', '12')
  git(
    '-c',
    'user.name=test',
    '-c',
    'user.email=test@example.com',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '--quiet',
    '--allow-empty',
    '--message=test',
  )

  strictEqual(await gitHash(repo), gitHashTag(git('rev-parse', 'HEAD')))
})
