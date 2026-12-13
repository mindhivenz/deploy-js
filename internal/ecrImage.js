"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.findImage = exports.ecrCli = exports.describeSelector = void 0;
const awsCredentialsEnv_1 = __importDefault(require("../awsCredentialsEnv"));
const execFile_1 = __importDefault(require("../execFile"));
const ecr_1 = require("./ecr");
// Without these ECR may convert the manifest, and a multi-arch index would
// lose its other platforms
const acceptedMediaTypes = [
    'application/vnd.docker.distribution.manifest.v2+json',
    'application/vnd.docker.distribution.manifest.list.v2+json',
    'application/vnd.oci.image.manifest.v1+json',
    'application/vnd.oci.image.index.v1+json',
];
const awsCliOkExitCodes = [0, 254];
const describeSelector = (image) => 'tag' in image ? image.tag : image.digest;
exports.describeSelector = describeSelector;
const ecrCli = async ({ repoName, ...repoHostOptions }, command, args) => {
    const { stdOut, stdErr, exitCode } = await (0, execFile_1.default)('aws', [
        'ecr',
        command,
        '--repository-name',
        repoName,
        '--registry-id',
        await (0, ecr_1.registryId)(repoHostOptions),
        '--region',
        repoHostOptions.region,
        '--output',
        'json',
        ...args,
    ], {
        env: { ...process.env, ...(await (0, awsCredentialsEnv_1.default)(repoHostOptions)) },
        captureOutput: true,
        pipeOutput: false,
        okExitCodes: awsCliOkExitCodes,
    });
    return { stdOut, stdErr, ok: exitCode === 0 };
};
exports.ecrCli = ecrCli;
const findImage = async (options, image) => {
    const imageId = 'tag' in image ? `imageTag=${image.tag}` : `imageDigest=${image.digest}`;
    const { stdOut, stdErr, ok } = await (0, exports.ecrCli)(options, 'batch-get-image', [
        '--image-ids',
        imageId,
        '--accepted-media-types',
        ...acceptedMediaTypes,
    ]);
    if (!ok) {
        throw new Error(`Couldn't look up ${options.repoName}:${(0, exports.describeSelector)(image)}: ${stdErr}`);
    }
    const { images, failures } = JSON.parse(stdOut);
    const [found] = images;
    if (found) {
        return {
            digest: found.imageId.imageDigest,
            manifest: found.imageManifest,
            manifestMediaType: found.imageManifestMediaType,
        };
    }
    const [failure] = failures;
    if (failure?.failureCode === 'ImageNotFound') {
        return undefined;
    }
    // Lifecycle rules archive images no site has pulled for a while
    if (failure?.failureCode === 'ImageInaccessible') {
        throw new Error(`${options.repoName}:${(0, exports.describeSelector)(image)} exists but is inaccessible, likely archived: restore it with aws ecr update-image-storage-class --target-storage-class STANDARD, then rerun`);
    }
    throw new Error(`Couldn't look up ${options.repoName}:${(0, exports.describeSelector)(image)}: ${failure?.failureReason ?? stdOut}`);
};
exports.findImage = findImage;
