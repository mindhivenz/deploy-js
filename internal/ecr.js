"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.repoHost = exports.registryId = void 0;
const awsAccountId_1 = __importDefault(require("../awsAccountId"));
const registryId = async (options) => process.env.ECR_ACCOUNT_ID || (await (0, awsAccountId_1.default)(options));
exports.registryId = registryId;
const repoHost = async (options) => `${await (0, exports.registryId)(options)}.dkr.ecr.${options.region}.amazonaws.com`;
exports.repoHost = repoHost;
