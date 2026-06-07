"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadToS3 = uploadToS3;
exports.getSignedDownloadUrl = getSignedDownloadUrl;
exports.deleteFromS3 = deleteFromS3;
exports.extractS3Key = extractS3Key;
// src/services/storage/s3Service.ts
const client_s3_1 = require("@aws-sdk/client-s3");
const s3_request_presigner_1 = require("@aws-sdk/s3-request-presigner");
const s3 = new client_s3_1.S3Client({
    region: process.env.AWS_REGION || 'ap-south-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});
const BUCKET = process.env.AWS_S3_BUCKET;
const CDN_URL = process.env.AWS_CLOUDFRONT_URL; // optional CDN
async function uploadToS3(buffer, key, contentType) {
    await s3.send(new client_s3_1.PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        ServerSideEncryption: 'AES256',
    }));
    // Return CDN URL if configured, otherwise S3 URL
    if (CDN_URL) {
        return `${CDN_URL}/${key}`;
    }
    return `https://${BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
}
async function getSignedDownloadUrl(key, expiresIn = 3600) {
    const command = new client_s3_1.GetObjectCommand({ Bucket: BUCKET, Key: key });
    return (0, s3_request_presigner_1.getSignedUrl)(s3, command, { expiresIn });
}
async function deleteFromS3(key) {
    await s3.send(new client_s3_1.DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}
function extractS3Key(url) {
    if (CDN_URL && url.startsWith(CDN_URL)) {
        return url.replace(`${CDN_URL}/`, '');
    }
    const urlObj = new URL(url);
    return urlObj.pathname.slice(1); // remove leading slash
}
//# sourceMappingURL=s3Service.js.map