import awsAccountId from '../awsAccountId'

export interface IRepoHostOptions {
  proj: string
  region: string
  stage: string
}

export const registryId = async (options: IRepoHostOptions) =>
  process.env.ECR_ACCOUNT_ID || (await awsAccountId(options))

export const repoHost = async (options: IRepoHostOptions) =>
  `${await registryId(options)}.dkr.ecr.${options.region}.amazonaws.com`
