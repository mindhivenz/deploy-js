import { IEcrImageOptions, ImageSelector } from './internal/ecrImage';
export type { ImageSelector } from './internal/ecrImage';
export interface IEcrRetagOptions extends IEcrImageOptions {
    image: ImageSelector;
    tags: string[];
    dryRun?: boolean;
}
declare const _default: ({ image, tags, dryRun, ...imageOptions }: IEcrRetagOptions) => Promise<string>;
export default _default;
