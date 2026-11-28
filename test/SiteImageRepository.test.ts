import { deepStrictEqual } from 'node:assert'
import { test } from 'node:test'
import { App, Stack, aws_iam } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { SiteImageRepository } from '../src/cdk-constructs/SiteImageRepository'

test('git- tags are immutable and every other tag is mutable', () => {
  const stack = new Stack(new App(), 'stack')
  new SiteImageRepository(stack, 'Repo', {
    tagResolver: new aws_iam.AccountRootPrincipal(),
  })
  const [{ Properties }] = Object.values(
    Template.fromStack(stack).findResources('AWS::ECR::Repository'),
  )
  deepStrictEqual(
    {
      ImageTagMutability: Properties.ImageTagMutability,
      ImageTagMutabilityExclusionFilters:
        Properties.ImageTagMutabilityExclusionFilters,
    },
    {
      ImageTagMutability: 'MUTABLE_WITH_EXCLUSION',
      ImageTagMutabilityExclusionFilters: [
        {
          ImageTagMutabilityExclusionFilterType: 'WILDCARD',
          ImageTagMutabilityExclusionFilterValue: 'git-*',
        },
      ],
    },
  )
})
