import awsCredentialsEnv from '../awsCredentialsEnv'
import execFile from '../execFile'
import { IRepoHostOptions, registryId } from './ecr'

export interface IEcrImageOptions extends IRepoHostOptions {
  repoName: string
}

export type ImageSelector = { tag: string } | { digest: string }

export interface IEcrImage {
  digest: string
  manifest: string
  manifestMediaType: string
}

// Without these ECR may convert the manifest, and a multi-arch index would
// lose its other platforms
const acceptedMediaTypes = [
  'application/vnd.docker.distribution.manifest.v2+json',
  'application/vnd.docker.distribution.manifest.list.v2+json',
  'application/vnd.oci.image.manifest.v1+json',
  'application/vnd.oci.image.index.v1+json',
]

const awsCliOkExitCodes = [0, 254]

export const describeSelector = (image: ImageSelector) =>
  'tag' in image ? image.tag : image.digest

export const ecrCli = async (
  { repoName, ...repoHostOptions }: IEcrImageOptions,
  command: string,
  args: string[],
) => {
  const { stdOut, stdErr, exitCode } = await execFile(
    'aws',
    [
      'ecr',
      command,
      '--repository-name',
      repoName,
      '--registry-id',
      await registryId(repoHostOptions),
      '--region',
      repoHostOptions.region,
      '--output',
      'json',
      ...args,
    ],
    {
      env: { ...process.env, ...(await awsCredentialsEnv(repoHostOptions)) },
      captureOutput: true,
      pipeOutput: false,
      okExitCodes: awsCliOkExitCodes,
    },
  )
  return { stdOut, stdErr, ok: exitCode === 0 }
}

export const findImage = async (
  options: IEcrImageOptions,
  image: ImageSelector,
): Promise<IEcrImage | undefined> => {
  const imageId =
    'tag' in image ? `imageTag=${image.tag}` : `imageDigest=${image.digest}`
  const { stdOut, stdErr, ok } = await ecrCli(options, 'batch-get-image', [
    '--image-ids',
    imageId,
    '--accepted-media-types',
    ...acceptedMediaTypes,
  ])
  if (!ok) {
    throw new Error(
      `Couldn't look up ${options.repoName}:${describeSelector(
        image,
      )}: ${stdErr}`,
    )
  }
  const { images, failures } = JSON.parse(stdOut)
  const [found] = images
  if (found) {
    return {
      digest: found.imageId.imageDigest,
      manifest: found.imageManifest,
      manifestMediaType: found.imageManifestMediaType,
    }
  }
  const [failure] = failures
  if (failure?.failureCode === 'ImageNotFound') {
    return undefined
  }
  // Lifecycle rules archive images no site has pulled for a while
  if (failure?.failureCode === 'ImageInaccessible') {
    throw new Error(
      `${options.repoName}:${describeSelector(
        image,
      )} exists but is inaccessible, likely archived: restore it with aws ecr update-image-storage-class --target-storage-class STANDARD, then rerun`,
    )
  }
  throw new Error(
    `Couldn't look up ${options.repoName}:${describeSelector(image)}: ${
      failure?.failureReason ?? stdOut
    }`,
  )
}
