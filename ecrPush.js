"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.tagPlan = exports.branchTag = void 0;
const fancy_log_1 = __importDefault(require("fancy-log"));
const awsCredentialsEnv_1 = __importDefault(require("./awsCredentialsEnv"));
const colors_1 = require("./colors");
const ecrImageRepo_1 = __importDefault(require("./ecrImageRepo"));
const ecrRetag_1 = __importDefault(require("./ecrRetag"));
const execFile_1 = __importDefault(require("./execFile"));
const gitBranch_1 = __importDefault(require("./gitBranch"));
const gitHash_1 = __importDefault(require("./gitHash"));
const ecrImage_1 = require("./internal/ecrImage");
const setEcrCredentialHelper_1 = __importDefault(require("./setEcrCredentialHelper"));
const isGitHashTag = (tag) => tag.startsWith('git-');
const branchTag = (branch) => {
    const tag = branch.replace(/[^a-zA-Z0-9-_.]/g, '_').substring(0, 125);
    if (tag === 'latest' || isGitHashTag(tag)) {
        throw new Error(`Images from branch ${branch} can't be tagged: ${tag} is reserved, rename the branch`);
    }
    return tag;
};
exports.branchTag = branchTag;
const latestBranches = ['master', 'main', 'production'];
const tagPlan = ({ branch, gitHashTag, gitHashTagExists, remoteImageTag, pushLatest, tagWithBranch, }) => {
    const branchOrLatestTag = pushLatest && latestBranches.includes(branch) ? 'latest' : (0, exports.branchTag)(branch);
    if (remoteImageTag && isGitHashTag(remoteImageTag)) {
        throw new Error(`Remote tag ${remoteImageTag} can't be pushed: git- tags are only for the commit an image was built from`);
    }
    const otherTags = [
        ...(remoteImageTag ? [remoteImageTag] : []),
        ...(tagWithBranch ? [branchOrLatestTag] : []),
    ];
    return gitHashTagExists
        ? { pushTags: [], retagTags: otherTags }
        : { pushTags: [gitHashTag, ...otherTags], retagTags: [] };
};
exports.tagPlan = tagPlan;
exports.default = async ({ localImageTag, repoName, remoteImageTag, gitRepoPath, pushLatest = true, tagWithBranch = true, dryRun = false, ...repoHostOptions }) => {
    if (dryRun) {
        (0, fancy_log_1.default)('Running in dry run mode');
    }
    const repo = await (0, ecrImageRepo_1.default)({ name: repoName, ...repoHostOptions });
    if (!process.env.CI) {
        await (0, setEcrCredentialHelper_1.default)(repoHostOptions);
    }
    const awsEnv = await (0, awsCredentialsEnv_1.default)(repoHostOptions);
    const imageOptions = { repoName, ...repoHostOptions };
    const branch = await (0, gitBranch_1.default)(gitRepoPath, { gitUpToDate: true });
    const gitHashTag = await (0, gitHash_1.default)(gitRepoPath, { gitUpToDate: true });
    const planFor = (gitHashTagExists) => (0, exports.tagPlan)({
        branch,
        gitHashTag,
        gitHashTagExists,
        remoteImageTag,
        pushLatest,
        tagWithBranch,
    });
    const retagExisting = async (existingDigest) => {
        (0, fancy_log_1.default)(`Keeping the image already at ${(0, colors_1.highlight)(`${repo}:${gitHashTag}`)} rather than pushing ${(0, colors_1.highlight)(localImageTag)}`);
        const { retagTags } = planFor(true);
        if (retagTags.length) {
            await (0, ecrRetag_1.default)({
                ...imageOptions,
                image: { digest: existingDigest },
                tags: retagTags,
                dryRun,
            });
        }
        return { repo, digest: existingDigest, tags: retagTags };
    };
    const pushTag = async (tag) => {
        await (0, execFile_1.default)('docker', ['tag', localImageTag, `${repo}:${tag}`]);
        if (dryRun) {
            (0, fancy_log_1.default)(`Dry run, would have pushed: ${repo}:${tag}`);
        }
        else {
            await (0, execFile_1.default)('docker', ['push', `${repo}:${tag}`], {
                env: { ...process.env, ...awsEnv },
                pipeOutput: true,
            });
        }
    };
    const existing = await (0, ecrImage_1.findImage)(imageOptions, { tag: gitHashTag });
    if (existing) {
        return await retagExisting(existing.digest);
    }
    const [, ...otherTags] = planFor(false).pushTags;
    try {
        await pushTag(gitHashTag);
    }
    catch (e) {
        // Another job building the same commit may have pushed it first
        const pushedMeanwhile = await (0, ecrImage_1.findImage)(imageOptions, {
            tag: gitHashTag,
        }).catch(() => undefined);
        if (!pushedMeanwhile) {
            throw e;
        }
        return await retagExisting(pushedMeanwhile.digest);
    }
    for (const tag of otherTags) {
        await pushTag(tag);
    }
    const pushed = dryRun
        ? undefined
        : await (0, ecrImage_1.findImage)(imageOptions, { tag: gitHashTag });
    const tags = [gitHashTag, ...otherTags];
    const conciseRemotes = tags
        .map((tag, i) => (0, colors_1.highlight)(i === 0 ? `${repo}:${tag}` : `:${tag}`))
        .join(', ');
    (0, fancy_log_1.default)(`Pushed ${(0, colors_1.highlight)(localImageTag)} -> ${conciseRemotes}`);
    return { repo, digest: pushed?.digest, tags };
};
