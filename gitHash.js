"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.gitHashTag = void 0;
const ensureGitUpToDate_1 = __importDefault(require("./ensureGitUpToDate"));
const execFile_1 = __importDefault(require("./execFile"));
// git's own abbreviation lengthens with the clone's history, so would name the same commit differently in CI and
// on each machine
const hashLength = 7;
const gitHashTag = (commit) => `git-${commit.slice(0, hashLength)}`;
exports.gitHashTag = gitHashTag;
exports.default = async (repoPath, { gitUpToDate = false } = {}) => {
    if (gitUpToDate) {
        await (0, ensureGitUpToDate_1.default)(repoPath, {
            pluginName: '@mindhivenz/deploy/gitHash',
        });
    }
    const { stdOut: commit } = await (0, execFile_1.default)('git', ['rev-parse', 'HEAD'], {
        cwd: repoPath,
        captureOutput: true,
    });
    return (0, exports.gitHashTag)(commit);
};
