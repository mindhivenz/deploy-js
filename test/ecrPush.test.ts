import { deepStrictEqual, throws } from 'node:assert'
import { test } from 'node:test'
import { tagPlan } from '../src/ecrPush'

const newBuild = {
  branch: 'MHE-123',
  gitHashTag: 'git-abc1234',
  gitHashTagExists: false,
  pushLatest: true,
  tagWithBranch: true,
}

test('A new build pushes its git- tag first, then its branch tag', () => {
  deepStrictEqual(tagPlan(newBuild), {
    pushTags: ['git-abc1234', 'MHE-123'],
    retagTags: [],
  })
})

test('The branch tag replaces characters ECR rejects and keeps to 125 characters', () => {
  const { pushTags } = tagPlan({
    ...newBuild,
    branch: `feature/MHE-123+fix${'x'.repeat(200)}`,
  })
  deepStrictEqual(pushTags[1], `feature_MHE-123_fix${'x'.repeat(106)}`)
})

for (const branch of ['master', 'main', 'production']) {
  test(`With pushLatest, ${branch} pushes latest instead of its branch tag`, () => {
    deepStrictEqual(tagPlan({ ...newBuild, branch }).pushTags, [
      'git-abc1234',
      'latest',
    ])
  })
}

test('Without pushLatest, master pushes its branch tag', () => {
  deepStrictEqual(
    tagPlan({ ...newBuild, branch: 'master', pushLatest: false }).pushTags,
    ['git-abc1234', 'master'],
  )
})

test('Without tagWithBranch, a new build pushes only its git- tag', () => {
  deepStrictEqual(
    tagPlan({ ...newBuild, branch: 'master', tagWithBranch: false }).pushTags,
    ['git-abc1234'],
  )
})

test('A remote tag is pushed after the git- tag', () => {
  deepStrictEqual(tagPlan({ ...newBuild, remoteImageTag: 'site-a' }).pushTags, [
    'git-abc1234',
    'site-a',
    'MHE-123',
  ])
})

test('When the git- tag exists, nothing is pushed and the other tags go onto the existing image', () => {
  deepStrictEqual(
    tagPlan({ ...newBuild, gitHashTagExists: true, remoteImageTag: 'site-a' }),
    { pushTags: [], retagTags: ['site-a', 'MHE-123'] },
  )
})

test('When the git- tag exists and no other tag is wanted, nothing is pushed or retagged', () => {
  deepStrictEqual(
    tagPlan({ ...newBuild, gitHashTagExists: true, tagWithBranch: false }),
    { pushTags: [], retagTags: [] },
  )
})

for (const branch of ['latest', 'git-abc1234', 'git-']) {
  test(`A branch named ${branch} is refused, naming the branch`, () => {
    throws(() => tagPlan({ ...newBuild, branch }), {
      message: new RegExp(`branch ${branch} `),
    })
  })
}

test('A reserved branch is refused even when only the git- tag is pushed', () => {
  throws(() => tagPlan({ ...newBuild, branch: 'latest', tagWithBranch: false }))
})

test('A git- remote tag is refused', () => {
  throws(() => tagPlan({ ...newBuild, remoteImageTag: 'git-def5678' }), {
    message: /git-def5678/,
  })
})
