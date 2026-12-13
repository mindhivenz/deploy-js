import log from 'fancy-log'
import { highlight } from './colors'
import ecrImageRepo from './ecrImageRepo'
import {
  describeSelector,
  ecrCli,
  findImage,
  IEcrImageOptions,
  ImageSelector,
} from './internal/ecrImage'

export type { ImageSelector } from './internal/ecrImage'

export interface IEcrRetagOptions extends IEcrImageOptions {
  image: ImageSelector
  tags: string[]
  dryRun?: boolean
}

// Adds tags to an image already in the repo, without pulling or pushing it.
// Returns the image's digest.
export default async ({
  image,
  tags,
  dryRun = false,
  ...imageOptions
}: IEcrRetagOptions): Promise<string> => {
  const gitHashTags = tags.filter((tag) => tag.startsWith('git-'))
  if (gitHashTags.length) {
    throw new Error(
      `Won't retag with ${gitHashTags.join(
        ', ',
      )}: a git- tag is only for the commit an image was built from`,
    )
  }
  const repo = await ecrImageRepo({
    name: imageOptions.repoName,
    ...imageOptions,
  })
  const found = await findImage(imageOptions, image)
  if (!found) {
    throw new Error(`No image ${repo}:${describeSelector(image)} to retag`)
  }
  for (const tag of tags) {
    if (dryRun) {
      log(
        `Dry run, would have tagged ${highlight(found.digest)} -> ${highlight(
          `${repo}:${tag}`,
        )}`,
      )
      continue
    }
    const { stdErr, ok } = await ecrCli(imageOptions, 'put-image', [
      '--image-tag',
      tag,
      '--image-digest',
      found.digest,
      '--image-manifest',
      found.manifest,
      '--image-manifest-media-type',
      found.manifestMediaType,
    ])
    if (!ok && !stdErr.includes('ImageAlreadyExistsException')) {
      throw new Error(`Couldn't tag ${repo}:${tag}: ${stdErr}`)
    }
    log(`Tagged ${highlight(found.digest)} -> ${highlight(`${repo}:${tag}`)}`)
  }
  return found.digest
}
