import { IRepoHostOptions } from './ecr';
export interface IEcrImageOptions extends IRepoHostOptions {
    repoName: string;
}
export type ImageSelector = {
    tag: string;
} | {
    digest: string;
};
export interface IEcrImage {
    digest: string;
    manifest: string;
    manifestMediaType: string;
}
export declare const describeSelector: (image: ImageSelector) => string;
export declare const ecrCli: ({ repoName, ...repoHostOptions }: IEcrImageOptions, command: string, args: string[]) => Promise<{
    stdOut: string;
    stdErr: string;
    ok: boolean;
}>;
export declare const findImage: (options: IEcrImageOptions, image: ImageSelector) => Promise<IEcrImage | undefined>;
