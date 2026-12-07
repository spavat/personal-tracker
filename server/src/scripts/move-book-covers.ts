// One-off, after the rename of the reading-book domain to book: moves the edition covers from the S3 prefix
// personal-tracker/reading-book/edition/ to personal-tracker/book/edition/ and updates book.edition.cover_key.
// Usage, from server/ after a build and the migrations: npm run move-book-covers
// Delete this script once it has run in production.
import { S3Client } from "@aws-sdk/client-s3";
import { eq, like } from "drizzle-orm";

import { envSchema } from "../config/env.schema.js";
import { createDrizzle } from "../database/drizzle.js";
import { bookEdition } from "../database/schema.js";
import { ObjectStorage } from "../storage/object-storage.js";

const OLD_PREFIX = "personal-tracker/reading-book/edition/";
const NEW_PREFIX = "personal-tracker/book/edition/";

const env = envSchema
	.pick({
		DATABASE_URL: true,
		S3_ENDPOINT: true,
		S3_REGION: true,
		S3_BUCKET: true,
		S3_ACCESS_KEY_ID: true,
		S3_SECRET_ACCESS_KEY: true,
	})
	.parse(process.env);

const client = new S3Client({
	region: env.S3_REGION,
	endpoint: env.S3_ENDPOINT,
	forcePathStyle: true,
	credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
});
const storage = new ObjectStorage(client, env.S3_BUCKET);
const db = createDrizzle(env.DATABASE_URL);

try {
	const editions = await db
		.select({ id: bookEdition.id, coverKey: bookEdition.coverKey })
		.from(bookEdition)
		.where(like(bookEdition.coverKey, `${OLD_PREFIX}%`));

	for (const { id, coverKey } of editions) {
		const oldKey = coverKey!;
		const newKey = NEW_PREFIX + oldKey.slice(OLD_PREFIX.length);
		const object = await storage.get(oldKey);
		await storage.put(newKey, Buffer.from(await object.Body!.transformToByteArray()), object.ContentType!);
		await db.update(bookEdition).set({ coverKey: newKey }).where(eq(bookEdition.id, id));
		await storage.delete(oldKey);
		console.log(`moved ${oldKey} → ${newKey}`);
	}
	console.log(`${editions.length} cover(s) moved`);
} finally {
	await db.$client.end();
	client.destroy();
}
