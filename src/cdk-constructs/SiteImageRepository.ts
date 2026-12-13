import { aws_ecr, aws_iam } from 'aws-cdk-lib'
import { Construct } from 'constructs'

// Sites resolve their tag at least daily, and resolving records a pull, so
// an image goes unpulled only once no site uses it. ECR only archives on pull
// age, and only deletes archived images, hence archive then delete.
const keepWhileSitesUseLifecyclePolicy = {
  rules: [
    {
      rulePriority: 1,
      description: 'Delete untagged images no kept image refers to',
      selection: {
        tagStatus: 'untagged',
        countType: 'sinceImagePushed',
        countUnit: 'days',
        countNumber: 1,
      },
      action: { type: 'expire' },
    },
    {
      rulePriority: 2,
      description: 'Archive images no site has used for 14 days',
      selection: {
        tagStatus: 'tagged',
        tagPatternList: ['*'],
        countType: 'sinceImagePulled',
        countUnit: 'days',
        countNumber: 14,
      },
      action: { type: 'transition', targetStorageClass: 'archive' },
    },
    {
      rulePriority: 3,
      description: 'Delete images archived for 90 days',
      selection: {
        tagStatus: 'any',
        storageClass: 'archive',
        countType: 'sinceImageTransitioned',
        countUnit: 'days',
        countNumber: 90,
      },
      action: { type: 'expire' },
    },
  ],
}

interface SiteImageRepositoryProps
  extends Omit<
    aws_ecr.RepositoryProps,
    | 'lifecycleRules'
    | 'lifecycleRegistryId'
    | 'imageTagMutability'
    | 'imageTagMutabilityExclusionFilters'
  > {
  tagResolver: aws_iam.IGrantable
}

export class SiteImageRepository extends aws_ecr.Repository {
  constructor(
    scope: Construct,
    id: string,
    { tagResolver, ...props }: SiteImageRepositoryProps,
  ) {
    // A git- tag names the commit an image was built from, so it never moves.
    // Branch tags and latest move as builds pass.
    super(scope, id, {
      ...props,
      imageTagMutability: aws_ecr.TagMutability.MUTABLE_WITH_EXCLUSION,
      imageTagMutabilityExclusionFilters: [
        aws_ecr.ImageTagMutabilityExclusionFilter.wildcard('git-*'),
      ],
    })
    const cfnRepository = this.node.defaultChild as aws_ecr.CfnRepository
    cfnRepository.lifecyclePolicy = {
      lifecyclePolicyText: JSON.stringify(keepWhileSitesUseLifecyclePolicy),
    }
    this.grant(tagResolver, 'ecr:DescribeImages', 'ecr:BatchGetImage')
  }
}
