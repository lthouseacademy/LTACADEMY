// მხოლოდ სერვერზე (route handler-ში) გამოსაყენებელი: Backblaze B2-ის დროებითი ბმულების გენერაცია.
// გასაღებები მხოლოდ Vercel-ის გარემოს ცვლადებშია და ბრაუზერში არასდროს მოხვდება.
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let client: S3Client | null = null;

function getClient(): S3Client {
  const endpoint = process.env.B2_ENDPOINT;
  const region = process.env.B2_REGION;
  const accessKeyId = process.env.B2_KEY_ID;
  const secretAccessKey = process.env.B2_APPLICATION_KEY;
  if (!endpoint || !region || !accessKeyId || !secretAccessKey || !process.env.B2_BUCKET) {
    throw new Error("B2 environment variables are missing");
  }
  client ??= new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

// key მაგალითად: "LTAcademy/python/modul-1.mp4"
export function signVideoUrl(key: string, expiresInSeconds = 2 * 60 * 60): Promise<string> {
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({ Bucket: process.env.B2_BUCKET!, Key: key }),
    { expiresIn: expiresInSeconds },
  );
}

// ბაზაში ჩაწერილი მნიშვნელობა არის ფაილის გზა (და არა http ბმული)
export function isStoredVideoKey(value: string): boolean {
  return !/^https?:\/\//i.test(value);
}

export function isSafeKey(key: string): boolean {
  return key.length > 0 && key.length < 500 && !key.startsWith("/") && !key.includes("..") && !/[\u0000-\u001f]/.test(key);
}
