export declare function uploadToS3(buffer: Buffer, key: string, contentType: string): Promise<string>;
export declare function getSignedDownloadUrl(key: string, expiresIn?: number): Promise<string>;
export declare function deleteFromS3(key: string): Promise<void>;
export declare function extractS3Key(url: string): string;
//# sourceMappingURL=s3Service.d.ts.map