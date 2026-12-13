import { IRepoHostOptions } from './internal/ecr';
export interface IEcrPushOptions extends IRepoHostOptions {
    localImageTag: string;
    repoName: string;
    remoteImageTag?: string;
    gitRepoPath?: string;
    pushLatest?: boolean;
    tagWithBranch?: boolean;
    dryRun?: boolean;
}
export interface IEcrPushResult {
    repo: string;
    digest: string | undefined;
    tags: string[];
}
export interface ITagPlanInput {
    branch: string;
    gitHashTag: string;
    gitHashTagExists: boolean;
    remoteImageTag?: string;
    pushLatest: boolean;
    tagWithBranch: boolean;
}
export interface ITagPlan {
    pushTags: string[];
    retagTags: string[];
}
export declare const branchTag: (branch: string) => string;
export declare const tagPlan: ({ branch, gitHashTag, gitHashTagExists, remoteImageTag, pushLatest, tagWithBranch, }: ITagPlanInput) => ITagPlan;
declare const _default: ({ localImageTag, repoName, remoteImageTag, gitRepoPath, pushLatest, tagWithBranch, dryRun, ...repoHostOptions }: IEcrPushOptions) => Promise<IEcrPushResult>;
export default _default;
