"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fancy_log_1 = __importDefault(require("fancy-log"));
const colors_1 = require("./colors");
const ecrImageRepo_1 = __importDefault(require("./ecrImageRepo"));
const ecrImage_1 = require("./internal/ecrImage");
// Adds tags to an image already in the repo, without pulling or pushing it.
// Returns the image's digest.
exports.default = async ({ image, tags, dryRun = false, ...imageOptions }) => {
    const gitHashTags = tags.filter((tag) => tag.startsWith('git-'));
    if (gitHashTags.length) {
        throw new Error(`Won't retag with ${gitHashTags.join(', ')}: a git- tag is only for the commit an image was built from`);
    }
    const repo = await (0, ecrImageRepo_1.default)({
        name: imageOptions.repoName,
        ...imageOptions,
    });
    const found = await (0, ecrImage_1.findImage)(imageOptions, image);
    if (!found) {
        throw new Error(`No image ${repo}:${(0, ecrImage_1.describeSelector)(image)} to retag`);
    }
    for (const tag of tags) {
        if (dryRun) {
            (0, fancy_log_1.default)(`Dry run, would have tagged ${(0, colors_1.highlight)(found.digest)} -> ${(0, colors_1.highlight)(`${repo}:${tag}`)}`);
            continue;
        }
        const { stdErr, ok } = await (0, ecrImage_1.ecrCli)(imageOptions, 'put-image', [
            '--image-tag',
            tag,
            '--image-digest',
            found.digest,
            '--image-manifest',
            found.manifest,
            '--image-manifest-media-type',
            found.manifestMediaType,
        ]);
        if (!ok && !stdErr.includes('ImageAlreadyExistsException')) {
            throw new Error(`Couldn't tag ${repo}:${tag}: ${stdErr}`);
        }
        (0, fancy_log_1.default)(`Tagged ${(0, colors_1.highlight)(found.digest)} -> ${(0, colors_1.highlight)(`${repo}:${tag}`)}`);
    }
    return found.digest;
};
