import log from 'fancy-log'
import awsCredentialsEnv from './awsCredentialsEnv'
import { highlight } from './colors'
import ecrImageRepo from './ecrImageRepo'
import ecrRetag from './ecrRetag'
import execFile from './execFile'
import gitBranch from './gitBranch'
import gitHash from './gitHash'
import { IRepoHostOptions } from './internal/ecr'
import { findImage } from './internal/ecrImage'
import setEcrCredentialHelper from './setEcrCredentialHelper'

export interface IEcrPushOptions extends IRepoHostOptions {
  localImageTag: string
  repoName: string
  remoteImageTag?: string
  gitRepoPath?: string
  pushLatest?: boolean
  tagWithBranch?: boolean
  dryRun?: boolean
}

export interface IEcrPushResult {
  repo: string
  // A dry run that would push a new image has no digest to report
  digest: string | undefined
  tags: string[]
}

export interface ITagPlanInput {
  branch: string
  gitHashTag: string
  gitHashTagExists: boolean
  remoteImageTag?: string
  pushLatest: boolean
  tagWithBranch: boolean
}

export interface ITagPlan {
  pushTags: string[]
  retagTags: string[]
}

const isGitHashTag = (tag: string) => tag.startsWith('git-')

export const branchTag = (branch: string) => {
  const tag = branch.replace(/[^a-zA-Z0-9-_.]/g, '_').substring(0, 125)
  if (tag === 'latest' || isGitHashTag(tag)) {
    throw new Error(
      `Images from branch ${branch} can't be tagged: ${tag} is reserved, rename the branch`,
    )
  }
  return tag
}

const latestBranches = ['master', 'main', 'production']

export const tagPlan = ({
  branch,
  gitHashTag,
  gitHashTagExists,
  remoteImageTag,
  pushLatest,
  tagWithBranch,
}: ITagPlanInput): ITagPlan => {
  const branchOrLatestTag =
    pushLatest && latestBranches.includes(branch) ? 'latest' : branchTag(branch)
  if (remoteImageTag && isGitHashTag(remoteImageTag)) {
    throw new Error(
      `Remote tag ${remoteImageTag} can't be pushed: git- tags are only for the commit an image was built from`,
    )
  }
  const otherTags = [
    ...(remoteImageTag ? [remoteImageTag] : []),
    ...(tagWithBranch ? [branchOrLatestTag] : []),
  ]
  return gitHashTagExists
    ? { pushTags: [], retagTags: otherTags }
    : { pushTags: [gitHashTag, ...otherTags], retagTags: [] }
}

export default async ({
  localImageTag,
  repoName,
  remoteImageTag,
  gitRepoPath,
  pushLatest = true,
  tagWithBranch = true,
  dryRun = false,
  ...repoHostOptions
}: IEcrPushOptions): Promise<IEcrPushResult> => {
  if (dryRun) {
    log('Running in dry run mode')
  }
  const repo = await ecrImageRepo({ name: repoName, ...repoHostOptions })
  if (!process.env.CI) {
    await setEcrCredentialHelper(repoHostOptions)
  }
  const awsEnv = await awsCredentialsEnv(repoHostOptions)
  const imageOptions = { repoName, ...repoHostOptions }
  const branch = await gitBranch(gitRepoPath, { gitUpToDate: true })
  const gitHashTag = await gitHash(gitRepoPath, { gitUpToDate: true })
  const planFor = (gitHashTagExists: boolean) =>
    tagPlan({
      branch,
      gitHashTag,
      gitHashTagExists,
      remoteImageTag,
      pushLatest,
      tagWithBranch,
    })

  const retagExisting = async (
    existingDigest: string,
  ): Promise<IEcrPushResult> => {
    log(
      `Keeping the image already at ${highlight(
        `${repo}:${gitHashTag}`,
      )} rather than pushing ${highlight(localImageTag)}`,
    )
    const { retagTags } = planFor(true)
    if (retagTags.length) {
      await ecrRetag({
        ...imageOptions,
        image: { digest: existingDigest },
        tags: retagTags,
        dryRun,
      })
    }
    return { repo, digest: existingDigest, tags: retagTags }
  }

  const pushTag = async (tag: string) => {
    await execFile('docker', ['tag', localImageTag, `${repo}:${tag}`])
    if (dryRun) {
      log(`Dry run, would have pushed: ${repo}:${tag}`)
    } else {
      await execFile('docker', ['push', `${repo}:${tag}`], {
        env: { ...process.env, ...awsEnv },
        pipeOutput: true,
      })
    }
  }

  const existing = await findImage(imageOptions, { tag: gitHashTag })
  if (existing) {
    return await retagExisting(existing.digest)
  }
  const [, ...otherTags] = planFor(false).pushTags
  try {
    await pushTag(gitHashTag)
  } catch (e) {
    // Another job building the same commit may have pushed it first
    const pushedMeanwhile = await findImage(imageOptions, {
      tag: gitHashTag,
    }).catch(() => undefined)
    if (!pushedMeanwhile) {
      throw e
    }
    return await retagExisting(pushedMeanwhile.digest)
  }
  for (const tag of otherTags) {
    await pushTag(tag)
  }
  const pushed = dryRun
    ? undefined
    : await findImage(imageOptions, { tag: gitHashTag })
  const tags = [gitHashTag, ...otherTags]
  const conciseRemotes = tags
    .map((tag, i) => highlight(i === 0 ? `${repo}:${tag}` : `:${tag}`))
    .join(', ')
  log(`Pushed ${highlight(localImageTag)} -> ${conciseRemotes}`)
  return { repo, digest: pushed?.digest, tags }
}
