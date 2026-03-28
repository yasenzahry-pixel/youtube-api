const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const env = require('../config/env');

const s3Client = new S3Client({
  region: env.awsRegion,
  credentials: env.awsAccessKeyId && env.awsSecretAccessKey ? {
    accessKeyId: env.awsAccessKeyId,
    secretAccessKey: env.awsSecretAccessKey,
    sessionToken: env.awsSessionToken || undefined,
  } : undefined,
});

async function uploadFile({ jobId, filePath, filename, contentType = 'video/mp4' }) {
  const objectKey = `downloads/${jobId}/${filename}`;

  await s3Client.send(new PutObjectCommand({
    Bucket: env.awsS3Bucket,
    Key: objectKey,
    Body: fs.createReadStream(filePath),
    ContentType: contentType,
    ContentDisposition: `attachment; filename="${path.basename(filename)}"`,
  }));

  return objectKey;
}

async function deleteObject(objectKey) {
  if (!objectKey) {
    return;
  }

  await s3Client.send(new DeleteObjectCommand({
    Bucket: env.awsS3Bucket,
    Key: objectKey,
  }));
}

async function createDownloadUrl(objectKey, expiresInSeconds = 900) {
  const command = new GetObjectCommand({
    Bucket: env.awsS3Bucket,
    Key: objectKey,
  });

  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}

module.exports = {
  uploadFile,
  deleteObject,
  createDownloadUrl,
};
