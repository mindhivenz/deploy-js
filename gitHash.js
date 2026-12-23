"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const ensureGitUpToDate_1 = __importDefault(require("./ensureGitUpToDate"));
const execFile_1 = __importDefault(require("./execFile"));
// git's own abbreviation lengthens with the clone's history, so would name the same commit differently in CI and
// on each machine
const hashLength = 7;
exports.default = async (repoPath, { gitUpToDate = false } = {}) => {
    if (gitUpToDate) {
        await (0, ensureGitUpToDate_1.default)(repoPath, {
            pluginName: '@mindhivenz/deploy/gitHash',
        });
    }
    const { stdOut: hash } = await (0, execFile_1.default)('git', ['rev-parse', 'HEAD'], {
        cwd: repoPath,
        captureOutput: true,
    });
    return `git-${hash.slice(0, hashLength)}`;
};
